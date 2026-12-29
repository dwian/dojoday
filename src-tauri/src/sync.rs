//! Tauri commands for sync, called from src/lib/sync (setup.ts and transport.ts).
//!
//! Combines keystore (`secrets`), encryption (`crypto`) and WebDAV (`webdav`). The sync flow is
//! driven by TypeScript, which only sends and receives the plaintext of log files. WebDAV
//! credentials and the data key never leave Rust.
//!
//! Layout in the cloud storage (docs/Technik/Sicherheit.md):
//!   <base folder>/keyfile.json
//!   <base folder>/log/<device-id>__<uuidv7>.log
//!
//! Errors are sent to the UI as `{ code, detail }`. `code` is a fixed key the UI translates;
//! `detail` holds the technical cause.

use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::State;
use zeroize::Zeroizing;

use crate::crypto::{self, CryptoError, KEY_LEN, KdfParams, KeyFile};
use crate::secrets;
use crate::webdav::{PutOutcome, WebDav, WebDavError};

const KEYFILE: &str = "keyfile.json";
const LOG_DIR: &str = "log";

/// Keystore entries.
const SECRET_CONFIG: &str = "sync-config";
const SECRET_DATA_KEY: &str = "sync-data-key";

#[derive(Debug, Serialize)]
pub struct CmdError {
    pub(crate) code: &'static str,
    pub(crate) detail: String,
}

pub(crate) fn err(code: &'static str, detail: impl ToString) -> CmdError {
    CmdError {
        code,
        detail: detail.to_string(),
    }
}

impl From<WebDavError> for CmdError {
    fn from(e: WebDavError) -> Self {
        let code = match e {
            WebDavError::InvalidUrl => "WEBDAV_INVALID_URL",
            WebDavError::InsecureUrl => "WEBDAV_INSECURE_URL",
            WebDavError::Network(_) => "WEBDAV_NETWORK",
            WebDavError::Unauthorized => "WEBDAV_UNAUTHORIZED",
            WebDavError::NotFound => "WEBDAV_NOT_FOUND",
            WebDavError::Status(_) | WebDavError::InvalidResponse => "WEBDAV_SERVER",
        };
        err(code, e)
    }
}

impl From<CryptoError> for CmdError {
    fn from(e: CryptoError) -> Self {
        let code = match e {
            CryptoError::Decrypt => "SYNC_DECRYPT",
            CryptoError::RecoveryKeyFormat => "SYNC_RECOVERY_KEY_FORMAT",
            _ => "SYNC_CRYPTO",
        };
        err(code, e)
    }
}

/// Keystore error; if the message starts with `KEYSTORE_UNAVAILABLE`, there is no keystore at all.
pub(crate) fn keystore_err(detail: String) -> CmdError {
    if detail.starts_with(crate::secrets::ERR_KEYSTORE_UNAVAILABLE) {
        err("KEYSTORE_UNAVAILABLE", detail)
    } else {
        err("KEYSTORE_ERROR", detail)
    }
}

/// WebDAV credentials, stored as JSON in the keystore.
#[derive(Serialize, Deserialize)]
struct Config {
    url: String,
    user: String,
    password: String,
}

impl Drop for Config {
    fn drop(&mut self) {
        use zeroize::Zeroize;
        self.password.zeroize();
    }
}

fn load_config() -> Result<Config, CmdError> {
    let json = Zeroizing::new(
        secrets::get(SECRET_CONFIG)
            .map_err(keystore_err)?
            .ok_or_else(|| err("SYNC_NOT_CONFIGURED", "sync not configured"))?,
    );
    serde_json::from_str(&json).map_err(|e| err("SYNC_NOT_CONFIGURED", e))
}

fn load_data_key() -> Result<crypto::SecretKey, CmdError> {
    let b64 = Zeroizing::new(
        secrets::get(SECRET_DATA_KEY)
            .map_err(keystore_err)?
            .ok_or_else(|| err("SYNC_NOT_CONFIGURED", "data key missing"))?,
    );
    let bytes = Zeroizing::new(
        data_encoding::BASE64
            .decode(b64.as_bytes())
            .map_err(|e| err("SYNC_CRYPTO", e))?,
    );
    let arr: [u8; KEY_LEN] = bytes
        .as_slice()
        .try_into()
        .map_err(|_| err("SYNC_CRYPTO", "key length"))?;
    Ok(Zeroizing::new(arr))
}

/// Stores credentials and data key. Call only after access was verified.
fn store_credentials(config: &Config, data_key: &[u8; KEY_LEN]) -> Result<(), CmdError> {
    let json = Zeroizing::new(serde_json::to_string(config).map_err(|e| err("SYNC_CRYPTO", e))?);
    let b64 = Zeroizing::new(data_encoding::BASE64.encode(data_key));
    secrets::set(SECRET_CONFIG, &json).map_err(keystore_err)?;
    secrets::set(SECRET_DATA_KEY, &b64).map_err(keystore_err)?;
    Ok(())
}

