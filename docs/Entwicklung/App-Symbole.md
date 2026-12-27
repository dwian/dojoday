# App-Symbole

Die Quelle liegt in `src-tauri/icons-quelle/`: ein vereinfachtes Logo, ein Ausschnitt mit Pagode
und Sonne und für Android ein weiterer Ausschnitt als Hintergrundebene. Neu erzeugen:

1. `npm run tauri icon -- src-tauri/icons-quelle/icon.json`
2. Nicht benötigte Dateien löschen: `src-tauri/icons/ios` und `icon.icns` (iOS und macOS sind
   keine Zielsysteme), `Square*Logo.png` und `StoreLogo.png` (nur für den Microsoft Store; der
   Windows-Installer verwendet `icon.ico`) sowie `64x64.png` (nicht in `tauri.conf.json`
   eingetragen).
3. `static/favicon.png` aus `src-tauri/icons-quelle/app-icon.png` auf 128 px verkleinert erzeugen.
