# TotumForge native apps: architecture plan

Windows desktop and Android apps built with Tauri 2, sharing the web app's engine and interface.
Written 31 December 2026 against `main` at `d9efd86`. This is a plan; nothing here is built yet.

## 1. Decisions

| Topic | Decision |
| --- | --- |
| Wrapper | **Tauri 2** for Windows and Android, from one Rust crate |
| Interface and engine | The existing Next.js app, exported as static files and bundled inside the app |
| Repository | Same repo. New `native/` package and `crates/` folder; no fork of `src/` |
| Shared core | `src/engine` stays as it is. Two new seams: a **platform port** and an **engine host** |
| Heavy work | Rust crates, compiled to WASM for the web and linked natively in the apps, only where a benchmark justifies it |
| Storage | IndexedDB first (already behind an interface), with backup files in a folder the user picks |
| Page origin | `https://tauri.localhost`, chosen before the first release because changing it later loses users' data |
| Windows release | Unsigned test installer first, then the Microsoft Store as MSIX (free signing) |
| Android release | Signed APK for testing, then Google Play |
| Backend | None now. A third engine host can be added later without touching the tools |
| Blood | An isolated experiment at most. Nothing ships from it |

### Why Tauri

| Option | For | Against |
| --- | --- | --- |
| **Tauri 2** (2.13.1) | Windows and Android from one project; Rust core is where the heavy engines will live; uses the system WebView, so no bundled browser | Android support is younger: printing and downloads need our own code (section 4) |
| Capacitor (9.2.1) + Electron (45.8.3) | Capacitor's Android plugins are more mature | Two wrappers to maintain; Electron ships its own Chromium; Rust needs separate JNI and Node bindings |
| Flutter, Kotlin or .NET | Fully native controls | Rewrites the interface and all 317 tool folders |

Tauri uses WebView2 on Windows and Android System WebView. Both are Chromium-based, so the engine behaves much as it does in Chrome.

## 2. What was tested

The biggest unknown was whether this Next.js app can be exported at all, so I tried it in a throwaway copy.

- **It works with small changes.** The export built in under a minute. Served with Tauri's file lookup rules, the home page, tool pages, an editor and Files all opened, the JSON formatter ran in its worker, and moving between pages did not reload. There were no console errors or missing files.
- **`cacheComponents` and `partialPrefetching` must be off for the export.** Next.js does not support either with `output: "export"` yet.
- **Server-only files can be left out by name.** Files renamed to `*.web.ts` are picked up by the web build and ignored by the native one, through `pageExtensions`. Both builds passed from the same source, and the web build kept its proxy, API routes, sitemap and share images.
- **Size:** 269 MB on disk, 75 MB compressed. ONNX Runtime is included twice; dropping the second copy gives 64 MB.

Not tested: a real Tauri build, WebView2, or an Android device. That is milestone 1.

## 3. Architecture

```
                src/visual  (React interface, unchanged)
                     |                       |
               src/bridge              src/platform   <- new
                     |                  web | native
          engine host (new seam)             |
     worker | native | remote (later)        |
        |        |                           |
  src/engine   native/src-tauri  <-----------+
  TypeScript     Rust commands
        |        |
        +-- crates/*  Rust cores: WASM on the web, linked in the apps
```

### Layout

```
native/                 pnpm workspace package: @tauri-apps/cli, api and plugins
  src-tauri/            tauri.conf.json, capabilities/, src/, gen/android/
crates/                 Cargo workspace: pure Rust engines, added when needed
security/policies.json  one list of content security policies, for web and native
src/platform/           contract.ts, web.ts, native.ts
```

### Seam 1: the platform port

Everything the interface asks of the device goes through one interface, chosen at build time by an alias, so the website never ships Tauri code.

```ts
export interface Platform {
  readonly kind: "web" | "windows" | "android";
  readonly can: { print: boolean; screenCapture: boolean; speech: boolean; directHttp: boolean; watchFolder: boolean };
  saveFile(file: EngineFile): Promise<"saved" | "cancelled">;
  openFiles(options: { multiple?: boolean; accept?: string }): Promise<EngineFile[]>;
  onFilesOpened(listener: (files: EngineFile[]) => void): () => void; // "Open with" and Android's Share
  print(): Promise<void>;
  openLink(url: string): Promise<void>;
  relayOrigin(): string;
  secrets: { get(key: string): Promise<string | null>; set(key: string, value: string | null): Promise<void> };
}
```

