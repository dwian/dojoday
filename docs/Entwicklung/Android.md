# Android

- Das Projekt unter `src-tauri/gen/android` ist von Tauri erzeugt, enthält aber eigene
  Änderungen. Ein erneutes `tauri android init` würde sie überschreiben, deshalb vorher sichern:
  - `MainActivity.kt`: Einrücken des Inhalts um Systemleisten, Kamera-Aussparung und Tastatur
    (Edge-to-Edge),
  - `res/values*/colors.xml` und `themes.xml`: Fensterhintergrund in den Farben der App,
  - `app/build.gradle.kts`: Release-Signierung aus `keystore.properties`, falls vorhanden [^tauri-sign] (siehe
    [Einrichtung auf GitHub](GitHub-Einrichtung.md#3-signierschlüssel-für-android)).
    Außerdem hebt die Jackson-BOM alle Jackson-Module auf 2.18.11, weil die Android-Bibliothek von
    Tauri das veraltete 2.15.3 mit bekannten Sicherheitslücken festlegt (siehe
    [Stand](Stand.md)).
- Tests im Emulator und auf einem Telefon per USB.
- Die Berechtigung für das lokale Netz fragt das Plugin `plugins/localnet` ab, ein lokales
  Tauri-Plugin mit Kotlin-Teil[^tauri-mobile]; Hintergrund unter
  [Synchronisation](../Technik/Synchronisation.md#lokales-netz-unter-android).
- Einen frei gewählten Ordner für die Datensicherung stellt das Plugin `plugins/folder` bereit
  (Storage Access Framework), siehe [Datensicherung](../de/Funktionen/Datensicherung.md).

[^tauri-sign]: Tauri: [Android-Code-Signierung](https://v2.tauri.app/distribute/sign/android/)
[^tauri-mobile]: Tauri: [Mobile Plugin Development](https://v2.tauri.app/develop/plugins/develop-mobile/)
