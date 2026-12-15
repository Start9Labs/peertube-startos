import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '9.0.1:0',
  releaseNotes: {
    en_US:
      'Updated PeerTube to 9.0.1, a security and bug-fix release. If you use a proxy for video imports and your instance has untrusted users, change your proxy credentials after updating: a failed import could show them in its log. Also fixes player crashes after repeated seeking, live streams that crashed on an invalid stream, broken search results with automatic tag blocking, and plugin logs missing from the log file. Full notes: https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.1',
    es_ES:
      'PeerTube actualizado a 9.0.1, una versión de seguridad y corrección de errores. Si usas un proxy para importar vídeos y tu instancia tiene usuarios no confiables, cambia las credenciales del proxy después de actualizar: una importación fallida podía mostrarlas en su registro. También corrige cierres del reproductor tras varios saltos, directos que fallaban con una transmisión no válida, resultados de búsqueda rotos con el bloqueo automático por etiquetas y registros de complementos que faltaban en el archivo de registro. Notas completas: https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.1',
    de_DE:
      'PeerTube auf 9.0.1 aktualisiert, eine Sicherheits- und Fehlerbehebungsversion. Wenn du für Videoimporte einen Proxy nutzt und deine Instanz nicht vertrauenswürdige Nutzer hat, ändere nach dem Update die Proxy-Zugangsdaten: Ein fehlgeschlagener Import konnte sie in seinem Protokoll zeigen. Außerdem behoben: Abstürze des Players nach mehrfachem Springen, Livestreams, die bei einem ungültigen Stream abstürzten, fehlerhafte Suchergebnisse bei automatischer Sperre nach Tags und fehlende Plugin-Protokolle in der Protokolldatei. Vollständige Hinweise: https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.1',
    pl_PL:
      'Zaktualizowano PeerTube do 9.0.1, wydania z poprawkami bezpieczeństwa i błędów. Jeśli używasz serwera proxy do importu filmów, a twoja instancja ma niezaufanych użytkowników, zmień dane logowania proxy po aktualizacji: nieudany import mógł pokazać je w swoim dzienniku. Naprawiono też awarie odtwarzacza po wielokrotnym przewijaniu, transmisje na żywo przerywane przez nieprawidłowy strumień, błędne wyniki wyszukiwania przy automatycznym blokowaniu według tagów oraz brakujące dzienniki wtyczek w pliku dziennika. Pełne informacje: https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.1',
    fr_FR:
      'PeerTube mis à jour vers 9.0.1, une version de sécurité et de corrections. Si vous utilisez un proxy pour importer des vidéos et que votre instance a des utilisateurs non fiables, changez les identifiants du proxy après la mise à jour : un import échoué pouvait les afficher dans son journal. Corrige aussi les plantages du lecteur après plusieurs déplacements dans la vidéo, les directs qui plantaient sur un flux invalide, les résultats de recherche cassés avec le blocage automatique par tags et les journaux de plugins absents du fichier journal. Notes complètes : https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.1',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
