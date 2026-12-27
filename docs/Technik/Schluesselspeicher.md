# Schlüsselspeicher

Datenschlüssel und Zugangsdaten liegen im Schlüsselspeicher des Systems, nie in einer Datei. Was
dort liegt, beschreibt [Sicherheit und Verschlüsselung](Sicherheit.md#abläufe).

- Fehlt der Schlüsselspeicher des Systems, etwa unter Linux ohne laufenden Secret Service, lässt sich die Synchronisation nicht einrichten. Die lokale Nutzung bleibt vollständig möglich. Schlüssel und Zugangsdaten werden nicht ersatzweise in einer Datei abgelegt. Die App zeigt einen verständlichen Hinweis, wie sich ein Schlüsselspeicher aktivieren oder öffnen lässt (KWallet, GNOME Keyring).
- Der Machbarkeitstest unter Linux (KWallet) und im Android-Emulator ist bestanden.

## Umsetzung

- `src-tauri/src/secrets.rs` stellt `set`, `get` und `delete` für die übrigen Rust-Module bereit
  (Abgleich, Kalender). Es gibt dafür keinen Tauri-Befehl; gespeicherte Geheimnisse gelangen
  nicht zurück in die Oberfläche. Grundlage ist `keyring-core` mit je einem Store pro System, Dienstname
  `de.drya.dojoday`.

  | System | Store |
  | --- | --- |
  | Linux | `zbus-secret-service-keyring-store` (Secret Service, Feature `crypto-rust`) |
  | Android | `android-native-keyring-store`[^ank] (Android Keystore, AES-GCM) |
  | Windows | `windows-native-keyring-store` (Anmeldeinformationsverwaltung, ungetestet) |

- Android braucht keine Kotlin-Ergänzung: tao initialisiert `ndk-context` beim Start der
  Activity.
- Fehlt der Schlüsselspeicher, beginnt der Fehler mit `KEYSTORE_UNAVAILABLE`. Die Oberfläche
  zeigt daraus einen Hinweis, wie er sich aktivieren oder öffnen lässt.
- Unter Linux wird die Verbindung zum Secret Service nach einem Plattformfehler einmal neu
  aufgebaut. Anlass war eine veraltete Sitzung nach einem Neustart von `ksecretd`.
- KDE: `org.freedesktop.secrets` ist nicht über D-Bus aktivierbar. `ksecretd` stellt den Namen
  erst bereit, wenn KWallet ihn startet. Die App enthält dafür bewusst keine KDE-spezifische
  Sonderlösung.
- Geprüft und verworfen wurden: `tauri-plugin-keyring` von charlesportwoodii (ohne Lizenz),
  `tauri-plugin-keyring` von HuakunShen (nicht gepflegt, ohne Android),
  `tauri-plugin-keyring-store` von s00d (große Schnittstelle), `tauri-plugin-secure-keystore`
  (frühe Beta).

[^ank]: [android-native-keyring-store](https://github.com/open-source-cooperative/android-native-keyring-store)
