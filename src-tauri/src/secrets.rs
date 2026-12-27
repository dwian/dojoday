//! Access to the operating system's keystore, used by the `sync` and `caldav` modules only.
//!
//! Linux: Secret Service via D-Bus (KWallet, GNOME Keyring).
//! Android: Android Keystore, values encrypted with AES-GCM in SharedPreferences.
//! Windows: Credential Manager (untested so far; no Windows machine available).
//!
//! Secrets are never logged.

use std::sync::Mutex;

use keyring_core::{Entry, Error};

/// Service name under which all entries are stored.
const SERVICE: &str = "de.drya.dojoday";

/// Fixed error prefix when no keystore is available; the UI translates it into a hint. The
/// technical cause follows after the colon.
pub const ERR_KEYSTORE_UNAVAILABLE: &str = "KEYSTORE_UNAVAILABLE";

/// Set only after a successful setup. If setup fails, e.g. because KWallet is disabled, the next
/// access tries again, so the user can enable the keystore without restarting the app.
static STORE_READY: Mutex<bool> = Mutex::new(false);

/// Registers the platform store as default, if not done yet.
fn ensure_store() -> Result<(), String> {
    // The mutex keeps two concurrent calls from setting up the store twice.
    let mut ready = STORE_READY.lock().map_err(|e| e.to_string())?;
    if *ready {
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    let store = zbus_secret_service_keyring_store::Store::new();
    #[cfg(target_os = "android")]
    let store = android_native_keyring_store::Store::new();
    #[cfg(windows)]
    let store = windows_native_keyring_store::Store::new();

    let store = store.map_err(|e| format!("{ERR_KEYSTORE_UNAVAILABLE}: {e}"))?;
    keyring_core::set_default_store(store);
    *ready = true;
    Ok(())
}

/// Drops the store so the next access opens a new connection.
#[cfg(target_os = "linux")]
fn reset_store() {
    if let Ok(mut ready) = STORE_READY.lock() {
        keyring_core::unset_default_store();
        *ready = false;
    }
}

/// Readable name of an entry in the keystore's user interface (KWallet, GNOME Keyring).
#[cfg(target_os = "linux")]
fn label(key: &str) -> String {
    format!("DojoDay: {key}")
}

#[cfg(target_os = "linux")]
fn new_entry(key: &str) -> keyring_core::Result<Entry> {
    let label = label(key);
    let modifiers = std::collections::HashMap::from([("label", label.as_str())]);
    Entry::new_with_modifiers(SERVICE, key, &modifiers)
}

#[cfg(not(target_os = "linux"))]
fn new_entry(key: &str) -> keyring_core::Result<Entry> {
    Entry::new(SERVICE, key)
}

/// Runs `op` on the entry `key`.
///
/// On Linux the connection to the Secret Service holds an encrypted session. If KWallet
/// (ksecretd) restarts while the app is running, the new service no longer knows that session
/// ("Can't find session"). On such a platform error the connection is rebuilt once and the
/// operation repeated.
fn with_entry<T>(key: &str, op: impl Fn(&Entry) -> keyring_core::Result<T>) -> Result<T, String> {
    let run = || -> Result<keyring_core::Result<T>, String> {
        ensure_store()?;
        Ok(op(&new_entry(key).map_err(|e| e.to_string())?))
    };

    let result = run()?;
    #[cfg(target_os = "linux")]
    let result = match result {
        Err(Error::PlatformFailure(_)) => {
            reset_store();
            run()?
        }
        other => other,
    };
    result.map_err(|e| e.to_string())
}

// Deliberately no Tauri commands: the UI must not read the keystore directly, otherwise the data
// key would reach the WebView. Access only through Rust modules such as `sync`.

pub fn set(key: &str, value: &str) -> Result<(), String> {
    with_entry(key, |e| {
        e.set_password(value)?;
        // The label is only applied when an item is created; entries from older versions get it here.
        #[cfg(target_os = "linux")]
        if let Some(cred) = e
            .as_any()
            .downcast_ref::<zbus_secret_service_keyring_store::cred::Specifier>()
        {
            cred.set_label(&label(key))?;
        }
        Ok(())
    })
}

/// None if there is no entry.
pub fn get(key: &str) -> Result<Option<String>, String> {
    with_entry(key, |e| match e.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(Error::NoEntry) => Ok(None),
        Err(err) => Err(err),
    })
}

/// Deleting a missing entry is not an error.
pub fn delete(key: &str) -> Result<(), String> {
    with_entry(key, |e| match e.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(err) => Err(err),
    })
}
