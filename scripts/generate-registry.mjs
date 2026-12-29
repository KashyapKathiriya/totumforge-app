// Finds every tool folder and writes the lists the app imports. Adding a tool means adding a folder.
// Runs before dev, build and test. Use --check to fail when the lists are out of date.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const engine = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "engine");
const tools = join(engine, "tools");
const slugs = readdirSync(tools, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(tools, entry.name, "tool.ts")))
  .map((entry) => entry.name)
  .sort();
const having = (file) => slugs.filter((slug) => existsSync(join(tools, slug, file)));
const NOTE = "// Written by scripts/generate-registry.mjs. Do not edit.\n";

const list = (names, prefix, file, pick) =>
  names.map((slug, i) => `import ${pick ? `{ ${pick} as ${prefix}${i} }` : `${prefix}${i}`} from "./tools/${slug}/${file}";`).join("\n");
const loaders = (names, file) => names.map((slug) => `  "${slug}": () => import("./tools/${slug}/${file}"),`).join("\n");

const files = {
  // Plain data only. This is all the interface loads up front.
  "registry.generated.ts": `${NOTE}import type { ToolDeclaration } from "./core/contract";
import { routeTools } from "./convert/declare";
${list(slugs, "tool", "tool")}

const FOLDERS: ToolDeclaration[] = [${slugs.map((_, i) => `tool${i}`).join(", ")}];
/** The hand-made tools, then one for each conversion that none of them covers. */
export const DECLARATIONS: ToolDeclaration[] = [...FOLDERS, ...routeTools(FOLDERS)];
`,
  "runners.generated.ts": `${NOTE}import type { EngineFile, RunTool } from "./core/contract";

export const RUNNERS: Record<string, () => Promise<{ run: RunTool; load?: () => Promise<unknown> }>> = {
${loaders(slugs, "run")}
};

export const SAMPLE_FILES: Record<string, () => Promise<{ sampleFiles: () => Promise<EngineFile[]> }>> = {
${loaders(having("sample-files.ts"), "sample-files")}
};
`,
  "detectors.generated.ts": `${NOTE}import type { DetectTool } from "./core/contract";
${list(having("detect.ts"), "detect", "detect", "detect")}

export const DETECTORS: Record<string, DetectTool> = {
${having("detect.ts")
  .map((slug, i) => `  "${slug}": detect${i},`)
  .join("\n")}
};
`,
};

for (const slug of slugs)
  for (const file of ["run.ts", "samples.ts"]) if (!existsSync(join(tools, slug, file))) throw new Error(`src/engine/tools/${slug} has no ${file}`);

let stale = false;
for (const [name, content] of Object.entries(files)) {
  const path = join(engine, name);
  // Git on Windows may check files out with other line ends. That is not a change.
  const current = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "";
  if (current === content) continue;
  stale = true;
  if (!process.argv.includes("--check")) writeFileSync(path, content);
}
if (stale && process.argv.includes("--check")) {
  console.error("The tool lists are out of date. Run: pnpm prepare-app");
  process.exit(1);
}
console.log(`${slugs.length} tools`);