fn connect(config: &Config) -> Result<WebDav, CmdError> {
    Ok(WebDav::new(&config.url, &config.user, &config.password)?)
}

/// Log file names: letters, digits, `-`, `_` and `.log` only. Prevents the UI from addressing
/// arbitrary paths on the server.
fn check_log_name(name: &str) -> Result<(), CmdError> {
    let valid = name.ends_with(".log")
        && name.len() <= 200
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !name.contains("..");
    if valid {
        Ok(())
    } else {
        Err(err("SYNC_INVALID_NAME", name))
    }
}

fn log_path(name: &str) -> String {
    format!("{LOG_DIR}/{name}")
}

/// Argon2id is deliberately expensive; it runs on a separate thread so the app does not freeze.
async fn blocking<T: Send + 'static>(
    f: impl FnOnce() -> Result<T, CryptoError> + Send + 'static,
) -> Result<T, CmdError> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| err("SYNC_CRYPTO", e))?
        .map_err(CmdError::from)
}

/// Recovery key after creating a sync, until the user confirms having noted it. Kept in the
/// memory of the Rust process so it survives a reload of the UI; never written to disk and gone
/// after a restart.
#[derive(Default)]
pub struct PendingRecovery(Mutex<Option<Zeroizing<String>>>);

// ── Commands ──────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct SyncStatus {
    configured: bool,
    url: Option<String>,
    user: Option<String>,
}

#[tauri::command]
pub async fn sync_status() -> Result<SyncStatus, CmdError> {
    match load_config() {
        Ok(c) => Ok(SyncStatus {
            configured: true,
            url: Some(c.url.clone()),
            user: Some(c.user.clone()),
        }),
        Err(e) if e.code == "SYNC_NOT_CONFIGURED" => Ok(SyncStatus {
            configured: false,
            url: None,
            user: None,
        }),
        Err(e) => Err(e),
    }
}

/// Creates a new sync (first device). Returns the recovery key as text; it is shown once and
/// stored nowhere.
#[tauri::command]
pub async fn sync_setup_new(
    pending: State<'_, PendingRecovery>,
    url: String,
    user: String,
    webdav_password: String,
    sync_password: String,
) -> Result<String, CmdError> {
    let sync_password = Zeroizing::new(sync_password);
    let config = Config {
        url,
        user,
        password: webdav_password,
    };
    let dav = connect(&config)?;
    dav.check().await?;
    if dav.exists(KEYFILE).await? {
        return Err(err(
            "SYNC_ALREADY_EXISTS",
            "the folder already contains a sync",
        ));
    }
    dav.ensure_dir(LOG_DIR).await?;

    let data_key = crypto::generate_key()?;
    let recovery_key = crypto::generate_key()?;
    let (dk, rk) = (data_key.clone(), recovery_key.clone());
    let key_file =
        blocking(move || crypto::create_key_file(&dk, &sync_password, &rk, KdfParams::RECOMMENDED))
            .await?;
    let json = serde_json::to_vec_pretty(&key_file).map_err(|e| err("SYNC_CRYPTO", e))?;

    if dav.put_new(KEYFILE, json).await? == PutOutcome::AlreadyExists {
        return Err(err("SYNC_ALREADY_EXISTS", "another device was faster"));
    }
    store_credentials(&config, &data_key)?;
    let text = crypto::format_recovery_key(&recovery_key);
    if let Ok(mut slot) = pending.0.lock() {
        *slot = Some(Zeroizing::new(text.clone()));
    }
    Ok(text)
}

/// Recovery key not confirmed yet, if any.
#[tauri::command]
pub fn sync_pending_recovery_key(pending: State<'_, PendingRecovery>) -> Option<String> {
    pending
        .0
        .lock()
        .ok()
        .and_then(|slot| slot.as_ref().map(|k| k.to_string()))
}

/// The user confirmed having noted the key: remove it from memory.
#[tauri::command]
pub fn sync_confirm_recovery_key(pending: State<'_, PendingRecovery>) {
    if let Ok(mut slot) = pending.0.lock() {
        *slot = None;
    }
}

/// Joins an existing sync. `secret` is the sync password or, with `use_recovery_key`, the
/// recovery key.
#[tauri::command]
pub async fn sync_join(
    url: String,
    user: String,
    webdav_password: String,
    secret: String,
    use_recovery_key: bool,
) -> Result<(), CmdError> {
    let secret = Zeroizing::new(secret);
    let config = Config {
        url,
        user,
        password: webdav_password,
    };
    let dav = connect(&config)?;
    let json = dav
        .get(KEYFILE)
        .await?
        .ok_or_else(|| err("SYNC_NOT_FOUND", "the folder contains no sync"))?;
    let key_file: KeyFile = serde_json::from_slice(&json).map_err(|e| err("SYNC_CRYPTO", e))?;

    let data_key = if use_recovery_key {
        let rk = crypto::parse_recovery_key(&secret)?;
        crypto::unlock_with_recovery(&key_file, &rk)?
    } else {
        blocking(move || crypto::unlock_with_password(&key_file, &secret)).await?
    };
    store_credentials(&config, &data_key)
}

