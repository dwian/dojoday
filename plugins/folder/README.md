# tauri-plugin-folder

Teil der Dojoday-App (GPL-3.0-or-later). Lässt unter Android über das Storage Access Framework
einen Ordner wählen und liest und schreibt dort Dateien, für die Datensicherung. Die Oberfläche
kann nur `pick` aufrufen; alle Dateizugriffe laufen über die Rust-Schnittstelle, die
`src-tauri/src/backup.rs` verwendet. Auf anderen Plattformen nutzt die Sicherung normale Pfade.
