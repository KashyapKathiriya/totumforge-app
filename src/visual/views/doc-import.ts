import { collab, docxToHtml } from "@/bridge/collab";
import { markdownToSafeHtml } from "./markdown-html";

/*
 * A new document's words wait here until its editor, which knows how to read HTML, first opens it.
 * They are kept in storage, so that several imported files are not lost by closing the page.
 */
const WAITING = "totumforge:import:";
const memory = new Map<string, string>();

export function takeImport(id: string): string | undefined {
  let html = memory.get(id);
  memory.delete(id);
  try {
    html ??= localStorage.getItem(WAITING + id) ?? undefined;
    localStorage.removeItem(WAITING + id);
  } catch {
    // Only memory is used.
  }
  return html;
}

async function htmlOf(file: { name: string; blob: Blob }) {
  const ending = file.name.split(".").pop()!.toLowerCase();
  if (ending === "docx") return docxToHtml(file);
  const text = await file.blob.text();
  if (ending === "md" || ending === "markdown") return markdownToSafeHtml(text);
  if (ending === "html" || ending === "htm") return text;
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${line.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</p>`)
    .join("");
}

/** Text from a file, as a new document. Returns the document's id. */
export async function importDocument(file: { name: string; blob: Blob }) {
  const html = await htmlOf(file);
  const made = await collab.create("document", file.name.replace(/\.[^.]+$/, ""));
  memory.set(made.id, html);
  try {
    localStorage.setItem(WAITING + made.id, html);
  } catch {
    // Too large to store: it is still in memory until the document is opened.
  }
  return made.id;
}