/// Changes the sync password. The current password must open the key file on the server and
/// yield the data key of this device. Other devices keep working (they store the data key);
/// the new password is needed only to join with a further device. After writing, the key file
/// is read back and checked; if that fails, the previous file is written again.
#[tauri::command]
pub async fn sync_change_password(current: String, new_password: String) -> Result<(), CmdError> {
    let current = Zeroizing::new(current);
    let new_password = Zeroizing::new(new_password);
    let config = load_config()?;
    let data_key = load_data_key()?;
    let dav = connect(&config)?;
    let old_json = dav
        .get(KEYFILE)
        .await?
        .ok_or_else(|| err("SYNC_NOT_FOUND", "the folder contains no sync"))?;
    let key_file: KeyFile = serde_json::from_slice(&old_json).map_err(|e| err("SYNC_CRYPTO", e))?;

    let kf = key_file.clone();
    let opened = blocking(move || crypto::unlock_with_password(&kf, &current)).await?;
    if *opened != *data_key {
        return Err(err("SYNC_DECRYPT", "key file belongs to another sync"));
    }
    let dk = data_key.clone();
    let pw = new_password.clone();
    let changed =
        blocking(move || crypto::change_password(&key_file, &dk, &pw, KdfParams::RECOMMENDED))
            .await?;
    let json = serde_json::to_vec_pretty(&changed).map_err(|e| err("SYNC_CRYPTO", e))?;
    dav.put(KEYFILE, json).await?;

    // Read back: the new file must open with the new password.
    let check = async {
        let json = dav
            .get(KEYFILE)
            .await?
            .ok_or_else(|| err("SYNC_NOT_FOUND", "key file vanished"))?;
        let kf: KeyFile = serde_json::from_slice(&json).map_err(|e| err("SYNC_CRYPTO", e))?;
        let opened = blocking(move || crypto::unlock_with_password(&kf, &new_password)).await?;
        if *opened == *data_key {
            Ok(())
        } else {
            Err(err("SYNC_CRYPTO", "key file check failed"))
        }
    };
    if let Err(e) = check.await {
        dav.put(KEYFILE, old_json).await?;
        return Err(e);
    }
    Ok(())
}

/// Removes credentials and data key from this device; data on the server remains.
#[tauri::command]
pub async fn sync_disconnect() -> Result<(), CmdError> {
    secrets::delete(SECRET_DATA_KEY).map_err(keystore_err)?;
    secrets::delete(SECRET_CONFIG).map_err(keystore_err)?;
    Ok(())
}

/// Deletes all sync data on the server and disconnects this device. Local data is kept. Other
/// devices cannot sync until the sync is created again and they reconnect.
#[tauri::command]
pub async fn sync_delete_remote() -> Result<(), CmdError> {
    let dav = connect(&load_config()?)?;
    // Key file first, so no device can join meanwhile.
    dav.delete(KEYFILE).await?;
    dav.delete(LOG_DIR).await?;
    secrets::delete(SECRET_DATA_KEY).map_err(keystore_err)?;
    secrets::delete(SECRET_CONFIG).map_err(keystore_err)?;
    Ok(())
}

/// Names of all log files on the server.
#[tauri::command]
pub async fn sync_list() -> Result<Vec<String>, CmdError> {
    let dav = connect(&load_config()?)?;
    Ok(dav
        .list(LOG_DIR)
        .await?
        .into_iter()
        .filter(|e| !e.is_dir && check_log_name(&e.name).is_ok())
        .map(|e| e.name)
        .collect())
}

/// Encrypts and uploads a new log file. True if it was newly created.
#[tauri::command]
pub async fn sync_upload(name: String, content: String) -> Result<bool, CmdError> {
    check_log_name(&name)?;
    let data_key = load_data_key()?;
    let path = log_path(&name);
    let encrypted = crypto::encrypt_log(&data_key, content.as_bytes(), &path)?;
    let dav = connect(&load_config()?)?;
    Ok(dav.put_new(&path, encrypted).await? == PutOutcome::Created)
}

/// Downloads and decrypts a log file.
#[tauri::command]
pub async fn sync_download(name: String) -> Result<String, CmdError> {
    check_log_name(&name)?;
    let data_key = load_data_key()?;
    let path = log_path(&name);
    let dav = connect(&load_config()?)?;
    let encrypted = dav
        .get(&path)
        .await?
        .ok_or_else(|| err("WEBDAV_NOT_FOUND", &path))?;
    let plain = crypto::decrypt_log(&data_key, &encrypted, &path)?;
    String::from_utf8(plain).map_err(|e| err("SYNC_CRYPTO", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_file_names() {
        assert!(check_log_name("0190abcd-1234__0190ef.log").is_ok());
        assert!(check_log_name("../keyfile.json").is_err());
        assert!(check_log_name("a/b.log").is_err());
        assert!(check_log_name("keyfile.json").is_err());
        assert!(check_log_name("..log").is_err());
        assert!(check_log_name(&format!("{}.log", "a".repeat(300))).is_err());
    }
}
