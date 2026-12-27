//! Local network permission.
//!
//! Since Android 17 (API 37), apps cannot reach devices in the local network, e.g. a Nextcloud
//! server at 192.168.x.x, until the runtime permission `ACCESS_LOCAL_NETWORK` is granted.
//! Without it TCP connections time out.
//! https://developer.android.com/privacy-and-security/local-network-permission
//!
//! Commands, used by the sync and calendar setup in the settings page:
//! - `plugin:localnet|status`  – current state, without asking
//! - `plugin:localnet|request` – asks if needed and returns the new state
//!
//! On desktop and on Android before version 17 there is no such restriction; the result is
//! always "granted".

use serde::{Deserialize, Serialize};
#[cfg(target_os = "android")]
use tauri::Manager;
use tauri::Runtime;
use tauri::plugin::{Builder, PermissionState, TauriPlugin};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalNetworkStatus {
    pub local_network: PermissionState,
}

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[cfg(target_os = "android")]
    #[error(transparent)]
    Plugin(#[from] tauri::plugin::mobile::PluginInvokeError),
}

impl Serialize for Error {
    fn serialize<S: serde::Serializer>(&self, s: S) -> std::result::Result<S::Ok, S::Error> {
        s.serialize_str(&self.to_string())
    }
}

type Result<T> = std::result::Result<T, Error>;

#[cfg(target_os = "android")]
struct Handle<R: Runtime>(tauri::plugin::PluginHandle<R>);

/// Arguments for `checkPermissions`/`requestPermissions` of Tauri's Kotlin base class `Plugin`:
/// the aliases of the requested permissions. Tauri rejects an empty argument (`null`).
#[cfg(target_os = "android")]
#[derive(Serialize)]
struct PermissionArgs {
    permissions: [&'static str; 1],
}

#[cfg(target_os = "android")]
fn run<R: Runtime>(app: &tauri::AppHandle<R>, command: &str) -> Result<LocalNetworkStatus> {
    let args = PermissionArgs {
        permissions: ["localNetwork"],
    };
    Ok(app
        .state::<Handle<R>>()
        .0
        .run_mobile_plugin(command, args)?)
}

#[tauri::command]
async fn status<R: Runtime>(app: tauri::AppHandle<R>) -> Result<LocalNetworkStatus> {
    #[cfg(target_os = "android")]
    return run(&app, "status");
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        Ok(LocalNetworkStatus {
            local_network: PermissionState::Granted,
        })
    }
}

#[tauri::command]
async fn request<R: Runtime>(app: tauri::AppHandle<R>) -> Result<LocalNetworkStatus> {
    #[cfg(target_os = "android")]
    return run(&app, "request");
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        Ok(LocalNetworkStatus {
            local_network: PermissionState::Granted,
        })
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("localnet")
        .invoke_handler(tauri::generate_handler![status, request])
        .setup(|_app, _api| {
            // The Kotlin part is only loaded on Android.
            #[cfg(target_os = "android")]
            {
                let handle =
                    _api.register_android_plugin("de.drya.dojoday.localnet", "LocalNetworkPlugin")?;
                _app.manage(Handle(handle));
            }
            Ok(())
        })
        .build()
}
