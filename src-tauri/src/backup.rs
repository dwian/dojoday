//! Backup files and targets (docs/de/Funktionen/Datensicherung.md).
//!
//! The UI sends the backup content (JSON of all events) and receives it back for a restore. Here
//! it is compressed with gzip, encrypted with the backup password (`crypto::encrypt_backup`) and
//! written to the configured target: a WebDAV folder (subfolder `backup/`) or a local folder.
//! Target and backup password are kept in the keystore and never sent to the UI.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use flate2::Compression;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;
#[cfg(target_os = "android")]
use tauri_plugin_folder::FolderExt;
use zeroize::Zeroizing;

use crate::crypto::{self, CryptoError, KdfParams};
use crate::secrets;
use crate::sync::{CmdError, err, keystore_err};
use crate::webdav::{PutOutcome, WebDav};

const SECRET_TARGET: &str = "backup-target";
const SECRET_PASSWORD: &str = "backup-password";
const WEBDAV_DIR: &str = "backup";
/// Larger files are rejected on import; backups stay far below this.
const MAX_FILE: u64 = 64 * 1024 * 1024;

/// Upper bound for the decompressed content. A manipulated file of a few kilobytes could
/// otherwise unpack to gigabytes ("zip bomb"). Years of events stay far below this.
const MAX_CONTENT: u64 = 256 * 1024 * 1024;

fn pack(json: &[u8], password: &str) -> Result<Vec<u8>, CryptoError> {
    let mut gz = GzEncoder::new(Vec::new(), Compression::default());
    gz.write_all(json).map_err(|_| CryptoError::Format)?;
    let compressed = gz.finish().map_err(|_| CryptoError::Format)?;
    crypto::encrypt_backup(&compressed, password, KdfParams::RECOMMENDED)
}

fn unpack(file: &[u8], password: &str) -> Result<Vec<u8>, CryptoError> {
    unpack_limited(file, password, MAX_CONTENT)
}

fn unpack_limited(file: &[u8], password: &str, limit: u64) -> Result<Vec<u8>, CryptoError> {
    let compressed = crypto::decrypt_backup(file, password)?;
    let mut json = Vec::new();
    GzDecoder::new(compressed.as_slice())
        .take(limit + 1)
        .read_to_end(&mut json)
        .map_err(|_| CryptoError::Format)?;
    if json.len() as u64 > limit {
        return Err(CryptoError::Format);
    }
    Ok(json)
}

// ── Target ────────────────────────────────────────────────────────────────────

#[derive(Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
enum Target {
    Webdav {
        url: String,
        user: String,
        password: String,
    },
    Folder {
        path: String,
    },
}

impl Drop for Target {
    fn drop(&mut self) {
        use zeroize::Zeroize;
        if let Target::Webdav { password, .. } = self {
            password.zeroize();
        }
    }
}

fn load_target() -> Result<Target, CmdError> {
    let json = Zeroizing::new(
        secrets::get(SECRET_TARGET)
            .map_err(keystore_err)?
            .ok_or_else(|| err("BACKUP_NOT_CONFIGURED", "no backup target"))?,
    );
    serde_json::from_str(&json).map_err(|e| err("BACKUP_NOT_CONFIGURED", e))
}

fn store_target(target: &Target) -> Result<(), CmdError> {
    let json = Zeroizing::new(serde_json::to_string(target).map_err(|e| err("BACKUP_IO", e))?);
    secrets::set(SECRET_TARGET, &json).map_err(keystore_err)
}

fn load_password() -> Result<Zeroizing<String>, CmdError> {
    secrets::get(SECRET_PASSWORD)
        .map_err(keystore_err)?
        .map(Zeroizing::new)
        .ok_or_else(|| err("BACKUP_PASSWORD_MISSING", "no backup password"))
}

fn crypto_err(e: CryptoError) -> CmdError {
    match e {
        CryptoError::Decrypt => err("BACKUP_DECRYPT", e),
        _ => err("BACKUP_INVALID", e),
    }
}

/// Backup file names as created by the UI (`dojoday-20261227T013509Z.backup`). Prevents the UI
/// from addressing other files in the target.
fn check_name(name: &str) -> Result<(), CmdError> {
    let valid = name.starts_with("dojoday-")
        && name.ends_with(".backup")
        && name.len() <= 100
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '.'))
        && !name.contains("..");
    if valid {
        Ok(())
    } else {
        Err(err("BACKUP_INVALID_NAME", name))
    }
}

