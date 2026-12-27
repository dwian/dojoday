# Lizenzen

Die App erscheint unter GPL-3.0-or-later.[^gnu] Tauri steht wahlweise unter [MIT oder Apache 2.0](https://factory.ai/open-source-wikis/tauri) und ist damit vereinbar.

- GPL-2.0-only scheidet wegen Apache 2.0 aus.
- WebView2 unter Windows ist proprietär. Unter Windows 11 gehört es zum Betriebssystem und fällt damit unter die Ausnahme für Systembibliotheken der GPL-3.0 (Abschnitt 1). Windows 10, wo WebView2 nachinstalliert wird, wird deshalb nicht offiziell unterstützt.

## Prüfung der Abhängigkeiten

- **Rust:** `npm run deny` (cargo-deny, Konfiguration `src-tauri/deny.toml`)[^deny] prüft Lizenzen gegen
  eine Liste GPL-verträglicher Lizenzen, Meldungen der RustSec-Datenbank und die Herkunft der
  Crates. Nach jeder neuen Rust-Abhängigkeit ausführen.
- **npm:** `npm run licenses` prüft alle Pakete. Die Regeln stehen in `scripts/licenses.mjs`
  (dieselbe Liste wie in `deny.toml`, dazu BSD-2-Clause). Ausnahmen gibt es nur für Pakete, die
  nicht in die App gelangen. Der Build prüft zusätzlich die Pakete im App-Bündel ohne Ausnahmen
  und bricht sonst ab.
- Neue Lizenzen nur nach Prüfung der Verträglichkeit in die Listen aufnehmen.

## Lizenztexte in der App

MIT, BSD, Apache-2.0 und die CDLA-Permissive-2.0 (Crate `webpki-roots`[^webpki],
Mozilla-Stammzertifikate) verlangen, dass ihr Text der weitergegebenen Software beiliegt. Der Build
schreibt deshalb `third-party-licenses.txt` ins App-Bündel (Vite-Plugin `bundledLicenses` in
`scripts/licenses.mjs`):

- die Lizenzdateien aller npm-Pakete im App-Bündel,
- die Lizenztexte aller Rust-Crates der App für Linux, Android und Windows, erzeugt mit
  cargo-about[^about] (`src-tauri/about.toml`, Vorlage `src-tauri/about.hbs`). Die eigenen Crates
  sind ausgenommen. Mit `--offline` liest cargo-about nur die Dateien der Crates; fehlt einem Crate
  seine Lizenzdatei, steht dort der Standardtext der Lizenz.

Die App zeigt die Datei unter **Einstellungen → Lizenzen** an. Die Prüf-Builds der CI lassen die
Rust-Crates weg (`DOJODAY_SKIP_RUST_LICENSES=1`), die Paket-Builds installieren cargo-about.

[^gnu]: Free Software Foundation: [Various Licenses and Comments about Them](https://www.gnu.org/licenses/license-list.html)
[^deny]: cargo-deny: [Konfiguration der Lizenzprüfung](https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html)
[^webpki]: [rustls/webpki-roots](https://github.com/rustls/webpki-roots)
[^about]: [cargo-about](https://github.com/EmbarkStudios/cargo-about)
