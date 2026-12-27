// Generates the permissions `localnet:allow-status` and `localnet:allow-request` and includes
// the Android part (folder `android`) in the app project.
const COMMANDS: &[&str] = &["status", "request"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
