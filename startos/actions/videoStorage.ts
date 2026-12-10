import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  defaultVideoFolder,
  folderPattern,
  internalVideoLocation,
} from '../videoStorage'

const { InputSpec, Value } = sdk

export const videoStorage = sdk.Action.withInput(
  'video-storage',

  {
    name: i18n('Video Storage'),
    description: i18n(
      "Choose where PeerTube keeps its video files: on this server, where PeerTube's backups include them, or in a folder on a shared volume, such as an attached drive.",
    ),
    warning: i18n(
      "Moving the library restarts PeerTube and can take a long time. Videos on shared volumes are not in PeerTube's backups. If PeerTube is waiting for a restored library, choosing This server starts it without those videos.",
    ),
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  },

  InputSpec.of({
    location: Value.dynamicSelect(async ({ effects }) => {
      const writable = (await sdk.getSharedVolumes(effects).once()).filter(
        (g) => !g.readonly,
      )
      return {
        name: i18n('Location'),
        description: i18n(
          'A shared volume appears here once you grant PeerTube read and write access to it.',
        ),
        values: Object.fromEntries([
          [internalVideoLocation, i18n('This server')],
          ...writable.map((g) => [
            g.id,
            i18n('Shared volume: ${volume}', { volume: g.name }),
          ]),
        ]),
        default: null,
      }
    }),
    folder: Value.text({
      name: i18n('Folder'),
      description: i18n(
        'The folder on the shared volume. Use a folder reserved for PeerTube, or choose the existing library after a restore.',
      ),
      required: true,
      default: defaultVideoFolder,
      patterns: [
        {
          regex: folderPattern,
          description: i18n(
            'One folder name, without slashes or surrounding spaces',
          ),
        },
      ],
    }),
  }),

  async () => {
    const store = await storeJson.read().once()
    return {
      ...(store?.videoVolume === undefined
        ? {}
        : { location: store.videoVolume ?? internalVideoLocation }),
      folder: store?.videoFolder ?? defaultVideoFolder,
    }
  },

  async ({ effects, input }) => {
    if (input.location === internalVideoLocation) {
      await storeJson.merge(effects, { videoVolume: null })
      return
    }
    const grant = (await sdk.getSharedVolumes(effects).once()).find(
      (g) => g.id === input.location,
    )
    if (!grant || grant.readonly)
      throw new Error(
        i18n(
          'Grant PeerTube read and write access to a shared volume first, then choose it here.',
        ),
      )
    await storeJson.merge(effects, {
      videoVolume: grant.id,
      videoFolder: input.folder,
    })
  },
)
