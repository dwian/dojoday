# Architektur

Vorgeschlagen ist Tauri 2 mit TypeScript. Rust bleibt auf das Grundgerüst und fehlende Funktionen beschränkt.

| Schicht | Aufgabe | Regel |
| --- | --- | --- |
| Oberfläche | Ansichten für Desktop und Telefon | Kennt keine Speicherdetails |
| Spiellogik | XP, Level, Streaks | Reines TypeScript, ohne Tauri, mit Tests |
| Speicher | Lokale SQLite-Datenbank im Datenordner der App (unter Linux `~/.local/share/de.drya.dojoday/`, siehe `src-tauri/src/storage.rs`) | Offizielles SQL-Plugin[^tauri-sql] |
| Synchronisation | Abgleich mit dem Cloudspeicher | Austauschbarer Anbieter |

Die Trennung erlaubt es, XP- und Levelberechnung aus dem Plugin zu übernehmen und ohne Gerät zu testen.

Einen Überblick über Schichten und Datenflüsse gibt die [Landkarte](Landkarte.svg).

## Aufbau des Codes

| Ort | Inhalt |
| --- | --- |
| `src/lib/domain` | Spiellogik (XP, Level, Streaks, Kampagnen) in reinem TypeScript ohne Tauri, mit Tests |
| `src/lib/storage` | Ereignisspeicher in SQLite |
| `src/lib/app/appService.ts` | einzige Schnittstelle der Oberfläche zu Logik und Speicher |
| `src/lib/sync` | Ablauf des Abgleichs (`syncEngine.ts`); Steuerung und Status in `src/lib/app/syncController.svelte.ts` |
| `src/lib/calendar` | Kalender: iCalendar über ical.js, Zuordnung, Ablauf; Steuerung in `src/lib/app/calendarController.svelte.ts` |
| `src/lib/i18n` | Texte und Übersetzer |
| `src/lib/components`, `src/routes` | Oberfläche |
| `src-tauri/src` | Rust: Verschlüsselung (`crypto.rs`), Abgleich (`sync.rs`, `webdav.rs`), Kalender (`caldav.rs`), Schlüsselspeicher (`secrets.rs`), Datensicherung (`backup.rs`) |
| `src-tauri/migrations` | SQL-Migrationen |
| `plugins/localnet` | lokales Tauri-Plugin (Kotlin) für die Android-Berechtigung `ACCESS_LOCAL_NETWORK` |
| `plugins/folder` | lokales Tauri-Plugin (Kotlin): frei gewählter Ordner unter Android für die [Datensicherung](../de/Funktionen/Datensicherung.md) |

Grundsätze:

- Die Oberfläche kennt keine Speicherdetails.
- XP und Level werden aus den Ereignissen berechnet, nicht gespeichert oder synchronisiert.
- Synchronisiert wird nur über eine Anbieter-Schnittstelle, erster Anbieter ist WebDAV. Die
  [Kalenderanbindung](../de/Funktionen/Kalender.md) (CalDAV) ist davon getrennt.

[^tauri-sql]: Tauri: [SQL-Plugin](https://v2.tauri.app/plugin/sql/)
