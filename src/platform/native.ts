import { invoke } from "@tauri-apps/api/core";
import { goBack } from "./back";
import type { Platform } from "./contract";

const SITE = "https://totumforge-app.vercel.app";
/** Small enough that a phone does not run out of memory while a chunk crosses into the app. */
const CHUNK = 512 * 1024;

const android = typeof navigator !== "undefined" && /Android/.test(navigator.userAgent);

// The page never sees or names a path: the app asks the person, and hands back a number for what they picked.
async function saveFile({ blob, name }: { name: string; blob: Blob }) {
  const token = await invoke<number | null>("save_begin", { name });
  if (token === null) return "cancelled" as const;
  let complete = false;
  try {
    for (let at = 0; at < blob.size; at += CHUNK) {
      const bytes = new Uint8Array(await blob.slice(at, at + CHUNK).arrayBuffer());
      await invoke("save_chunk", bytes, { headers: { token: String(token) } });
    }
    complete = true;
  } finally {
    await invoke("save_end", { token, complete });
  }
  return "saved" as const;
}

// Some libraries save by clicking their own download link, which the apps' web views do not handle.
function catchDownloads() {
  const take = (link: HTMLAnchorElement) => {
    if (!link.hasAttribute("download") || !/^(blob|data):/.test(link.href)) return false;
    const name = link.download || "download";
    // Read now: the library may let go of the address as soon as the click returns.
    void fetch(link.href)
      .then((response) => response.blob())
      .then((blob) => saveFile({ name, blob }))
      .catch((error) => console.error("save:", error));
    return true;
  };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!take(this)) click.call(this);
  };
  document.addEventListener(
    "click",
    (event) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && take(link)) event.preventDefault();
    },
    true,
  );
}
if (typeof document !== "undefined") {
  catchDownloads();
  Object.assign(window, { totumBack: goBack });
}

export const platform: Platform = {
  kind: android ? "android" : "windows",
  saveFile,
  relayOrigin: () => SITE,
  siteOrigin: () => SITE,
};

// The system bars' icons must be dark on a light page and light on a dark one, whatever the phone's own theme is.
// MainActivity.kt answers to TotumShell.bars().
function followTheme() {
  const shell = (window as unknown as { TotumShell?: { bars?: (dark: boolean) => void } }).TotumShell;
  if (!android || !shell?.bars) return;
  let last: boolean | undefined;
  const report = () => {
    for (const element of [document.body, document.documentElement]) {
      const [red = 0, green = 0, blue = 0, alpha = 1] = (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      if (alpha === 0) continue;
      const dark = 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128;
      if (dark !== last) shell.bars?.((last = dark));
      return;
    }
  };
  new MutationObserver(report).observe(document.documentElement, { attributes: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", report);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", report);
  else report();
  addEventListener("load", report);
}
if (typeof document !== "undefined") followTheme();
