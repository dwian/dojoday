//! Location of the local database. The SQL plugin resolves relative paths against the app's
//! config directory; user data belongs in the data directory (on Linux `~/.local/share` instead
//! of `~/.config`, following the XDG convention). So the plugin gets an absolute path, and a
//! database from older versions is moved there once.

use std::fs;
use std::io;
use std::path::Path;

use tauri::{AppHandle, Manager, Runtime, State};

const DB_FILE: &str = "dojoday.db";
/// SQLite keeps uncommitted pages in these files next to the database. They are moved first,
/// so an interrupted move is completed on the next start without losing data.
const DB_COMPANIONS: [&str; 2] = ["dojoday.db-wal", "dojoday.db-shm"];

/// Connection URL of the database, read by the frontend via `db_url`.
pub struct DbUrl(pub String);

/// Moves an old database into the data directory and returns its connection URL.
pub fn prepare<R: Runtime>(app: &AppHandle<R>) -> Result<String, Box<dyn std::error::Error>> {
    let data = app.path().app_data_dir()?;
    fs::create_dir_all(&data)?;
    let config = app.path().app_config_dir()?;
    if config != data && config.join(DB_FILE).exists() && !data.join(DB_FILE).exists() {
        for name in DB_COMPANIONS.iter().chain([&DB_FILE]) {
            move_file(&config.join(name), &data.join(name))?;
        }
        // Leaves the directory alone if anything else is in it.
        let _ = fs::remove_dir(&config);
    }
    let path = data.join(DB_FILE);
    let path = path.to_str().ok_or("data directory is not valid UTF-8")?;
    Ok(format!("sqlite:{path}"))
}

fn move_file(from: &Path, to: &Path) -> io::Result<()> {
    if !from.exists() {
        return Ok(());
    }
    // rename fails across file systems; then copy and delete.
    if fs::rename(from, to).is_err() {
        fs::copy(from, to)?;
        fs::remove_file(from)?;
    }
    Ok(())
}

#[tauri::command]
pub fn db_url(url: State<'_, DbUrl>) -> String {
    url.0.clone()
}
