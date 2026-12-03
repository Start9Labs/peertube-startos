import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '9.0.0:0',
  releaseNotes: {
    en_US: `Updated PeerTube to 9.0.0.

- Security: fixes for several vulnerabilities, to be disclosed by upstream on December 15
- New: sensitive admin actions, such as installing a plugin or changing a user's role, now ask for the admin password again
- New: AI-usage and commercial-content labels on videos, with filters for viewers
- New: automatic pruning of video files by rules such as "no views for 6 months"
- New: save a Studio edit as a new video, and a searchable audit log for admins
- Fixes for live streams, imports, transcoding and federation

[Full release notes](https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.0)`,
    es_ES: `PeerTube actualizado a 9.0.0.

- Seguridad: correcciones de varias vulnerabilidades, que el proyecto original publicará el 15 de diciembre
- Nuevo: las acciones de administración sensibles, como instalar un plugin o cambiar el rol de un usuario, vuelven a pedir la contraseña de administrador
- Nuevo: etiquetas de uso de IA y de contenido comercial en los vídeos, con filtros para los espectadores
- Nuevo: eliminación automática de archivos de vídeo según reglas como "sin visualizaciones en 6 meses"
- Nuevo: guardar una edición de Studio como un vídeo nuevo, y un registro de auditoría con búsqueda para administradores
- Correcciones en directos, importaciones, transcodificación y federación

[Notas completas de la versión](https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.0)`,
    de_DE: `PeerTube auf 9.0.0 aktualisiert.

- Sicherheit: Behebung mehrerer Schwachstellen, die das Upstream-Projekt am 15. Dezember offenlegt
- Neu: Sensible Admin-Aktionen, etwa das Installieren eines Plugins oder das Ändern einer Benutzerrolle, fragen erneut nach dem Admin-Passwort
- Neu: Kennzeichnungen für KI-Nutzung und kommerzielle Inhalte bei Videos, mit Filtern für Zuschauer
- Neu: Automatisches Bereinigen von Videodateien nach Regeln wie „seit 6 Monaten nicht angesehen"
- Neu: Studio-Bearbeitungen als neues Video speichern, und ein durchsuchbares Audit-Log für Admins
- Korrekturen bei Livestreams, Importen, Transkodierung und Föderation

[Vollständige Versionshinweise](https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.0)`,
    pl_PL: `Zaktualizowano PeerTube do wersji 9.0.0.

- Bezpieczeństwo: poprawki kilku podatności, które projekt upstream ujawni 15 grudnia
- Nowość: wrażliwe działania administracyjne, takie jak instalacja wtyczki czy zmiana roli użytkownika, ponownie wymagają hasła administratora
- Nowość: oznaczenia użycia AI i treści komercyjnych w filmach, z filtrami dla widzów
- Nowość: automatyczne usuwanie plików wideo według reguł, np. „brak wyświetleń od 6 miesięcy"
- Nowość: zapisywanie edycji ze Studio jako nowego filmu oraz przeszukiwalny dziennik audytu dla administratorów
- Poprawki transmisji na żywo, importów, transkodowania i federacji

[Pełne informacje o wydaniu](https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.0)`,
    fr_FR: `PeerTube mis à jour vers 9.0.0.

- Sécurité : correctifs de plusieurs vulnérabilités, qui seront divulguées par le projet amont le 15 décembre
- Nouveau : les actions d'administration sensibles, comme l'installation d'un plugin ou le changement de rôle d'un utilisateur, redemandent le mot de passe administrateur
- Nouveau : mentions d'usage de l'IA et de contenu commercial sur les vidéos, avec des filtres pour les spectateurs
- Nouveau : suppression automatique des fichiers vidéo selon des règles comme « aucune vue depuis 6 mois »
- Nouveau : enregistrer une modification Studio comme nouvelle vidéo, et un journal d'audit consultable pour les administrateurs
- Corrections pour les directs, les imports, le transcodage et la fédération

[Notes de version complètes](https://github.com/Chocobozzz/PeerTube/releases/tag/v9.0.0)`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
