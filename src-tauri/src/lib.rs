mod backup;
mod caldav;
mod crypto;
mod secrets;
mod storage;
mod sync;
mod webdav;

use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

/// Database migrations. Each runs exactly once and atomically. Never change existing ones,
/// only append new ones with a higher version.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "Ereignisprotokoll und Gerätedaten",
            // include_str! embeds the file into the binary at compile time.
            sql: include_str!("../migrations/0001_events.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "Verarbeitete Protokolldateien der Synchronisation",
            sql: include_str!("../migrations/0002_sync.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// Help pages on GitHub per UI language. Fixed here, so the UI cannot open any other address.
fn help_url(language: &str) -> Option<&'static str> {
    match language {
        "de" => Some("https://github.com/dwian/dojoday/blob/main/docs/de/README.md#hilfe"),
        "en" => Some("https://github.com/dwian/dojoday/blob/main/docs/en/README.md#help"),
        _ => None,
    }
}

#[tauri::command]
fn open_help(app: tauri::AppHandle, language: String) -> Result<(), sync::CmdError> {
    use tauri_plugin_opener::OpenerExt;
    let url = help_url(&language).ok_or_else(|| sync::err("UNKNOWN_LANGUAGE", &language))?;
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| sync::err("OPEN_FAILED", e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // Folder and file dialogs for backups; on Android plugins/folder provides them.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_dialog::init());
    builder
        // Local network permission (Android 17+), see plugins/localnet
        .plugin(tauri_plugin_localnet::init())
        .plugin(tauri_plugin_folder::init())
        .plugin(tauri_plugin_opener::init())
        // The SQL plugin is registered here because the database path is only known at runtime.
        .setup(|app| {
            let url = storage::prepare(app.handle())?;
            app.handle().plugin(
                tauri_plugin_sql::Builder::default()
                    .add_migrations(&url, migrations())
                    .build(),
            )?;
            app.manage(storage::DbUrl(url));
            Ok(())
        })
        // Pending recovery key, shared by the sync commands via `State`
        .manage(sync::PendingRecovery::default())
        // Backup file chosen for import, until it is opened with the password
        .manage(backup::PendingImport::default())
        .invoke_handler(tauri::generate_handler![
            storage::db_url,
            open_help,
            sync::sync_status,
            sync::sync_setup_new,
            sync::sync_pending_recovery_key,
            sync::sync_confirm_recovery_key,
            sync::sync_join,
            sync::sync_disconnect,
            sync::sync_change_password,
            sync::sync_delete_remote,
            sync::sync_list,
            sync::sync_upload,
            sync::sync_download,
            caldav::caldav_status,
            caldav::caldav_discover,
            caldav::caldav_setup,
            caldav::caldav_disconnect,
            caldav::caldav_list,
            caldav::caldav_get,
            caldav::caldav_put,
            caldav::caldav_delete,
            backup::backup_status,
            backup::backup_set_password,
            backup::backup_set_webdav,
            backup::backup_choose_folder,
            backup::backup_disable,
            backup::backup_list,
            backup::backup_write,
            backup::backup_read,
            backup::backup_delete,
            backup::backup_export,
            backup::backup_import_pick,
            backup::backup_import_open
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
