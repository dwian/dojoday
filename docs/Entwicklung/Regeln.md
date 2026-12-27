# Regeln

## Feste Regeln

- **Migrationen nie ändern.** Eine bestehende Datei in `src-tauri/migrations/` darf nicht mehr
  verändert werden, auch nicht in Kommentaren. Das SQL-Plugin speichert eine Prüfsumme jeder
  ausgeführten Migration und weist eine Datenbank ab, wenn sie nicht mehr passt.[^sqlx] Änderungen am
  Schema kommen in eine neue Migration.
- **Keine Zugangsdaten und Schlüssel** in Konfigurationsdateien, Logs oder im Repository.
- **Keine eigenen kryptografischen Verfahren**, nur etablierte Bibliotheken.
- **Referenzwert der Schlüsselableitung nicht anpassen**, siehe [Sicherheit](../Technik/Sicherheit.md#tests).

## Sprache im Code

- Code ist englisch: Bezeichner, Kommentare, Datenformat (z. B. `ritual.created`). Kommentare
  sind knapp und erklären nur, was der Code nicht selbst sagt.
- Deutsche Texte (Oberfläche, Dokumentation) verwenden deutsche Begriffe: Ritual, Plural Rituale,
  nicht „Rituals“; Kampagne, nicht „Campaign“. Quest bleibt (fester Begriff im Rollenspiel), JDI
  bleibt in allen Sprachen (Kunstwort). Wolkentor, nicht „Himmelstor“; im Code `skygate` (siehe
  [Übersetzungen](Uebersetzungen.md)).

[^sqlx]: Prüfung in sqlx-core 0.9.1, [`src/migrate/migrator.rs`](https://docs.rs/crate/sqlx-core/0.9.1/source/src/migrate/migrator.rs) (`MigrateError::VersionMismatch`). Das SQL-Plugin von Tauri verwendet sqlx.
