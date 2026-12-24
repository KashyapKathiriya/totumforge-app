// Copies the text recognition files out of node_modules, so the app serves them itself.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const to = join(root, "public", "vendor", "tesseract");

const here = createRequire(import.meta.url);
const folder = (name, require = here) => dirname(require.resolve(`${name}/package.json`));
const tesseract = folder("tesseract.js");
// The core belongs to tesseract.js, and pnpm only shows it to tesseract.js.
const core = folder("tesseract.js-core", createRequire(join(tesseract, "package.json")));

// The browser picks one core, depending on which CPU features it supports.
const cores = ["tesseract-core-lstm", "tesseract-core-simd-lstm", "tesseract-core-relaxedsimd-lstm"];
const files = [
  [join(tesseract, "dist/worker.min.js"), "worker.min.js"],
  [join(folder("@tesseract.js-data/eng"), "4.0.0_best_int/eng.traineddata.gz"), "lang/eng.traineddata.gz"],
  ...cores.map((name) => [join(core, `${name}.wasm.js`), `core/${name}.wasm.js`]),
];

for (const [source, target] of files) {
  const b = join(to, target);
  if (existsSync(b) && statSync(source).size === statSync(b).size) continue;
  mkdirSync(dirname(b), { recursive: true });
  copyFileSync(source, b);
}
