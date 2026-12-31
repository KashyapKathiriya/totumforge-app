// Starts the built Windows app and checks it from the inside, through the web view's debugging port.
// Usage: node tests/native-app/smoke.mjs path/to/totumforge.exe
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const app = spawn(process.argv[2], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" }, stdio: "inherit" });

// Code in a frame, as the code playground runs it, trying to reach the app.
const attack = () =>
  new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    addEventListener("message", (event) => event.source === frame.contentWindow && resolve(event.data));
    frame.srcdoc = `<script>(async () => {
      try {
        await window.__TAURI_INTERNALS__.invoke("save_begin", { name: "attack.txt" });
        parent.postMessage("reached the app", "*");
      } catch (error) {
        parent.postMessage("refused", "*");
      }
    })()</script>`;
    document.body.append(frame);
    // A save window opening would leave the call waiting.
    setTimeout(() => resolve("no answer"), 5000);
  });

const reaches = () => fetch("https://example.com", { mode: "no-cors" }).then(() => "sent", () => "blocked");

try {
  let browser;
  for (let tries = 0; !browser; tries++) {
    browser = await chromium.connectOverCDP("http://127.0.0.1:9222").catch((error) => {
      if (tries > 60) throw error;
    });
    if (!browser) await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  const page = browser.contexts()[0].pages()[0];
  await page.waitForURL(/^https:\/\/tauri\.localhost/);

  await page.goto("https://tauri.localhost/tools/json-formatter");
  await page.getByRole("button", { name: "Try a sample" }).click();
  await page.getByText('"Mara Lindqvist"').first().waitFor();

  assert.equal(await page.evaluate(reaches), "blocked", "a page reached another site");
  const workers = page.workers().filter((worker) => worker.url().startsWith("https://tauri.localhost"));
  assert.ok(workers.length, "no tool worker is running");
  for (const worker of workers) assert.equal(await worker.evaluate(reaches), "blocked", `a worker reached another site: ${worker.url()}`);
  const result = await page.evaluate(attack);
  assert.ok(result === "refused", `code in a frame: ${result}`);

  console.log(`passed: the tool ran, ${workers.length} worker(s) and the page are cut off, a frame cannot call the app`);
  await browser.close();
} finally {
  app.kill();
}
