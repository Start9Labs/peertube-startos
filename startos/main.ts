import { T } from '@start9labs/start-sdk'
import { readFile } from 'node:fs/promises'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { primaryUrl } from './primaryUrl'
import { sdk } from './sdk'
import {
  applyOriginCommand,
  defaultVideoFolder,
  getSmtpCredentials,
  internalVideoLocation,
  peertubeEnv,
  peertubeMounts,
  postgresEnv,
  postgresSub,
  POSTGRES_USER,
  requireSecrets,
  toOrigin,
  uiPort,
  valkeySub,
  previousVideoMount,
  videoLocationFile,
  videoMount,
  videoStorageCommand,
} from './utils'

type VideoStorage = {
  want: string
  src: string
  dst: string
  target?: T.GrantedSharedVolume
  previous?: T.GrantedSharedVolume
}

/** Where the videos go, and where they move from; a string is why PeerTube cannot start. */
async function planVideoStorage(
  grants: T.GrantedSharedVolume[],
  video: { volume: string | null; folder: string },
): Promise<VideoStorage | string> {
  const target = video.volume
    ? grants.find((g) => g.id === video.volume)
    : undefined
  if (video.volume) {
    if (!target)
      return i18n(
        'PeerTube no longer has the shared volume chosen in Video Storage. Grant it again, or choose another location.',
      )
    if (target.readonly)
      return i18n(
        'PeerTube has read-only access to ${volume}. Grant it read and write access.',
        { volume: target.name },
      )
    if (target.availability === 'unavailable')
      return i18n('The shared volume ${volume} is not available.', {
        volume: target.name,
      })
  }
  const want = target ? `${target.id}/${video.folder}` : internalVideoLocation
  const dst = target ? `${videoMount}/${video.folder}` : '/data'
  const have =
    (await readFile(videoLocationFile, 'utf8').catch(() => '')).trim() ||
    internalVideoLocation
  if (have === want) return { want, src: '', dst, target }
  if (have === internalVideoLocation) return { want, src: '/data', dst, target }

  const slash = have.indexOf('/')
  const folder = have.slice(slash + 1)
  const previous = grants.find((g) => g.id === have.slice(0, slash))
  // A source PeerTube no longer has access to, such as one replaced by a
  // restored copy, is not copied: the new location is used as it is.
  if (!previous) return { want, src: '', dst, target }
  if (previous.availability === 'unavailable')
    return i18n(
      "PeerTube cannot move its videos off ${volume}, which is not available. Reconnect it, or revoke PeerTube's access to it to use the new location without those videos.",
      { volume: previous.name },
    )
  if (previous.readonly)
    return i18n(
      'PeerTube needs read and write access to ${volume} to move its videos off it.',
      { volume: previous.name },
    )
  return previous.id === target?.id
    ? { want, src: `${videoMount}/${folder}`, dst, target }
    : { want, src: `${previousVideoMount}/${folder}`, dst, target, previous }
}

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting PeerTube'))

  // Narrow reads only: the root password action writes the store, and must not restart PeerTube.
  const smtpSelection = await storeJson.read((s) => s.smtp).const(effects)
  const url = await primaryUrl.bestUsable(effects).const()
  if (!url) {
    throw new Error(
      'PeerTube has no primary URL. Run the Set Primary URL action.',
    )
  }

  const video = (await storeJson
    .read((s) => ({
      volume: s.videoVolume ?? null,
      folder: s.videoFolder ?? defaultVideoFolder,
    }))
    .const(effects)) ?? { volume: null, folder: defaultVideoFolder }
  // .const() restarts PeerTube when a grant is revoked, changes access or
  // availability, or the volume is renamed.
  const grants = await sdk.getSharedVolumes(effects).const()
  const storage = await planVideoStorage(grants, video)
  if (typeof storage === 'string') {
    return sdk.Daemons.of(effects).addHealthCheck('video-storage', {
      ready: {
        display: i18n('Video Storage'),
        fn: () => ({ result: 'failure', message: storage }),
      },
      requires: [],
    })
  }

  const secrets = await requireSecrets()
  const rootPassword = await storeJson.read((s) => s.rootPassword).once()
  const smtp = await getSmtpCredentials(effects, smtpSelection)
  const env = peertubeEnv({
    url,
    secrets,
    smtp,
    videoRoot: storage.target ? storage.dst : undefined,
  })

  const videoMounts = storage.target
    ? peertubeMounts.mountSharedVolume({
        id: storage.target.id,
        mountpoint: videoMount,
        readonly: false,
      })
    : peertubeMounts

  const pg = postgresSub(effects)
  const valkey = valkeySub(effects)
  const mover = sdk.SubContainer.of(
    effects,
    { imageId: 'peertube' },
    storage.previous
      ? videoMounts.mountSharedVolume({
          id: storage.previous.id,
          mountpoint: previousVideoMount,
          readonly: false,
        })
      : videoMounts,
    'video-storage',
  )
  const app = sdk.SubContainer.of(
    effects,
    { imageId: 'peertube' },
    videoMounts,
    'peertube',
  )

  return sdk.Daemons.of(effects)
    .addDaemon('postgres', {
      subcontainer: pg,
      exec: {
        command: sdk.useEntrypoint(['-c', 'listen_addresses=127.0.0.1']),
        env: postgresEnv(secrets.postgresPassword),
      },
      ready: {
        display: null,
        fn: async () => {
          const { exitCode } = await pg.exec([
            'pg_isready',
            '-h',
            '127.0.0.1',
            '-U',
            POSTGRES_USER,
          ])
          return exitCode === 0
            ? { result: 'success', message: null }
            : { result: 'starting', message: null }
        },
      },
      requires: [],
    })
    .addDaemon('valkey', {
      subcontainer: valkey,
      exec: {
        command: sdk.useEntrypoint([
          'valkey-server',
          '--bind',
          '127.0.0.1',
          '--appendonly',
          'yes',
        ]),
      },
      ready: {
        display: null,
        fn: async () => {
          const res = await valkey.exec(['valkey-cli', 'ping'])
          return res.stdout.toString().trim() === 'PONG'
            ? { result: 'success', message: null }
            : { result: 'starting', message: null }
        },
      },
      requires: [],
    })
    .addOneshot('video-storage', {
      subcontainer: mover,
      exec: {
        command: videoStorageCommand(storage.want, storage.src, storage.dst),
        user: 'root',
      },
      requires: [],
    })
    .addOneshot('apply-origin', {
      subcontainer: app,
      exec: {
        command: applyOriginCommand(toOrigin(url).origin),
        env,
        cwd: '/app',
        user: 'root',
      },
      requires: ['postgres', 'valkey', 'video-storage'],
    })
    .addDaemon('peertube', {
      subcontainer: app,
      exec: {
        command: sdk.useEntrypoint(),
        cwd: '/app',
        env: {
          ...env,
          // Read only while the database holds no users.
          ...(rootPassword ? { PT_INITIAL_ROOT_PASSWORD: rootPassword } : {}),
        },
      },
      ready: {
        display: i18n('Web Interface'),
        gracePeriod: 300_000,
        fn: () =>
          sdk.healthCheck.checkWebUrl(
            effects,
            `http://127.0.0.1:${uiPort}/api/v1/ping`,
            {
              successMessage: i18n('The web interface is ready'),
              errorMessage: i18n('The web interface is not ready'),
            },
          ),
      },
      requires: ['apply-origin'],
    })
    .addHealthCheck('email', {
      ready: {
        display: i18n('Email'),
        fn: async () =>
          smtp
            ? { result: 'success', message: i18n('Email is configured') }
            : {
                result: 'disabled',
                message: i18n(
                  'Without email, sign-up verification, password resets and notifications are off. Use the Configure SMTP action to enable it.',
                ),
              },
      },
      requires: ['peertube'],
    })
})