fn io_err(e: std::io::Error) -> CmdError {
    match e.kind() {
        std::io::ErrorKind::NotFound => err("BACKUP_FOLDER_NOT_FOUND", e),
        _ => err("BACKUP_IO", e),
    }
}

/// Argon2id is deliberately expensive; it runs on a separate thread so the app does not freeze.
async fn blocking<T: Send + 'static>(
    f: impl FnOnce() -> Result<T, CryptoError> + Send + 'static,
) -> Result<T, CmdError> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| err("BACKUP_IO", e))?
        .map_err(crypto_err)
}

fn webdav(url: &str, user: &str, password: &str) -> Result<WebDav, CmdError> {
    Ok(WebDav::new(url, user, password)?)
}

fn webdav_path(name: &str) -> String {
    format!("{WEBDAV_DIR}/{name}")
}

/// Writes under a temporary name first, so a half-written file never shows up as a backup.
fn write_file(dir: &Path, name: &str, content: &[u8]) -> Result<(), CmdError> {
    let tmp = dir.join(format!("{name}.tmp"));
    std::fs::write(&tmp, content).map_err(io_err)?;
    std::fs::rename(&tmp, dir.join(name)).map_err(io_err)
}

fn check_folder(path: &str) -> Result<PathBuf, CmdError> {
    let dir = PathBuf::from(path);
    if !dir.is_dir() {
        return Err(err("BACKUP_FOLDER_NOT_FOUND", path));
    }
    Ok(dir)
}

// ── Folder access ─────────────────────────────────────────────────────────────
// Android folders chosen through the Storage Access Framework have a `content://` URI and are
// accessed through the folder plugin; all other paths are normal directories.

#[cfg(target_os = "android")]
fn is_document_tree(path: &str) -> bool {
    path.starts_with("content://")
}

#[cfg(target_os = "android")]
fn folder_err(e: tauri_plugin_folder::Error) -> CmdError {
    err("BACKUP_IO", e)
}

async fn folder_list(app: &AppHandle, path: &str) -> Result<Vec<String>, CmdError> {
    #[cfg(target_os = "android")]
    if is_document_tree(path) {
        return app.folder().list(path).await.map_err(folder_err);
    }
    let _ = app;
    Ok(std::fs::read_dir(check_folder(path)?)
        .map_err(io_err)?
        .filter_map(|e| e.ok()?.file_name().into_string().ok())
        .collect())
}

async fn folder_write(
    app: &AppHandle,
    path: &str,
    name: &str,
    file: &[u8],
) -> Result<(), CmdError> {
    #[cfg(target_os = "android")]
    if is_document_tree(path) {
        return app
            .folder()
            .write(path, name, file)
            .await
            .map_err(folder_err);
    }
    let _ = app;
    write_file(&check_folder(path)?, name, file)
}

async fn folder_read(app: &AppHandle, path: &str, name: &str) -> Result<Vec<u8>, CmdError> {
    #[cfg(target_os = "android")]
    if is_document_tree(path) {
        return app.folder().read(path, name).await.map_err(folder_err);
    }
    let _ = app;
    std::fs::read(check_folder(path)?.join(name)).map_err(io_err)
}

async fn folder_delete(app: &AppHandle, path: &str, name: &str) -> Result<(), CmdError> {
    #[cfg(target_os = "android")]
    if is_document_tree(path) {
        return app.folder().delete(path, name).await.map_err(folder_err);
    }
    let _ = app;
    std::fs::remove_file(check_folder(path)?.join(name)).map_err(io_err)
}

// ── Commands ──────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct BackupStatus {
    /// "webdav" or "folder"; None if no target is set
    kind: Option<&'static str>,
    /// WebDAV URL or folder path (not secret)
    location: Option<String>,
    has_password: bool,
}

