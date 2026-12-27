# Stand und offene Punkte

## Stand

Getestet: Quests werden unter Linux und Android gespeichert und verschlüsselt über WebDAV in beide
Richtungen abgeglichen, auch nach Offline-Änderungen auf beiden Geräten (rclone,
Android-Emulator).

Noch nicht getestet:

- ein echter Nextcloud-Server,
- die gleichzeitige Änderung desselben Feldes auf zwei Geräten (nur durch Unit-Tests abgedeckt),
- Windows.

## Offene Punkte vor der ersten Veröffentlichung

Zu den Sicherheitsthemen (Kennwort ändern, eigene Zertifikate) siehe
[Sicherheit](../Technik/Sicherheit.md#bekannte-grenzen).

- Zusammenfassung der Altdaten im Cloudspeicher, Regeln noch offen (siehe
  [Synchronisation](../Technik/Synchronisation.md#ablage-im-cloudspeicher)).
- „Überfällig“ ist sichtbar nur an der Farbe erkennbar (WCAG 1.4.1). Screenreader lesen einen
  versteckten Hinweis vor; ein sichtbares Zeichen fehlt noch.
- zbus 6.8.0 (Schlüsselspeicher unter Linux) ist von GHSA-pw6x-mf6v-82h4 betroffen
  (Denial of Service über D-Bus, CVSS 3.1 `AV:L/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H`, Basiswert 5.5).
  Behoben in 6.9.0 vom 26.12.2026; frühestens am 9.1.2027 mit `cargo update -p zbus`
  aktualisieren (Regel: Versionen mindestens zwei Wochen alt).
- Die Android-Bibliothek von Tauri legt Jackson 2.15.3 fest, das bekannte Sicherheitslücken hat
  (15 Meldungen in OSV, z. B. GHSA-j3rv-43j4-c7qm). Tauri aktualisiert Gradle-Abhängigkeiten nicht
  automatisch (Renovate nur für Cargo und npm); gemeldet als
  [tauri#16920](https://github.com/tauri-apps/tauri/issues/16920) (27.12.2026). Bis Tauri
  nachzieht, hebt `src-tauri/gen/android/app/build.gradle.kts` alle Jackson-Module über die BOM auf
  2.18.11; danach diese Zeile wieder entfernen.
