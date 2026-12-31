fn main() {
    // Naming the commands means a page may call only those that capabilities/ grants.
    let commands = tauri_build::AppManifest::new().commands(&["save_begin", "save_chunk", "save_end"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands)).expect("failed to run tauri-build");
}