#[tauri::command]
pub async fn backup_status() -> Result<BackupStatus, CmdError> {
    let has_password = secrets::get(SECRET_PASSWORD)
        .map_err(keystore_err)?
        .is_some();
    let (kind, location) = match load_target() {
        Ok(Target::Webdav { ref url, .. }) => (Some("webdav"), Some(url.clone())),
        Ok(Target::Folder { ref path }) => (Some("folder"), Some(path.clone())),
        Err(e) if e.code == "BACKUP_NOT_CONFIGURED" => (None, None),
        Err(e) => return Err(e),
    };
    Ok(BackupStatus {
        kind,
        location,
        has_password,
    })
}

#[tauri::command]
pub fn backup_set_password(password: String) -> Result<(), CmdError> {
    let password = Zeroizing::new(password);
    if password.is_empty() {
        return Err(err("BACKUP_PASSWORD_MISSING", "empty password"));
    }
    secrets::set(SECRET_PASSWORD, &password).map_err(keystore_err)
}

/// Checks access and creates the `backup` subfolder before storing the target.
#[tauri::command]
pub async fn backup_set_webdav(
    url: String,
    user: String,
    password: String,
) -> Result<(), CmdError> {
    let target = Target::Webdav {
        url,
        user,
        password,
    };
    if let Target::Webdav {
        url,
        user,
        password,
    } = &target
    {
        let dav = webdav(url, user, password)?;
        dav.check().await?;
        dav.ensure_dir(WEBDAV_DIR).await?;
    }
    store_target(&target)
}

/// The folder must exist and be writable; checked with a temporary file. An Android URI from the
/// folder plugin already has write access.
async fn set_folder(app: &AppHandle, path: String) -> Result<(), CmdError> {
    #[cfg(target_os = "android")]
    if is_document_tree(&path) {
        folder_list(app, &path).await?;
        return store_target(&Target::Folder { path });
    }
    let _ = app;
    let dir = check_folder(&path)?;
    let probe = dir.join(".dojoday-write-test");
    std::fs::write(&probe, b"").map_err(io_err)?;
    let _ = std::fs::remove_file(&probe);
    store_target(&Target::Folder { path })
}

/// Runs a blocking dialog off the async runtime's threads.
#[cfg(desktop)]
async fn dialog<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Result<T, CmdError> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| err("BACKUP_IO", e))
}

/// Lets the user choose a folder as backup target (desktop: system dialog; Android: Storage
/// Access Framework) and stores it. Returns the location, or None if the user cancels.
#[tauri::command]
pub async fn backup_choose_folder(app: AppHandle) -> Result<Option<String>, CmdError> {
    #[cfg(desktop)]
    let picked = {
        let handle = app.clone();
        dialog(move || handle.dialog().file().blocking_pick_folder())
            .await?
            .map(|p| p.into_path().map_err(|e| err("BACKUP_IO", e)))
            .transpose()?
            .map(|p| p.to_string_lossy().into_owned())
    };
    #[cfg(target_os = "android")]
    let picked = app.folder().pick().await.map_err(folder_err)?;
    match picked {
        Some(path) => {
            set_folder(&app, path.clone()).await?;
            Ok(Some(path))
        }
        None => Ok(None),
    }
}

/// Removes target and password from this device. Existing backups stay where they are.
#[tauri::command]
pub fn backup_disable() -> Result<(), CmdError> {
    secrets::delete(SECRET_TARGET).map_err(keystore_err)?;
    secrets::delete(SECRET_PASSWORD).map_err(keystore_err)
}

/// Backup file names in the target, unsorted. Other files are left out.
#[tauri::command]
pub async fn backup_list(app: AppHandle) -> Result<Vec<String>, CmdError> {
    let names: Vec<String> = match load_target()? {
        Target::Webdav {
            ref url,
            ref user,
            ref password,
        } => webdav(url, user, password)?
            .list(WEBDAV_DIR)
            .await?
            .into_iter()
            .filter(|e| !e.is_dir)
            .map(|e| e.name)
            .collect(),
        Target::Folder { ref path } => folder_list(&app, path).await?,
    };
    Ok(names
        .into_iter()
        .filter(|n| check_name(n).is_ok())
        .collect())
}

