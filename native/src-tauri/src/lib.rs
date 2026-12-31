mod policy;
mod save;

use tauri::WebviewWindowBuilder;
use tauri::http::{HeaderValue, header};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(save::Saves::default())
        .invoke_handler(tauri::generate_handler![save::save_begin, save::save_chunk, save::save_end])
        .setup(|app| {
            let policies = policy::Policies::load();
            let window = app.config().app.windows.first().expect("tauri.conf.json names no window").clone();
            WebviewWindowBuilder::from_config(app.handle(), &window)?
                .on_web_resource_request(move |request, response| {
                    let headers = response.headers_mut();
                    let kind = headers.get(header::CONTENT_TYPE).and_then(|value| value.to_str().ok()).unwrap_or("");
                    let policy = HeaderValue::from_str(policies.of(request.uri().path(), kind)).expect("a policy is not a header");
                    headers.insert(header::CONTENT_SECURITY_POLICY, policy);
                    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
                    headers.insert(header::REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
                    // The code sandbox has an origin of its own, so it needs leave to read the Python files.
                    if request.uri().path().starts_with("/vendor/pyodide/") {
                        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*"));
                    }
                })
                // The window shows the app and never another site.
                .on_navigation(|url| {
                    !matches!(url.scheme(), "http" | "https") || url.host_str() == Some("tauri.localhost")
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
