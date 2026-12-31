// Starts the built Windows app and checks it from the inside, through the web view's debugging port.
// Usage: node tests/native-app/smoke.mjs path/to/totumforge.exe
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const app = spawn(process.argv[2], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" }, stdio: "inherit" });
app.on("exit", (code) => console.log(`the app exited with code ${code}`));

// When the debugging port never opens, this says whether the app and its web view are running, and with what.
const processes = () =>
  execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object Name -match 'totumforge|msedgewebview2' | Select-Object Name, CommandLine | Format-List | Out-String -Width 4000"]).toString();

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
      if (tries > 30) {
        console.log(processes());
        throw error;
      }
    });
    if (!browser) await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  // The port can open before the window has its page.
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? (await context.waitForEvent("page"));
  await page.waitForURL(/^https:\/\/tauri\.localhost/);

  await page.goto("https://tauri.localhost/tools/json-formatter");
  await page.getByRole("button", { name: "Try a sample" }).click();
  // The status line under the output, which only a finished run writes.
  await page.getByText(/22 lines/).waitFor();

  assert.equal(await page.evaluate(reaches), "blocked", "a page reached another site");
  const running = () => page.workers().filter((worker) => worker.url().startsWith("https://tauri.localhost"));
  for (let tries = 0; !running().length && tries < 20; tries++) await new Promise((resolve) => setTimeout(resolve, 500));
  const workers = running();
  assert.ok(workers.length, `no tool worker is running, only: ${page.workers().map((worker) => worker.url().slice(0, 100)).join(", ") || "none"}`);
  for (const worker of workers) assert.equal(await worker.evaluate(reaches), "blocked", `a worker reached another site: ${worker.url()}`);
  const result = await page.evaluate(attack);
  assert.ok(result === "refused", `code in a frame: ${result}`);

  // The code sandbox has a page and a policy of its own, and Python is read across origins.
  await page.goto("https://tauri.localhost/edit/coderunner#f=new");
  const output = page.getByRole("log", { name: "Output" });
  await page.getByRole("button", { name: "Run main.ts" }).click();
  await output.getByText("Hello, Grace!").waitFor();
  await page.getByRole("textbox", { name: "Code of main.ts" }).fill('fetch("https://example.com", { mode: "no-cors" }).then(() => console.log("sent"), () => console.log("blocked"))');
  await page.getByRole("button", { name: "Run main.ts" }).click();
  await output.getByText("blocked", { exact: true }).waitFor();
  await page.getByRole("button", { name: "main.py" }).click();
  await page.getByRole("button", { name: "Run main.py" }).click();
  await page.getByRole("button", { name: "Download and run" }).click();
  await output.getByText("Squares: [0, 1, 4, 9, 16, 25, 36, 49]").waitFor({ timeout: 60_000 });

  console.log(`passed: the tool ran, ${workers.length} worker(s) and the page are cut off, a frame cannot call the app, the code sandbox runs and reaches nothing`);
  await browser.close();
} finally {
  app.kill();
}