/// Encrypts the content with the stored backup password and writes it to the target.
#[tauri::command]
pub async fn backup_write(app: AppHandle, name: String, content: String) -> Result<(), CmdError> {
    check_name(&name)?;
    let password = load_password()?;
    let file = blocking(move || pack(content.as_bytes(), &password)).await?;
    match load_target()? {
        Target::Webdav {
            ref url,
            ref user,
            ref password,
        } => match webdav(url, user, password)?
            .put_new(&webdav_path(&name), file)
            .await?
        {
            PutOutcome::Created => Ok(()),
            PutOutcome::AlreadyExists => Err(err("BACKUP_EXISTS", name)),
        },
        Target::Folder { ref path } => folder_write(&app, path, &name, &file).await,
    }
}

/// Reads and decrypts a backup from the target. Without `password` the stored one is used; on a
/// new device the UI asks for it.
#[tauri::command]
pub async fn backup_read(
    app: AppHandle,
    name: String,
    password: Option<String>,
) -> Result<String, CmdError> {
    check_name(&name)?;
    let password = match password {
        Some(p) => Zeroizing::new(p),
        None => load_password()?,
    };
    let file = match load_target()? {
        Target::Webdav {
            ref url,
            ref user,
            ref password,
        } => webdav(url, user, password)?
            .get(&webdav_path(&name))
            .await?
            .ok_or_else(|| err("BACKUP_NOT_FOUND", &name))?,
        Target::Folder { ref path } => folder_read(&app, path, &name).await?,
    };
    let json = blocking(move || unpack(&file, &password)).await?;
    String::from_utf8(json).map_err(|e| err("BACKUP_INVALID", e))
}

#[tauri::command]
pub async fn backup_delete(app: AppHandle, name: String) -> Result<(), CmdError> {
    check_name(&name)?;
    match load_target()? {
        Target::Webdav {
            ref url,
            ref user,
            ref password,
        } => Ok(webdav(url, user, password)?
            .delete(&webdav_path(&name))
            .await?),
        Target::Folder { ref path } => folder_delete(&app, path, &name).await,
    }
}

/// Saves a backup as a single file outside the target, encrypted with the stored backup password.
/// The system asks where to save it; `label` names the file type in the desktop dialog. Returns
/// false if the user cancels.
#[tauri::command]
pub async fn backup_export(
    app: AppHandle,
    name: String,
    content: String,
    label: String,
) -> Result<bool, CmdError> {
    check_name(&name)?;
    let password = load_password()?;
    let file = blocking(move || pack(content.as_bytes(), &password)).await?;
    #[cfg(desktop)]
    {
        let handle = app.clone();
        let picked = dialog(move || {
            handle
                .dialog()
                .file()
                .set_file_name(name)
                .add_filter(label, &["backup"])
                .blocking_save_file()
        })
        .await?;
        let Some(path) = picked else { return Ok(false) };
        let path = path.into_path().map_err(|e| err("BACKUP_IO", e))?;
        std::fs::write(path, &file).map_err(io_err)?;
        Ok(true)
    }
    #[cfg(target_os = "android")]
    {
        let _ = label;
        app.folder()
            .export_file(&name, &file)
            .await
            .map_err(folder_err)
    }
}

/// Backup file chosen for import, kept until it is opened with the right password, so a typo
/// does not require choosing the file again.
#[derive(Default)]
pub struct PendingImport(Mutex<Option<Vec<u8>>>);

/// Lets the user choose a backup file, e.g. after a complete data loss. Returns false if the user
/// cancels.
#[tauri::command]
pub async fn backup_import_pick(
    app: AppHandle,
    pending: State<'_, PendingImport>,
    label: String,
) -> Result<bool, CmdError> {
    #[cfg(desktop)]
    let file = {
        let handle = app.clone();
        let picked = dialog(move || {
            handle
                .dialog()
                .file()
                .add_filter(label, &["backup"])
                .blocking_pick_file()
        })
        .await?;
        match picked {
            Some(path) => {
                let path = path.into_path().map_err(|e| err("BACKUP_IO", e))?;
                if std::fs::metadata(&path).map_err(io_err)?.len() > MAX_FILE {
                    return Err(err("BACKUP_INVALID", "file too large"));
                }
                Some(std::fs::read(path).map_err(io_err)?)
            }
            None => None,
        }
    };
    #[cfg(target_os = "android")]
    let file = {
        let _ = label;
        app.folder().import_file().await.map_err(folder_err)?
    };
    let chosen = file.is_some();
    *pending.0.lock().map_err(|e| err("BACKUP_IO", e))? = file;
    Ok(chosen)
}

