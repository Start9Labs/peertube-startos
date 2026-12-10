import { T, z } from '@start9labs/start-sdk'
import { randomUUID } from 'node:crypto'
import { open, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import { peertubeMounts } from './utils'

export const internalVideoLocation = 'internal'
export const defaultVideoFolder = 'PeerTube'
export const folderPattern = String.raw`^(?!\.{1,2}$)(?!\s)[^/\\\x00-\x1f\x7f]{1,64}(?<!\s)$`

const sharedLocation = z.object({
  volume: z.string().min(1),
  folder: z.string().regex(new RegExp(folderPattern)),
})
const videoLocation = sharedLocation.nullable()
type VideoLocation = z.infer<typeof videoLocation>

const checkpoint = z.discriminatedUnion('phase', [
  z.object({ phase: z.literal('ready'), active: videoLocation }),
  z.object({
    phase: z.literal('copy'),
    active: videoLocation,
    to: videoLocation,
    transfer: z.uuid(),
  }),
  z.object({
    phase: z.literal('cleanup'),
    active: videoLocation,
    from: videoLocation,
    transfer: z.uuid(),
  }),
  z.object({ phase: z.literal('restore'), active: sharedLocation }),
])
type Checkpoint = z.infer<typeof checkpoint>

const videoLocationFile = sdk.volumes.peertube.subpath(
  'data/.startos-video-location',
)
const videoDataRoot = '/data'
const videoMount = '/srv/videos'
const previousVideoMount = '/srv/previous-videos'
// Other services must not write these directories.
const videoDirs = {
  PEERTUBE_STORAGE_WEB_VIDEOS: 'web-videos',
  PEERTUBE_STORAGE_STREAMING_PLAYLISTS: 'streaming-playlists',
  PEERTUBE_STORAGE_ORIGINAL_VIDEO_FILES: 'original-video-files',
}

type VideoRequest = { location: VideoLocation } | null

export const requestedVideoLocation = storeJson.read((s): VideoRequest => {
  if (s.videoVolume === undefined) return null
  return {
    location: s.videoVolume
      ? { volume: s.videoVolume, folder: s.videoFolder ?? defaultVideoFolder }
      : null,
  }
})

async function readCheckpoint(): Promise<Checkpoint> {
  const text = await readFile(videoLocationFile, 'utf8').catch((err) => {
    if (err.code === 'ENOENT') return null
    throw err
  })
  return text === null
    ? { phase: 'ready', active: null }
    : checkpoint.parse(JSON.parse(text))
}

// Cleanup requires a durable checkpoint naming the complete copy.
async function writeCheckpoint(state: Checkpoint) {
  const temporary = `${videoLocationFile}.tmp`
  await writeFile(temporary, JSON.stringify(state), { flush: true })
  await rename(temporary, videoLocationFile)
  const parent = await open(dirname(videoLocationFile), 'r')
  try {
    await parent.sync()
  } finally {
    await parent.close()
  }
}

export const restoreVideoStorage = sdk.setupOnInit(async (effects, kind) => {
  if (kind !== 'restore') return
  const state = await readCheckpoint()
  const { active } = state
  if (active) {
    if (
      (state.phase === 'copy' && !state.to) ||
      (state.phase === 'cleanup' && !state.from)
    )
      await preserveInternalResidue(effects)
    await writeCheckpoint({ phase: 'restore', active })
  } else if (state.phase !== 'ready') {
    await writeCheckpoint({ phase: 'ready', active })
  }
  await storeJson.update(
    effects,
    (store) =>
      store && {
        ...store,
        videoVolume: active ? undefined : null,
        ...(active ? { videoFolder: active.folder } : {}),
      },
  )
})

function sameLocation(a: VideoLocation, b: VideoLocation) {
  return a?.volume === b?.volume && a?.folder === b?.folder
}

type VideoMount = {
  root: string
  shared?: { grant: T.GrantedSharedVolume; mountpoint: string }
}
type Grants = T.GrantedSharedVolume[]

function resolveMount(
  location: VideoLocation,
  grants: Grants,
  mountpoint: string,
): VideoMount {
  if (!location) return { root: videoDataRoot }

  const { volume, folder } = sharedLocation.parse(location)
  const grant = grants.find((g) => g.id === volume)
  if (!grant)
    throw new Error(
      i18n(
        'PeerTube no longer has a shared volume it needs. Grant it read and write access again.',
      ),
    )
  if (grant.readonly)
    throw new Error(
      i18n(
        'PeerTube has read-only access to ${volume}. Grant it read and write access.',
        { volume: grant.name },
      ),
    )
  if (grant.availability === 'unavailable')
    throw new Error(
      i18n('The shared volume ${volume} is not available.', {
        volume: grant.name,
      }),
    )
  return { root: `${mountpoint}/${folder}`, shared: { grant, mountpoint } }
}

export function resolveVideoTarget(request: VideoRequest, grants: Grants) {
  const location = request?.location ?? null
  return {
    ...resolveMount(location, grants, videoMount),
    location,
    awaitingChoice: request === null,
  }
}

export function mountVideoStorage(...volumes: VideoMount[]) {
  return volumes.reduce(
    (mounts, { shared }) =>
      shared
        ? mounts.mountSharedVolume({
            id: shared.grant.id,
            mountpoint: shared.mountpoint,
            readonly: false,
          })
        : mounts,
    peertubeMounts,
  )
}

export function videoEnv(target: VideoMount): Record<string, string> {
  if (!target.shared) return {}
  return Object.fromEntries(
    Object.entries(videoDirs).map(([key, folder]) => [
      key,
      `${target.root}/${folder}/`,
    ]),
  )
}

const storageCommands = `
dirs='${Object.values(videoDirs).join(' ')}'
fail() { printf '%s\\n' "$*" >&2; exit 1; }
plain_dir() {
  if [ -L "$1" ] || { [ -e "$1" ] && [ ! -d "$1" ]; }; then
    fail "Expected a plain directory at $1."
  fi
}
check_layout() {
  plain_dir "$1"
  for dir in $dirs; do plain_dir "$1/$dir"; done
}
check_library() {
  check_layout "$1"
  for dir in $dirs; do
    [ -d "$1/$dir" ] || fail "Video folder missing at $1/$dir."
  done
}
check_tree() {
  if [ -d "$1" ]; then
    unexpected=$(find "$1" ! -type f ! -type d -printf 'present' -quit)
    [ -z "$unexpected" ] || fail "Only regular files and directories are allowed in $1."
  fi
}
check_distinct() {
  for dir in $dirs; do
    if [ "$1/$dir" -ef "$2/$dir" ]; then
      fail "The source and destination point to the same video folder."
    fi
  done
}
check_room() {
  needed=0
  for dir in $dirs; do
    if [ -d "$1/$dir" ]; then
      size=$(du -sk -- "$1/$dir")
      needed=$((needed + \${size%%[!0-9]*}))
    fi
  done
  free=$(df -k --output=avail -- "$2")
  free=$(printf '%s\\n' "$free" | tail -n 1)
  [ "$needed" -le "$free" ] || fail "Moving the videos needs $needed KiB but $2 has $free KiB free."
}
prepare_dirs() {
  for dir in $dirs; do
    mkdir -p -- "$1/$dir"
    chown -h peertube:peertube "$1/$dir" 2>/dev/null || true
  done
}
check_access() {
  for dir in $dirs; do
    gosu peertube test -w "$1/$dir" && gosu peertube test -x "$1/$dir" || fail "PeerTube cannot write to $1/$dir."
  done
}
copy_library() {
  for dir in $dirs; do
    if [ -d "$1/$dir" ]; then
      gosu peertube cp -R --remove-destination -- "$1/$dir/." "$2/$dir/"
    fi
  done
  sync -f -- "$2"
}
remove_video_files() {
  check_layout "$1"
  for dir in $dirs; do
    if [ -d "$1/$dir" ]; then
      find "$1/$dir" -mindepth 1 -delete
    fi
  done
  if [ -d "$1" ]; then sync -f -- "$1"; fi
}
# A remounted grant need not point to its original source.
transfer_marker() { printf '%s/.startos-video-transfer-%s' "$1" "$2"; }
reserve_folder() {
  marker=$(transfer_marker "$1" "$2")
  (set -C; : > "$marker")
  sync -f -- "$1"
}
require_reservation() {
  marker=$(transfer_marker "$1" "$2")
  [ -f "$marker" ] && [ ! -L "$marker" ] || fail "The folder at $1 is not the one used when this transfer started."
}
remove_old_library() {
  check_library "$2"
  check_distinct "$1" "$2"
  require_reservation "$1" "$3"
  require_reservation "$2" "$3"
  remove_video_files "$1"
}
clear_reservations() {
  rm -f -- "$(transfer_marker "$1" "$3")" "$(transfer_marker "$2" "$3")"
}
`

type RunStorage = (script: string, ...paths: string[]) => Promise<void>

async function withVideoStorage(
  effects: T.Effects,
  signal: AbortSignal | undefined,
  volumes: VideoMount[],
  fn: (run: RunStorage) => Promise<void>,
) {
  signal?.throwIfAborted()
  await sdk.SubContainer.withTemp(
    effects,
    { imageId: 'peertube' },
    mountVideoStorage(...volumes),
    'video-storage',
    (sub) =>
      fn(async (script, ...paths) => {
        signal?.throwIfAborted()
        await sub.execFail(
          [
            'sh',
            '-ec',
            `${storageCommands}\n${script}`,
            'video-storage',
            ...paths,
          ],
          { user: 'root', timeout: null, abort: signal },
        )
        signal?.throwIfAborted()
      }),
  )
}

async function preserveInternalResidue(effects: T.Effects) {
  await withVideoStorage(effects, undefined, [], (run) =>
    run(
      `
      check_layout "$1"
      archive=$(mktemp -d -- "$1/.startos-video-residue.XXXXXX")
      for dir in $dirs; do
        if [ -d "$1/$dir" ]; then mv -T -- "$1/$dir" "$archive/$dir"; fi
      done
      sync -f -- "$1"
    `,
      videoDataRoot,
    ),
  )
}

export async function prepareVideoStorage(
  effects: T.Effects,
  signal: AbortSignal,
  grants: Grants,
  target: ReturnType<typeof resolveVideoTarget>,
) {
  const requested = target.location
  let state = await readCheckpoint()
  if (state.phase === 'restore') {
    if (target.awaitingChoice)
      throw new Error(
        i18n(
          'Grant the restored shared volume to PeerTube and select its existing library in Video Storage, or choose This server to start without those videos.',
        ),
      )
    if (requested)
      await withVideoStorage(effects, signal, [target], (run) =>
        run(
          `
      check_library "$1"
      for dir in $dirs; do
        check_tree "$1/$dir"
        chown -hR peertube:peertube "$1/$dir" 2>/dev/null || true
      done
      check_access "$1"
    `,
          target.root,
        ),
      )
    signal.throwIfAborted()
    await writeCheckpoint({ phase: 'ready', active: requested })
    return
  }

  if (state.phase === 'cleanup') {
    const { from, active, transfer } = state
    const source = resolveMount(from, grants, previousVideoMount)
    const current = resolveMount(active, grants, videoMount)
    await withVideoStorage(effects, signal, [source, current], (run) =>
      finishMove(run, source.root, current.root, transfer, active),
    )
    state = { phase: 'ready', active }
  }

  if (state.phase === 'copy' && !sameLocation(state.to, requested)) {
    if (!state.to)
      await withVideoStorage(effects, signal, [], (run) =>
        run('remove_video_files "$1"', videoDataRoot),
      )
    signal.throwIfAborted()
    state = { phase: 'ready', active: state.active }
    await writeCheckpoint(state)
  }

  if (sameLocation(state.active, requested)) {
    if (target.shared)
      await withVideoStorage(effects, signal, [target], (run) =>
        run('check_library "$1"; check_access "$1"', target.root),
      )
    return
  }

  const source = resolveMount(state.active, grants, previousVideoMount)
  const retry = state.phase === 'copy' ? state.transfer : undefined
  const transfer = retry ?? randomUUID()
  await withVideoStorage(effects, signal, [source, target], async (run) => {
    await run(
      `
      check_layout "$1"
      check_layout "$2"
      check_distinct "$1" "$2"
      for dir in $dirs; do check_tree "$1/$dir"; check_tree "$2/$dir"; done
    `,
      source.root,
      target.root,
    )
    if (source.shared) await run('check_library "$1"', source.root)
    if (!retry) {
      await run(
        `
        for dir in $dirs; do
          if [ -d "$2/$dir" ]; then
            contents=$(find "$2/$dir" -mindepth 1 -printf 'present' -quit)
            [ -z "$contents" ] || fail "Video folder at $2/$dir must be empty before moving videos there."
          fi
        done
        mkdir -p -- "$2"
        check_room "$1" "$2"
        reserve_folder "$1" "$3"
        reserve_folder "$2" "$3"
      `,
        source.root,
        target.root,
        transfer,
      )
      await writeCheckpoint({
        phase: 'copy',
        active: state.active,
        to: requested,
        transfer,
      })
    }
    await run(
      `
      require_reservation "$1" "$3"
      require_reservation "$2" "$3"
      prepare_dirs "$2"
      check_access "$2"
      copy_library "$1" "$2"
    `,
      source.root,
      target.root,
      transfer,
    )
    await writeCheckpoint({
      phase: 'cleanup',
      active: requested,
      from: state.active,
      transfer,
    })
    await finishMove(run, source.root, target.root, transfer, requested)
  })
}

async function finishMove(
  run: RunStorage,
  source: string,
  target: string,
  transfer: string,
  active: VideoLocation,
) {
  await run('remove_old_library "$1" "$2" "$3"', source, target, transfer)
  await writeCheckpoint({ phase: 'ready', active })
  await run('clear_reservations "$1" "$2" "$3"', source, target, transfer)
}
