# Oberfläche

- Interne Links und `goto` immer über `resolve()` aus `$app/paths`. ESLint prüft das.
- Farben nur über die Variablen in `src/routes/+layout.svelte` (`--bg`, `--text-muted`, `--ok`
  usw.). Keine festen Farbwerte und keine eigenen Darkmode-Blöcke in Komponenten.
- Der Anzeigemodus (System, Hell, Dunkel, Regenbogen) gilt je Gerät. Er steht im localStorage
  (`src/lib/app/displayMode.ts`); `src/app.html` setzt ihn vor dem ersten Zeichnen, damit die
  Seite nicht kurz in der falschen Farbe erscheint.

## Content Security Policy

Die CSP steht in `src-tauri/tauri.conf.json`: nur Inhalte aus der App, keine `style`-Attribute,
kein `eval`. Sie gilt nur im gebauten Programm, nicht bei `tauri dev`.[^tauri-csp] Prüfen lässt sie sich mit
einem Debug-Build (`npm run tauri build -- --debug --no-bundle`): Das Programm unter
`src-tauri/target/debug/` starten und in der Konsole der Entwicklerwerkzeuge auf
CSP-Meldungen achten.

[^tauri-csp]: Tauri: [Content Security Policy](https://v2.tauri.app/security/csp/)
