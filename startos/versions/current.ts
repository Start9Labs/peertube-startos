import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '9.0.0:1',
  releaseNotes: {
    en_US:
      "A new Video Storage action keeps your videos in a folder on a shared volume, such as an attached drive, and moves the existing ones there. Videos on a shared volume are not in PeerTube's backups. Stopping PeerTube no longer waits on a health check that is still running.",
    es_ES:
      'Una nueva acción, Almacenamiento de vídeos, guarda tus vídeos en una carpeta de un volumen compartido, como un disco conectado, y mueve allí los existentes. Los vídeos de un volumen compartido no están en las copias de seguridad de PeerTube. Detener PeerTube ya no espera a que termine una comprobación de estado en curso.',
    de_DE:
      'Eine neue Aktion, Videospeicher, legt deine Videos in einem Ordner auf einem geteilten Volume ab, etwa einem angeschlossenen Laufwerk, und verschiebt die vorhandenen dorthin. Videos auf einem geteilten Volume sind nicht in den Backups von PeerTube enthalten. Das Stoppen von PeerTube wartet nicht mehr auf eine noch laufende Zustandsprüfung.',
    pl_PL:
      'Nowa akcja Przechowywanie filmów zapisuje filmy w folderze na woluminie współdzielonym, na przykład na podłączonym dysku, i przenosi tam istniejące. Filmy na woluminie współdzielonym nie są objęte kopiami zapasowymi PeerTube. Zatrzymanie PeerTube nie czeka już na trwające sprawdzenie stanu.',
    fr_FR:
      "Une nouvelle action, Stockage des vidéos, conserve vos vidéos dans un dossier d'un volume partagé, comme un disque connecté, et y déplace les vidéos existantes. Les vidéos d'un volume partagé ne figurent pas dans les sauvegardes de PeerTube. L'arrêt de PeerTube n'attend plus la fin d'une vérification d'état en cours.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
