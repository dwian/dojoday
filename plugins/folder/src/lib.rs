//! Files in a user-chosen folder on Android, through the Storage Access Framework
//! (docs/de/Funktionen/Datensicherung.md). The Android file picker of the dialog plugin cannot
//! choose folders, and the fs plugin is limited to the app folder.
//!
//! - `plugin:folder|pick` (UI): lets the user choose a folder; returns its URI or null.
//! - [`FolderExt::folder`] (Rust, used by the backup): list, write, read and delete files in that
//!   folder, export and import single files.
//!
//! On other platforms the backup works with normal paths; `pick` is unsupported there.

use serde::{Deserialize, Serialize};
use tauri::plugin::{Builder, TauriPlugin};
use tauri::{Manager, Runtime};

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[cfg(target_os = "android")]
    #[error(transparent)]
    Plugin(#[from] tauri::plugin::mobile::PluginInvokeError),
    #[error("invalid data from the Android plugin")]
    InvalidData,
    #[error("only available on Android")]
    Unsupported,
}

impl Serialize for Error {
    fn serialize<S: serde::Serializer>(&self, s: S) -> std::result::Result<S::Ok, S::Error> {
        s.serialize_str(&self.to_string())
    }
}

pub type Result<T> = std::result::Result<T, Error>;

#[derive(Debug, Serialize, Deserialize)]
pub struct Picked {
    pub uri: Option<String>,
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
#[derive(Serialize)]
struct FolderArgs<'a> {
    uri: &'a str,
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
#[derive(Serialize)]
struct FileArgs<'a> {
    uri: &'a str,
    name: &'a str,
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
#[derive(Serialize)]
struct WriteArgs<'a> {
    uri: &'a str,
    name: &'a str,
    data: String,
}

#[cfg_attr(not(target_os = "android"), allow(dead_code))]
#[derive(Serialize)]
struct ExportArgs<'a> {
    name: &'a str,
    data: String,
}

#[derive(Deserialize)]
struct Names {
    names: Vec<String>,
}

#[derive(Deserialize)]
struct Data {
    data: Option<String>,
}

#[derive(Deserialize)]
struct Saved {
    saved: bool,
}

/// Binary content travels as Base64 through the JSON bridge to Kotlin.
fn decode(data: &str) -> Result<Vec<u8>> {
    data_encoding::BASE64
        .decode(data.as_bytes())
        .map_err(|_| Error::InvalidData)
}

fn encode(data: &[u8]) -> String {
    data_encoding::BASE64.encode(data)
}

pub struct Folder<R: Runtime> {
    #[cfg(target_os = "android")]
    handle: tauri::plugin::PluginHandle<R>,
    #[cfg(not(target_os = "android"))]
    _runtime: std::marker::PhantomData<fn() -> R>,
}

impl<R: Runtime> Folder<R> {
    #[cfg(target_os = "android")]
    async fn call<T: serde::de::DeserializeOwned>(
        &self,
        command: &str,
        args: impl Serialize,
    ) -> Result<T> {
        Ok(self.handle.run_mobile_plugin_async(command, args).await?)
    }

    #[cfg(not(target_os = "android"))]
    async fn call<T: serde::de::DeserializeOwned>(
        &self,
        _command: &str,
        _args: impl Serialize,
    ) -> Result<T> {
        Err(Error::Unsupported)
    }

    pub async fn pick(&self) -> Result<Option<String>> {
        Ok(self.call::<Picked>("pick", ()).await?.uri)
    }

    /// File names directly in the folder.
    pub async fn list(&self, uri: &str) -> Result<Vec<String>> {
        Ok(self.call::<Names>("list", FolderArgs { uri }).await?.names)
    }

    /// Creates a new file; fails if it exists.
    pub async fn write(&self, uri: &str, name: &str, data: &[u8]) -> Result<()> {
        let args = WriteArgs {
            uri,
            name,
            data: encode(data),
        };
        self.call::<serde::de::IgnoredAny>("write", args)
            .await
            .map(|_| ())
    }

    pub async fn read(&self, uri: &str, name: &str) -> Result<Vec<u8>> {
        let data = self
            .call::<Data>("read", FileArgs { uri, name })
            .await?
            .data;
        decode(&data.ok_or(Error::InvalidData)?)
    }

    pub async fn delete(&self, uri: &str, name: &str) -> Result<()> {
        self.call::<serde::de::IgnoredAny>("delete", FileArgs { uri, name })
            .await
            .map(|_| ())
    }

    /// Asks where to save the file. Returns false if the user cancels.
    pub async fn export_file(&self, name: &str, data: &[u8]) -> Result<bool> {
        let args = ExportArgs {
            name,
            data: encode(data),
        };
        Ok(self.call::<Saved>("exportFile", args).await?.saved)
    }

    /// Asks for a file to read. Returns None if the user cancels.
    pub async fn import_file(&self) -> Result<Option<Vec<u8>>> {
        match self.call::<Data>("importFile", ()).await?.data {
            Some(d) => Ok(Some(decode(&d)?)),
            None => Ok(None),
        }
    }
}

pub trait FolderExt<R: Runtime> {
    fn folder(&self) -> &Folder<R>;
}

impl<R: Runtime, T: Manager<R>> FolderExt<R> for T {
    fn folder(&self) -> &Folder<R> {
        self.state::<Folder<R>>().inner()
    }
}

#[tauri::command]
async fn pick<R: Runtime>(app: tauri::AppHandle<R>) -> Result<Picked> {
    Ok(Picked {
        uri: app.folder().pick().await?,
    })
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("folder")
        .invoke_handler(tauri::generate_handler![pick])
        .setup(|app, _api| {
            // The Kotlin part is only loaded on Android.
            #[cfg(target_os = "android")]
            let folder = Folder {
                handle: _api.register_android_plugin("de.drya.dojoday.folder", "FolderPlugin")?,
            };
            #[cfg(not(target_os = "android"))]
            let folder = Folder::<R> {
                _runtime: std::marker::PhantomData,
            };
            app.manage(folder);
            Ok(())
        })
        .build()
}