The code is ready for this. Downloads go through `downloadFile` in `visual/lib/output.ts`, printing has two callers, and received files can enter through `useOpenFiles`. Screens check `platform.can`, never the platform's name.

### Seam 2: the engine host

`WorkerPool.call` with `engine/protocol.ts` is already a message contract. Name it as an interface and put it in front of the pool:

```ts
export interface EngineHost {
  call<K extends CallName>(call: K, args: Calls[K]["args"], more?: CallSettings): Promise<Calls[K]["result"]>;
}
```

- `WorkerHost` is today's pool and stays the default everywhere.
- `NativeHost` sends a tool to Rust when that tool has a native runner, with the same progress, cancel and `ToolError` shapes.
- `RemoteHost` comes with the optional backend.

A tool declares its extra runners in `tool.ts`, and the bridge picks one. Tools and screens do not change. All hosts must pass the tool's existing `samples.ts`.

## 4. Blockers and how to handle each

| Blocker | Handling |
| --- | --- |
| `proxy.ts`, `api/collab/*` | Rename to `*.web.ts`. `TOTUM_TARGET=native` sets `output: "export"` and `pageExtensions: ["tsx", "ts"]`. `robots.ts`, `sitemap.ts`, `manifest.ts` and the tool `opengraph-image.tsx` keep their names, because Next.js serves renamed ones at the wrong address; `scripts/build-native.mjs` sets them aside |
| `headers()` is ignored in an export | Move the policies to `security/policies.json`. `next.config.ts` reads it for the web; the app applies it in Tauri's `on_web_resource_request` |
| **Workers get no policy in Tauri** | Tauri sets a policy on HTML only. Without the hook, the tool engine's worker could reach any site, breaking the promise that files stay on the device. The hook must cover every response, including `model-worker.js` and `download-worker.js`. Set Tauri's own `csp` to null so the two do not conflict, and add only its `ipc:` addresses to the page policy. Test that a blocked request fails |
| Downloads on Android | Tauri's Android WebView has no download handling, so blob links are expected to do nothing. `saveFile` uses the system save dialog, sending the bytes in chunks |
| Printing on Android | Tauri's print call does nothing there. Add a small Kotlin plugin using Android's `PrintManager`. It covers PDF export for documents and slides |
| Live sharing uses relative addresses | Use `platform.relayOrigin()`, the live site in the apps, and allow only that host in the page policy. The relay must accept the origin `https://tauri.localhost`, and the copy route needs CORS for its `x-write-key` header. That origin is shared by all Tauri apps, so it is a filter, not authentication; the room keys still protect content |
| Share links use `location.origin` | Build them from the live site's address |
| Service worker | Off in native; every file is already in the app. `startOffline` returns early and the offline messages are hidden |
| Vercel Analytics | Already left out, since it only loads on Vercel. Keep the apps free of tracking |
| Screen recording and speech on Android | WebView does not offer them reliably. Hide them through `can` at first |

**User code and native commands.** Custom tools and the code playground run user code in iframes. Tauri warns that on Android it cannot tell an iframe's request from the page's own. So native commands must be few and must never accept a file path from the page: Rust hands out an opaque token for something the user picked, and only that token works. No shell or broad file system permission. An attack test from a custom tool is part of milestone 1.

## 5. Files, offline and storage

- **Offline:** complete from first launch, including text recognition data. Models from Hugging Face still download after consent.
- **Files:** Windows gets native open and save dialogs, drag and drop and "Open with". Android gets the system picker, save dialog and Share. No storage permission is needed.
- **App data:** IndexedDB and localStorage in the app's private folder. `engine/workspace/contract.ts` has a `Backend` interface, so a SQLite or folder version can replace it later without changing screens. Collaborative documents keep their own Yjs databases and need separate handling then.
- **Backup matters more here,** because uninstalling deletes everything. Offer an automatic backup file in a folder the user picks, in the format the site already exports.
- **Website and app do not share data.** The first-run screen offers to import a backup from the website.
- **Secrets:** model API keys move from localStorage to Windows Credential Manager and Android Keystore.

