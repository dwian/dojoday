// Only `pick` is callable from the UI; file access goes through the Rust API used by the backup.
const COMMANDS: &[&str] = &["pick"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
