import { openArchive } from "../../core/archive";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

interface Folder {
  children: Map<string, Folder>;
  folder: boolean;
}
const MAX_PATHS = 20_000;
const node = (): Folder => ({ children: new Map(), folder: false });
const invalid = (message: string) =>
  new ToolError("invalid_input", message, { fix: "Paste one path per line, such as src/app/page.tsx, or open a ZIP." });

/** Gitignore-like rules: a plain name matches anywhere, a slash ties it to the top, a trailing slash means folders. */
function ignorer(rules: string): (path: string[], folder: boolean) => boolean {
  const tests = rules
    .split(/[,\n]+/)
    .map((r) => r.trim())
    .filter((r) => r && !r.startsWith("#"))
    .slice(0, 100)
    .map((rule) => {
      // Many wildcards in one pattern can take very long to fail.
      if (rule.split("*").length > 6)
        throw new ToolError("invalid_input", "A pattern has too many * signs.", { fix: "Use up to five in one pattern." });
      const onlyFolders = rule.endsWith("/");
      const body = rule.replace(/\/$/, "").slice(0, 200);
      const rooted = body.includes("/");
      const source = body
        .replace(/^\//, "")
        .replace(/\*{2,}/g, "\0")
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*+/g, "[^/]*")
        .replace(/\?/g, "[^/]")
        .replace(/\0\/?/g, ".*");
      const test = new RegExp(`^${source}$`);
      return (path: string[], folder: boolean) => (folder || !onlyFolders) && test.test(rooted ? path.join("/") : path.at(-1)!);
    });
  return (path, folder) => tests.some((test) => test(path, folder));
}

/** Turns the drawing that "tree" prints back into paths. Other lists come back unchanged. */
function undraw(lines: string[]): string[] {
  const branch = /^((?:[│|]?[ \u00a0]+)*)(?:[├└][─━]+|[|`+\\]-+)[ \u00a0]?(.+)$/;
  if (!lines.some((line) => branch.test(line))) return lines;
  const at: string[] = [];
  const out: string[] = [];
  for (const line of lines) {
    const found = branch.exec(line);
    // The first line is the folder itself, and the last one counts what was listed.
    if (!found) continue;
    const depth = Math.floor([...found[1]].length / 4);
    at.length = Math.min(at.length, depth);
    at.push(found[2].trim().replace(/\/$/, ""));
    out.push(`${at.join("/")}${/\/\s*$/.test(found[2]) ? "/" : ""}`);
  }
  return out;
}

/** Also reads the output of "tree" and "find". */
async function readPaths(input: unknown): Promise<string[]> {
  if (typeof input !== "object") return String(input ?? "").split("\n");
  const file = input as EngineFile;
  const head = new Uint8Array(await file.blob.slice(0, 4096).arrayBuffer());
  if (head.includes(0) || (head[0] === 0x50 && head[1] === 0x4b)) {
    const archive = await openArchive(file.blob, file.name);
    return archive.entries.map((entry) => (entry.kind === "folder" ? `${entry.path.replace(/\/$/, "")}/` : entry.path));
  }
  if (file.blob.size > 5 * 1024 ** 2) throw new ToolError("too_large", "The list is over 5 MB.", { fix: "Use a shorter list." });
  return (await file.blob.text()).split("\n");
}

export const run: RunTool = async (inputs, options) => {
  const lines = undraw(await readPaths(inputs.paths)).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw invalid("There are no paths yet.");
  if (lines.length > MAX_PATHS) throw new ToolError("too_large", "That is more than 20,000 paths.", { fix: "Use a shorter list." });
  const ignored = ignorer(String(options.ignore));
  const root = node();
  for (const line of lines) {
    const parts = line
      .replace(/\\/g, "/")
      .split("/")
      .filter((p) => p && p !== ".");
    if (parts.length > 60) throw invalid("A path is more than 60 folders deep.");
    const trailing = /[\\/]$/.test(line);
    let at = root;
    for (const [i, part] of parts.entries()) {
      const folder = i < parts.length - 1 || trailing;
      if (ignored(parts.slice(0, i + 1), folder || (at.children.get(part)?.folder ?? false))) break;
      let next = at.children.get(part);
      if (!next) at.children.set(part, (next = node()));
      next.folder ||= folder;
      at = next;
    }
  }

  const depth = Number(options.depth) || Infinity;
  const markdown = options.style === "markdown";
  const ascii = options.style === "ascii";
  const out: string[] = [];
  let folders = 0;
  let files = 0;
  const walk = (at: Folder, prefix: string, level: number) => {
    const list = [...at.children]
      .filter(([, child]) => child.folder || !options.foldersOnly)
      .sort(([a, x], [b, y]) => Number(y.folder) - Number(x.folder) || a.localeCompare(b, "en", { numeric: true }));
    list.forEach(([name, child], i) => {
      const last = i === list.length - 1;
      if (child.folder) folders++;
      else files++;
      const label = child.folder ? `${name}/` : name;
      if (markdown) out.push(`${"  ".repeat(level)}- ${label.replace(/[\\`*_[\]<>#]/g, "\\$&")}`);
      else out.push(`${prefix}${ascii ? (last ? "`-- " : "|-- ") : last ? "└── " : "├── "}${label}`);
      if (level + 1 < depth) walk(child, `${prefix}${last ? "    " : ascii ? "|   " : "│   "}`, level + 1);
    });
  };
  walk(root, "", 0);
  if (!out.length) throw invalid("Everything was ignored.");
  return textOutput(markdown ? out.join("\n") : [".", ...out].join("\n"), [count(folders, "folder"), count(files, "file")]);
};