## 6. Build, sign and release

### Versions (checked today)

Node 26.15.1 LTS, pnpm 12.31.0, Rust 1.101.0, Tauri 2.13.1, JDK 21, and Android target SDK 37 (the default since Tauri 2.12). CI still uses Node 22, so move it to 26 first. Pin Rust in `rust-toolchain.toml` and commit `Cargo.lock`. Minimum Android version: 10 (API 29), to be confirmed on a device.

### Commands

```
pnpm build:native                                               # static export into out/
pnpm --filter native tauri build --bundles nsis                 # Windows installer
pnpm --filter native tauri android build --apk --target aarch64 # test APK
pnpm --filter native tauri android build --aab                  # Google Play
```

`tauri.conf.json` takes its version from `package.json`. A `native-v*` tag runs GitHub Actions: `windows-latest` builds the installer, `ubuntu-latest` builds Android, and both attach to a draft release that a person publishes. The cloud container can build Android once the SDK is installed, but the Windows installer should be built on Windows.

### Windows signing

| Route | Cost | Result |
| --- | --- | --- |
| Unsigned installer | Free | SmartScreen warns; Smart App Control blocks it. Testing only |
| **Microsoft Store, MSIX** | Free | Microsoft signs it and there is no warning. **Recommended.** Tauri makes only EXE and MSI, so this needs an extra packaging step such as `tauri-windows-bundle` |
| Azure Artifact Signing | About $10 a month | Individuals in the USA and Canada only |
| Standard (OV) certificate | $150 to $300 a year | Warnings until reputation builds |
| SignPath Foundation | Free | Needs an open source licence; this repo has none today |

The direct installer updates itself through Tauri's updater, with its own free signing key. The Store version updates through the Store, so the updater is off there.

### Android signing

- Create one release key, stored as GitHub Actions secrets with an offline copy. **Never commit it: this repo is public.** For apps installed outside Play, losing it means existing users cannot update.
- **Testing:** Google is rolling out developer verification for apps installed outside Play, worldwide in stages during 2027. A free limited account covers up to 50 devices; broad distribution needs a $25 account. ADB installs are not affected.
- **Google Play:** a newer personal account needs 12 testers for 14 days in a row before release, so start that early.

### Permanent choices

The app ID, the page origin and the Android key cannot change after release without users losing data or updates. Proposed ID: `io.github.kashyapkathiriya.totumforge`. If you plan to buy a domain, decide first and base the ID on it.

## 7. Keeping web and native together

1. One source tree. Platform code lives only in `src/platform` and `native/`, and ESLint blocks `@tauri-apps/*` anywhere else.
2. Every pull request also runs the native export and a short browser check of it, so a server-only feature cannot break the apps unnoticed.
3. New server routes must be named `*.web.ts`. A new metadata file goes in the list in `scripts/build-native.mjs`.
4. One policy file feeds both builds, with a test that they match.
5. The same tool samples run against the TypeScript, WASM and native runners.
6. Before the first public release, add a version number to the sharing protocol. Installed apps lag behind the site.
7. CI fails if the compressed export passes 75 MB.

The interface is shared, but the apps should not feel like a website: safe areas, the Android back button, touch targets, the keyboard and window state all need care. That is milestone 3.

## 8. Heavy engines in Rust

Each engine is a plain Rust crate with no Tauri or browser code, plus two thin adapters: `wasm-bindgen` for the web and a Tauri command for the apps. The same crate can later run on a server.

Add one only if it is at least twice as fast on a real file, or does something the web cannot. Candidates, in order:

1. **Direct HTTP for the API client.** Requests from Rust are not subject to browser CORS, so this is the clearest gain from going native. Local model servers such as Ollama benefit too.
2. **Large image batches.** Good parallel work that can also ship as WASM.
3. **On-device AI.** Native ONNX Runtime can use the GPU; compare with today's WASM version.
4. **Real LaTeX.** Tectonic (0.17.0) on Windows first. It downloads its packages, so it needs consent.
5. **Video conversion.** Large, with codec licences to check. Decide separately.

### Blood

