//! The website's security policies, which the server sends as headers. In the apps they are added here.
//! Tauri itself sets a policy on pages only, which would leave the workers that run the tools able to reach any site.

use serde_json::Value;

const POLICIES: &str = include_str!("../../../security/policies.json");
/// How pages talk to the app.
const IPC: &str = "ipc: http://ipc.localhost https://ipc.localhost";
/// Live sharing goes through the website's relay.
const RELAY: &str = "https://totumforge-app.vercel.app wss://totumforge-app.vercel.app";
/// Where the apps serve their files from on Windows and Android.
const SITE: &str = " https://tauri.localhost";

pub struct Policies {
    page: String,
    worker: String,
    model_worker: String,
    download_worker: String,
    request_worker: String,
    sandbox: String,
}

impl Policies {
    pub fn load() -> Self {
        let all: Value = serde_json::from_str(POLICIES).expect("security/policies.json is not JSON");
        let rules = |name: &str| -> Vec<String> {
            let list = all[name].as_array().unwrap_or_else(|| panic!("no policy named {name}"));
            list.iter().map(|rule| rule.as_str().expect("a rule is not text").to_owned()).collect()
        };
        let page = rules("page")
            .iter()
            .map(|rule| if rule.starts_with("connect-src ") { format!("{rule} {IPC} {RELAY}") } else { rule.clone() })
            .collect::<Vec<_>>()
            .join("; ");
        Self {
            page,
            worker: rules("page").join("; "),
            model_worker: rules("modelWorker").join("; "),
            download_worker: rules("downloadWorker").join("; "),
            request_worker: rules("requestWorker").join("; "),
            sandbox: rules("sandbox").join("; ").replace("{site}", SITE),
        }
    }

    /// Every response gets one, so nothing that runs is left without a policy.
    pub fn of(&self, path: &str, content_type: &str) -> &str {
        match path {
            "/model-worker.js" => &self.model_worker,
            "/download-worker.js" => &self.download_worker,
            "/request-worker.js" => &self.request_worker,
            "/run-sandbox.html" => &self.sandbox,
            _ if content_type.starts_with("text/html") => &self.page,
            _ => &self.worker,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_pages_reach_the_app_and_the_relay() {
        let policies = Policies::load();
        let page = policies.of("/", "text/html; charset=utf-8");
        assert!(page.contains("connect-src 'self' blob: data: ipc:"));
        assert!(page.contains("wss://totumforge-app.vercel.app"));
        let worker = policies.of("/_next/static/chunks/worker.js", "text/javascript");
        assert!(worker.contains("connect-src 'self' blob: data:;"));
        assert!(!worker.contains("vercel"));
        assert!(policies.of("/model-worker.js", "text/javascript").starts_with("default-src 'none'"));
        assert!(policies.of("/download-worker.js", "text/javascript").contains("huggingface.co"));
        assert!(policies.of("/request-worker.js", "text/javascript").starts_with("default-src 'none'"));
    }

    #[test]
    fn the_code_sandbox_is_sealed_off() {
        let policies = Policies::load();
        let sandbox = policies.of("/run-sandbox.html", "text/html; charset=utf-8");
        assert!(sandbox.starts_with("sandbox allow-scripts;"));
        assert!(sandbox.contains("connect-src 'self' https://tauri.localhost;"));
        assert!(!sandbox.contains("ipc:"));
        assert!(!sandbox.contains("vercel"));
    }
}
