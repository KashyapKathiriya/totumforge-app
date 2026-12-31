// Builds the static export that the Windows and Android apps bundle, into out/.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";

// Next.js finds these by their exact names, so *.web.ts does not work for them (it serves them at the wrong address).
// The apps need none of them, so they are set aside for the length of the build.
const webOnly = ["src/app/manifest.ts", "src/app/robots.ts", "src/app/sitemap.ts", "src/app/tools/[slug]/opengraph-image.tsx"];
const aside = (path) => `${path}.web-only`;
const restore = () => {
  for (const path of webOnly) if (existsSync(aside(path))) renameSync(aside(path), path);
};

restore(); // In case an earlier build was killed half way.
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));
process.on("exit", restore);

// Type files left by a web build name routes that this build leaves out.
rmSync(".next", { recursive: true, force: true });
rmSync("out", { recursive: true, force: true });
for (const path of webOnly) renameSync(path, aside(path));
execFileSync("pnpm build", { stdio: "inherit", shell: true, env: { ...process.env, TOTUM_TARGET: "native" } });
restore();

// The bundler copies the AI runtime a second time, but it is only ever loaded from vendor/ort (core/onnx.ts).
const media = "out/_next/static/media";
for (const name of readdirSync(media)) if (/^ort-.*\.wasm$/.test(name)) rmSync(`${media}/${name}`);
