import { diffWords } from "diff";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { blocksToText } from "../../core/html-blocks";
import { readDocument } from "../../core/read-document";
import { count } from "../../core/text";
import { xmlText } from "../../core/xml-text";

const LONGEST = 600_000;

export const run: RunTool = async (inputs) => {
  const files = inputs.files as FileItem[];
  if (files.length !== 2) throw new ToolError("invalid_input", "Comparing needs exactly two files.", { fix: "Add the old version, then the new one." });
  const [before, after] = await Promise.all(files.map(async (file) => blocksToText((await readDocument(file)).blocks)));
  if (before.length + after.length > LONGEST)
    throw new ToolError("too_large", "These documents are too long to compare here.", { fix: "Compare them a chapter at a time." });
  const changes = diffWords(before, after, { timeout: 15000 });
  if (!changes) throw new ToolError("too_large", "These documents differ too much to compare.", { fix: "Check that both are versions of one text." });
  const words = (kind: "added" | "removed") => changes.filter((c) => c[kind]).reduce((sum, c) => sum + c.value.split(/\s+/).filter(Boolean).length, 0);
  const body = changes
    .map(({ value, added, removed }) => (added ? `<ins>${xmlText(value)}</ins>` : removed ? `<del>${xmlText(value)}</del>` : xmlText(value)))
    .join("");
  const title = `${files[0].name} compared with ${files[1].name}`;
  const html = `<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>${xmlText(title)}</title>\n<style>body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1f2937;background:#fff}h1{font-size:1.1rem}main{white-space:pre-wrap;overflow-wrap:anywhere}ins{background:#dcfce7;color:#14532d;text-decoration:none}del{background:#fee2e2;color:#7f1d1d}</style>\n<h1>${xmlText(title)}</h1>\n<main>${body}</main>\n`;
  const added = words("added");
  const removed = words("removed");
  return {
    kind: "file",
    file: { name: `${safeName(baseName(files[1].name))} changes.html`, blob: new Blob([html], { type: "text/html" }), type: "text/html" },
    facts: added || removed ? [count(added, "word") + " added", count(removed, "word") + " removed"] : ["The words are the same"],
  };
};