/// Opens the chosen backup file with the backup password and returns its content.
#[tauri::command]
pub async fn backup_import_open(
    pending: State<'_, PendingImport>,
    password: String,
) -> Result<String, CmdError> {
    let file = pending
        .0
        .lock()
        .map_err(|e| err("BACKUP_IO", e))?
        .clone()
        .ok_or_else(|| err("BACKUP_NOT_FOUND", "no file chosen"))?;
    let password = Zeroizing::new(password);
    let json = blocking(move || unpack(&file, &password)).await?;
    // Opened successfully: the file is no longer needed.
    pending.0.lock().map_err(|e| err("BACKUP_IO", e))?.take();
    String::from_utf8(json).map_err(|e| err("BACKUP_INVALID", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_compresses() {
        let json = format!(
            "{{\"events\":[{}]}}",
            vec!["{\"type\":\"quest.created\"}"; 500].join(",")
        );
        let file = pack(json.as_bytes(), "pw").unwrap();
        assert!(file.len() < json.len() / 10, "{} bytes", file.len());
        assert_eq!(unpack(&file, "pw").unwrap(), json.as_bytes());
    }

    #[test]
    fn rejects_content_above_the_limit() {
        let file = pack(&[b'x'; 1001], "pw").unwrap();
        assert_eq!(unpack_limited(&file, "pw", 1000), Err(CryptoError::Format));
        assert!(unpack_limited(&file, "pw", 1001).is_ok());
    }

    #[test]
    fn accepts_only_backup_names() {
        assert!(check_name("dojoday-20261227T013509Z.backup").is_ok());
        for bad in [
            "keyfile.json",
            "../dojoday-1.backup",
            "dojoday-1/x.backup",
            "dojoday-1.backup.tmp",
        ] {
            assert!(check_name(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn folder_write_leaves_no_temporary_file() {
        let dir = std::env::temp_dir().join(format!("dojoday-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        write_file(&dir, "dojoday-1.backup", b"content").unwrap();
        let names: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        std::fs::remove_dir_all(&dir).unwrap();
        assert_eq!(names, ["dojoday-1.backup"]);
    }

    /// Against a real WebDAV server, e.g. rclone:
    ///   DOJODAY_WEBDAV_URL=http://127.0.0.1:8099/ DOJODAY_WEBDAV_USER=test \
    ///   DOJODAY_WEBDAV_PASS=test-only-local cargo test backup_webdav -- --ignored
    #[tokio::test]
    #[ignore]
    async fn backup_webdav() {
        let url = std::env::var("DOJODAY_WEBDAV_URL").expect("DOJODAY_WEBDAV_URL missing");
        let user = std::env::var("DOJODAY_WEBDAV_USER").unwrap_or_default();
        let pass = std::env::var("DOJODAY_WEBDAV_PASS").unwrap_or_default();
        let dav = webdav(&url, &user, &pass).unwrap();
        dav.check().await.unwrap();
        dav.ensure_dir(WEBDAV_DIR).await.unwrap();

        let name = format!("dojoday-{}.backup", std::process::id());
        let file = pack(b"{\"events\":[]}", "pw").unwrap();
        assert!(matches!(
            dav.put_new(&webdav_path(&name), file).await.unwrap(),
            PutOutcome::Created
        ));
        let listed: Vec<_> = dav
            .list(WEBDAV_DIR)
            .await
            .unwrap()
            .into_iter()
            .map(|e| e.name)
            .collect();
        assert!(listed.contains(&name), "{listed:?}");
        let read = dav.get(&webdav_path(&name)).await.unwrap().unwrap();
        assert_eq!(unpack(&read, "pw").unwrap(), b"{\"events\":[]}");
        dav.delete(&webdav_path(&name)).await.unwrap();
        assert!(dav.get(&webdav_path(&name)).await.unwrap().is_none());
    }

    #[test]
    fn rejects_content_that_is_not_gzip() {
        let file = crypto::encrypt_backup(b"plain", "pw", KdfParams::RECOMMENDED).unwrap();
        assert_eq!(unpack(&file, "pw"), Err(CryptoError::Format));
    }
}
