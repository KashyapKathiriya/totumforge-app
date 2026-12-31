// Copies the files that text recognition and PDF drawing and writing load while they run, so the app serves them itself.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vendor = join(root, "public", "vendor");

const here = createRequire(import.meta.url);
const folder = (name, require = here) => dirname(require.resolve(`${name}/package.json`));
const tesseract = folder("tesseract.js");
// The core belongs to tesseract.js, and pnpm only shows it to tesseract.js.
const core = folder("tesseract.js-core", createRequire(join(tesseract, "package.json")));

// The browser picks one core, depending on which CPU features it supports.
const cores = ["tesseract-core-lstm", "tesseract-core-simd-lstm", "tesseract-core-relaxedsimd-lstm"];
// PDF.js needs these for Asian text, fonts that a file leaves out, and rare picture types.
const pdfjs = folder("pdfjs-dist");
const drawing = ["cmaps", "standard_fonts", "wasm", "iccs"].flatMap((part) =>
  // The script engine in there is only for forms, which are never run.
  readdirSync(join(pdfjs, part))
    .filter((name) => !name.startsWith("quickjs"))
    .map((name) => [join(pdfjs, part, name), `pdfjs/${part}/${name}`]),
);
// The AI runtime, for the models that run on the device.
const ort = dirname(here.resolve("onnxruntime-web"));
const runtime = ["ort-wasm-simd-threaded", "ort-wasm-simd-threaded.asyncify"].flatMap((name) =>
  ["mjs", "wasm"].map((type) => [join(ort, `${name}.${type}`), `ort/${name}.${type}`]),
);
// The handwriting and label fonts of the team whiteboard.
const boardFonts = join(root, "node_modules/@excalidraw/excalidraw/dist/prod/fonts");
const whiteboard = readdirSync(boardFonts, { recursive: true })
  .filter((name) => name.endsWith(".woff2"))
  .map((name) => [join(boardFonts, name), `excalidraw/fonts/${name.replaceAll("\\", "/")}`]);
// Python for the code sandbox.
const pyodide = folder("pyodide");
const snake = ["pyodide.js", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map((name) => [join(pyodide, name), `pyodide/${name}`]);
// Unpacking for CBR comics.
const rar = folder("libarchive.js");
const archive = ["worker-bundle.js", "libarchive.wasm"].map((name) => [join(rar, "dist", name), `libarchive/${name}`]);
// Reading for DjVu books. The browser picks one build, depending on whether it supports SIMD, so both are served.
const djvu = dirname(here.resolve("djvu-rs"));
const djvuFiles = ["djvu_rs.js", ...["simd128", "scalar"].flatMap((name) => [`${name}/djvu_rs.js`, `${name}/djvu_rs_bg.wasm`])].map((name) => [join(djvu, name), `djvu/${name}`]);
const files = [
  ...snake,
  ...djvuFiles,
  ...archive,
  ...whiteboard,
  ...runtime,
  [join(tesseract, "dist/worker.min.js"), "tesseract/worker.min.js"],
  ...["eng", "hin", "spa"].map((lang) => [
    join(folder(`@tesseract.js-data/${lang}`), `4.0.0_best_int/${lang}.traineddata.gz`),
    `tesseract/lang/${lang}.traineddata.gz`,
  ]),
  ...cores.map((name) => [join(core, `${name}.wasm.js`), `tesseract/core/${name}.wasm.js`]),
  ...drawing,
  // For letters the fonts built into every PDF reader do not have, such as the rupee sign.
  ...["DejaVuSans.ttf", "DejaVuSans-Bold.ttf"].map((name) => [join(folder("dejavu-fonts-ttf"), "ttf", name), `fonts/${name}`]),
];

for (const [source, target] of files) {
  const b = join(vendor, target);
  if (existsSync(b) && statSync(source).size === statSync(b).size) continue;
  mkdirSync(dirname(b), { recursive: true });
  copyFileSync(source, b);
}
