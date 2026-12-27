# Einstieg

Was die App tun soll, steht unter [Funktionen](../README.md#funktionen), wie sie aufgebaut ist,
unter [Architektur](../Technik/Architektur.md).

## Technik

- Tauri 2 mit Rust, Oberfläche in TypeScript mit SvelteKit 3 und Svelte 5 (Runes),
  `adapter-static` im SPA-Modus. Es gibt keine `svelte.config.js`;[^sk3] die SvelteKit-Konfiguration
  steht in `vite.config.js`.
- Lokale Daten in SQLite über das offizielle SQL-Plugin von Tauri.
- Zielplattformen: Linux und Android, Windows ab Stufe 3. Die Windows-Pakete entstehen bereits in
  der [CI](GitHub-Einrichtung.md), sind aber nie unter Windows getestet worden.
- Paketmanager: npm. Android-Builds brauchen Android Studio (SDK und NDK).[^tauri-pre]
- Builds (`npm run build`, auch über `tauri build` und `tauri android build`) brauchen
  cargo-about für die Lizenztexte der Rust-Crates:
  `cargo install cargo-about --locked --version 0.9.3 --features cli` (siehe [Lizenzen](Lizenzen.md#lizenztexte-in-der-app)).
  Mit `DOJODAY_SKIP_RUST_LICENSES=1` lässt ein Prüf-Build sie weg.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run tauri dev` | App im Entwicklungsmodus starten |
| `npm test` | TypeScript-Tests (Vitest) |
| `npm run check` | Typprüfung |
| `npm run lint` | ESLint |
| `cargo test`, `cargo clippy`, `cargo fmt` | Rust-Tests, Lint und Formatierung, jeweils in `src-tauri`, `plugins/localnet` und `plugins/folder` |
| `npm run deny` | Rust-Abhängigkeiten prüfen (cargo-deny, siehe [Lizenzen](Lizenzen.md)) |
| `npm run licenses` | npm-Abhängigkeiten prüfen |
| `npm run tauri build -- --debug --no-bundle` | Debug-Build des fertigen Programms, z. B. zum Prüfen der [CSP](Oberflaeche.md#content-security-policy) |

Während `tauri dev` läuft, kein `npm run build` ausführen. Beide schreiben nach `.svelte-kit/`.

[^sk3]: Svelte: [Migrating to SvelteKit v3](https://svelte.dev/docs/kit/migrating-to-sveltekit-3)
[^tauri-pre]: Tauri: [Voraussetzungen](https://v2.tauri.app/start/prerequisites/)
