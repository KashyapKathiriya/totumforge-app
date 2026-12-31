//! Saving a file. The page names no path: the person picks one, and the page gets a number for it.

use std::collections::HashMap;
use std::fs::File;
use std::io::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU32, Ordering};

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::{FilePath, FsExt, OpenOptions};

#[derive(Default)]
pub struct Saves {
    last: AtomicU32,
    open: Mutex<HashMap<u32, (File, FilePath)>>,
}

/// The suggested name, without anything that would read as a folder.
fn plain_name(name: &str) -> String {
    let clean: String = name.chars().filter(|c| !c.is_control() && !"/\\:*?\"<>|".contains(*c)).collect();
    let clean = clean.trim_matches(['.', ' ']);
    if clean.is_empty() { "download".into() } else { clean.into() }
}

#[tauri::command]
pub async fn save_begin<R: Runtime>(app: AppHandle<R>, saves: State<'_, Saves>, name: String) -> Result<Option<u32>, String> {
    let name = plain_name(&name);
    let dialog = app.dialog().file().set_file_name(&name);
    #[cfg(desktop)]
    let dialog = match name.rsplit_once('.') {
        Some((_, ending)) => dialog.add_filter(ending.to_uppercase(), &[ending]),
        None => dialog,
    };
    let Some(path) = dialog.blocking_save_file() else { return Ok(None) };
    let mut how = OpenOptions::new();
    how.write(true).create(true).truncate(true);
    let file = app.fs().open(path.clone(), how).map_err(|error| error.to_string())?;
    let token = saves.last.fetch_add(1, Ordering::Relaxed) + 1;
    saves.open.lock().unwrap().insert(token, (file, path));
    Ok(Some(token))
}

#[tauri::command]
pub fn save_chunk(request: Request<'_>, saves: State<'_, Saves>) -> Result<(), String> {
    let token: u32 = request.headers().get("token").and_then(|value| value.to_str().ok()?.parse().ok()).ok_or("no token")?;
    let decoded: Vec<u8>;
    let bytes: &[u8] = match request.body() {
        InvokeBody::Raw(bytes) => bytes,
        // Android cannot send bytes as they are, so they arrive as a list of numbers.
        InvokeBody::Json(value) => {
            decoded = serde_json::from_value(value.clone()).map_err(|error| error.to_string())?;
            &decoded
        }
    };
    let mut open = saves.open.lock().unwrap();
    let (file, _) = open.get_mut(&token).ok_or("nothing is being saved")?;
    file.write_all(bytes).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_end(saves: State<'_, Saves>, token: u32, complete: bool) -> Result<(), String> {
    let Some((mut file, path)) = saves.open.lock().unwrap().remove(&token) else { return Ok(()) };
    file.flush().map_err(|error| error.to_string())?;
    drop(file);
    // Half a file is worse than none. Android's picked files are not paths, and are left as they are.
    if !complete && let FilePath::Path(path) = path {
        let _ = std::fs::remove_file(path);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::plain_name;

    #[test]
    fn a_name_cannot_pick_a_folder() {
        assert_eq!(plain_name("../../etc/passwd"), "etcpasswd");
        assert_eq!(plain_name("C:\\a\\b.txt"), "Cab.txt");
        assert_eq!(plain_name("..."), "download");
        assert_eq!(plain_name("report.pdf"), "report.pdf");
    }
}
