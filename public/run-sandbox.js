/*
 * Runs the code sandbox's programs. This page is served with a "sandbox" policy (see next.config.ts), so it
 * has an origin of its own: no storage, cookies or access to the site, and no network but the Python files.
 * The program runs in a worker, so that an endless loop can be stopped by throwing this frame away.
 */
function runner() {
  let lines = 0;
  const post = (type, text) => self.postMessage({ type, text });
  const out = (level, text) => {
    if (lines++ < 2000) post(level, String(text).slice(0, 5000));
    else if (lines === 2001) post("warn", "Too much output. The rest is not shown.");
  };
  const show = (value) => {
    if (typeof value === "string") return value;
    if (value instanceof Error) return value.stack || String(value);
    if (typeof value === "function") return value.toString();
    try {
      return JSON.stringify(value, (_, v) => (typeof v === "bigint" ? `${v}n` : v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : v)) ?? String(value);
    } catch {
      return String(value);
    }
  };
  for (const level of ["log", "info", "warn", "error", "debug"]) console[level] = (...values) => out(level, values.map(show).join(" "));
  self.addEventListener("unhandledrejection", (e) => out("error", `Unhandled rejection: ${show(e.reason)}`));

  async function javascript(files, entry) {
    const done = new Map();
    const AsyncFunction = (async () => {}).constructor;
    const find = (from, wanted) => {
      if (!wanted.startsWith(".")) throw new Error(`Cannot find "${wanted}". Packages cannot be installed here; import your own files with ./name.`);
      const parts = from.split("/").slice(0, -1);
      for (const part of wanted.split("/")) {
        if (part === "..") parts.pop();
        else if (part !== ".") parts.push(part);
      }
      const base = parts.join("/");
      const found = [base, `${base}.ts`, `${base}.js`, `${base}.json`, `${base}/index.ts`, `${base}/index.js`].find((name) => Object.hasOwn(files, name));
      if (!found) throw new Error(`Cannot find the file "${wanted}".`);
      return found;
    };
    const load = (name, Kind) => {
      if (done.has(name)) return done.get(name).exports;
      const mod = { exports: {} };
      done.set(name, mod);
      if (name.endsWith(".json")) mod.exports = JSON.parse(files[name]);
      else {
        const body = new Kind("require", "module", "exports", `${files[name]}\n//# sourceURL=${name}`);
        const result = body((wanted) => load(find(name, wanted), Function), mod, mod.exports);
        if (Kind === AsyncFunction) return result;
      }
      return mod.exports;
    };
    // The file that is run may use await at its top level.
    await load(entry, AsyncFunction);
  }

  let python = null;
  let input = [];
  async function runPython(files, entry, base) {
    if (!python) {
      post("status", "Loading Python…");
      // Python looks for the kind of worker it is in by loading an empty data: script. The policy refuses that,
      // and Firefox logs the refusal as an error, so it is refused here instead.
      const load = self.importScripts.bind(self);
      self.importScripts = (...urls) => {
        if (urls.some((url) => String(url).startsWith("data:"))) throw new TypeError("data: scripts are not allowed here.");
        load(...urls);
      };
      importScripts(`${base}pyodide.js`);
      python = await self.loadPyodide({ indexURL: base });
    }
    python.setStdout({ batched: (text) => out("log", text) });
    python.setStderr({ batched: (text) => out("error", text) });
    python.setStdin({ stdin: () => input.shift() ?? null });
    for (const [name, text] of Object.entries(files)) {
      const folders = name.split("/").slice(0, -1);
      folders.forEach((_, i) => python.FS.mkdirTree(`/project/${folders.slice(0, i + 1).join("/")}`));
      python.FS.mkdirTree("/project");
      python.FS.writeFile(`/project/${name}`, text);
    }
    post("status", "");
    python.globals.set("__entry__", `/project/${entry}`);
    await python.runPythonAsync(`
import os, runpy, sys, importlib
os.chdir("/project")
if "/project" not in sys.path: sys.path.insert(0, "/project")
for name, module in list(sys.modules.items()):
    if str(getattr(module, "__file__", "")).startswith("/project/"): del sys.modules[name]
importlib.invalidate_caches()
try:
    runpy.run_path(__entry__, run_name="__main__")
except SystemExit:
    pass
`);
  }

  self.onmessage = async ({ data }) => {
    lines = 0;
    const started = performance.now();
    try {
      if (data.language === "python") {
        input = data.input ? data.input.split("\n") : [];
        await runPython(data.files, data.entry, data.python);
      } else await javascript(data.files, data.entry);
      post("done", `Finished in ${Math.round(performance.now() - started)} ms`);
    } catch (error) {
      out("error", error && error.stack && data.language !== "python" ? error.stack : String((error && error.message) || error));
      post("done", "Stopped with an error");
    }
  };
}

let worker = null;
const tell = (message) => parent.postMessage({ sandbox: message }, "*");

addEventListener("message", (event) => {
  if (event.source !== parent || !event.data || !event.data.run) return;
  if (!worker) {
    worker = new Worker(URL.createObjectURL(new Blob([`(${runner})()`], { type: "text/javascript" })));
    worker.onmessage = ({ data }) => tell(data);
    worker.onerror = (e) => {
      tell({ type: "error", text: e.message || "The runner stopped." });
      tell({ type: "done", text: "Stopped with an error" });
    };
  }
  worker.postMessage({ ...event.data.run, python: new URL("/vendor/pyodide/", location.href).href });
});
addEventListener("DOMContentLoaded", () => tell({ type: "ready" }));