[blood-lang.org](https://blood-lang.org/) calls it early pre-alpha and its cryptography unaudited. Its interface library covers macOS, Linux and the browser, with no mention of Windows or Android. It does compile to WASM, so a safe experiment is one small text tool behind the normal `run` contract, checked by that tool's samples, on a branch that is never released.

## 9. Optional backend, later

- **Heavy jobs:** add `RemoteHost`. Such tools declare `network: "data"` and ask before sending anything.
- **Sync:** build on the encrypted sharing engine, so a server only ever holds sealed data.
- **Accounts:** needed only for sync and paid jobs. Every local tool keeps working without one.
- The apps talk to a versioned address such as `/api/v1`, because old versions stay installed.

## 10. Risks

| Risk | Response |
| --- | --- |
| A native build weakens the privacy promise | The policy hook, the attack test and token-only file access are release gates |
| Older Android WebViews lack features | Check the WebView version at start and ask for an update; test on a mid-range phone |
| Large files run out of memory on Android | Send in chunks, set limits per platform, move the worst cases to Rust |
| Embedding 269 MB makes builds slow or large | Drop the duplicate ONNX files first; next, replace the prebuilt page per conversion with one shared page |
| `tauri-plugin-android-fs` is community-made | Keep it behind `saveFile`; the fallback is a small Kotlin plugin |
| Next.js export limits change | The CI export check catches it. The interface could move to Vite later, since the engine does not depend on Next.js |
| Data loss on uninstall | Automatic backup and a clear first-run note |

## 11. Milestones

Effort is rough working time for Claude, including builds and tests. Device checks and store reviews are extra.

| # | Milestone | Done when | Effort |
| --- | --- | --- | --- |
| 0 | **Export:** `*.web.ts` names, `TOTUM_TARGET`, shared policy file, Node 26, CI check | Both builds pass from one source and the website is unchanged | 1 to 2 hours |
| 1 | **Proof on real devices:** Tauri shell, policy hook, save, relay address, service worker off | Installer and APK run offline on your PC and phone; a file saves; blocked-request and custom-tool attack tests pass | 3 to 5 hours |
| 2 | **Platform port:** dialogs, "Open with", Share, printing, secrets, backup | No screen calls a device feature directly; web tests still pass | 4 to 6 hours |
| 3 | **Native feel:** safe areas, back button, keyboard, touch, window state, first run | Reviewed on a phone and on Windows at 9/10 or better | 3 to 5 hours |
| 4 | **Release:** tagged builds, keys, updater, MSIX, store listings | Store version installs without warnings; Play closed test running | 3 to 4 hours, then 14 days or more for Play |
| 5 | **First Rust engine:** engine host seam and direct HTTP, then one benchmarked crate | Samples pass on every host, with the gain measured | 3 to 6 hours |
| 6 | **Optional:** SQLite storage, more engines, backend, Blood experiment | Decided one at a time | Not estimated |

Milestone 1 is the decision point. If WebView2 or Android fails there, only the shell is lost: the export and both seams would also serve Capacitor.

**For the build:** do 0 and 1 in separate pull requests, and stop after 1 for a check on real devices.

### Needed from the owner

- App ID, before the first public release
- A Microsoft Store account (free) and a Google Play account ($25), at milestone 4
- An Android phone for the check at milestone 1

## Sources

[Next.js static exports](https://nextjs.org/docs/app/guides/static-exports) ·
[Tauri 2.12](https://v2.tauri.app/blog/tauri-2.12/) ·
[Tauri capabilities](https://v2.tauri.app/security/capabilities/) ·
[Tauri and the Microsoft Store](https://v2.tauri.app/distribute/microsoft-store/) ·
[Tauri Windows signing](https://v2.tauri.app/distribute/sign/windows/) ·
[Microsoft signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options) ·
[SignPath terms](https://signpath.org/terms) ·
[Android developer verification](https://developer.android.com/developer-verification/guides/faq?hl=en) ·
[Google Play testing rule](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) ·
[tauri-windows-bundle](https://github.com/Choochmeque/tauri-windows-bundle) ·
[tauri-plugin-android-fs](https://docs.rs/crate/tauri-plugin-android-fs/latest)

The Tauri worker policy, Android printing and Android download findings come from reading the source of `tauri` 2.13.1 and `wry` 0.58.3.
