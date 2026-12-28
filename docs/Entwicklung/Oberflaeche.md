# Oberfläche

- Interne Links und `goto` immer über `resolve()` aus `$app/paths`. ESLint prüft das.
- Farben nur über die Variablen in `src/routes/+layout.svelte` (`--bg`, `--text-muted`, `--ok`
  usw.). Keine festen Farbwerte und keine eigenen Darkmode-Blöcke in Komponenten.
- Der Anzeigemodus (System, Hell, Dunkel, Regenbogen) gilt je Gerät. Er steht im localStorage
  (`src/lib/app/displayMode.ts`); `src/app.html` setzt ihn vor dem ersten Zeichnen, damit die
  Seite nicht kurz in der falschen Farbe erscheint.
- Schriften liegen in `static/fonts/` und werden mit der App ausgeliefert, nie aus dem Netz
  geladen. Titel (`h1`, `h2`) und die Charakterkarte nutzen `--font-display`: Uncial Antiqua in
  Hell und Dunkel, Comfortaa im Regenbogen-Modus (siehe [Lizenzen](Lizenzen.md#schriften)).
  Die Titel der Einträge (`--font-entry`) nur im Regenbogen-Modus; Uncial Antiqua ist in
  normaler Textgröße nicht lesbar.
- Links ohne Unterstreichung, fett in `--link`. Zurück führt ein Pfeil (`BackLink.svelte`) zur
  zuletzt gezeigten Hauptseite oder Heute (`session.home`).

## Content Security Policy

Die CSP steht in `src-tauri/tauri.conf.json`: nur Inhalte aus der App, keine `style`-Attribute,
kein `eval`. Sie gilt nur im gebauten Programm, nicht bei `tauri dev`.[^tauri-csp] Prüfen lässt sie sich mit
einem Debug-Build (`npm run tauri build -- --debug --no-bundle`): Das Programm unter
`src-tauri/target/debug/` starten und in der Konsole der Entwicklerwerkzeuge auf
CSP-Meldungen achten.

[^tauri-csp]: Tauri: [Content Security Policy](https://v2.tauri.app/security/csp/)
