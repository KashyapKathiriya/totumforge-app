/** Files from the device as workspace files. Each app's reader loads only when a file of its kind arrives. */
import { workspace } from "@/bridge/workspace";

export const IMPORTS = ".tex,.xlsx,.csv,.tsv,.pptx,.docx,.md,.markdown,.html,.htm,.txt";
const MOST_DECK = 20 * 1024 * 1024;

/** Makes the file and returns where it opens. Throws a message for the person. */
export async function importFile(file: File, folder: string): Promise<string> {
  const ending = file.name.split(".").pop()!.toLowerCase();
  if (["xlsx", "csv", "tsv"].includes(ending)) {
    const { readWorkbook } = await import("@/visual/views/sheet-import");
    const { name, content } = await readWorkbook(file);
    const made = await workspace.create("sheet", { name, content, folder });
    return `/edit/sheet#f=${made.id}`;
  }
  if (ending === "tex") {
    if (file.size > 1024 * 1024) throw new Error(`${file.name} is over 1 MB.`);
    const made = await workspace.create("latex", { name: file.name.replace(/\.tex$/i, ""), content: { source: await file.text() }, folder });
    return `/edit/latex#f=${made.id}`;
  }
  if (ending === "pptx") {
    if (file.size > MOST_DECK) throw new Error(`${file.name} is over 20 MB.`);
    const [{ readDeck }, { measured }] = await Promise.all([import("@/bridge/slides"), import("@/visual/views/slide-measure")]);
    const read = await readDeck({ name: file.name, type: file.type, blob: file });
    if (!read) throw new Error(`${file.name} holds no slides this can read.`);
    const deck = await measured(read);
    const made = await workspace.create("deck", { name: deck.name || file.name.replace(/\.[^.]+$/, ""), content: deck, folder });
    return `/edit/deck#f=${made.id}`;
  }
  if (["docx", "md", "markdown", "html", "htm", "txt"].includes(ending)) {
    const { importDocument } = await import("@/visual/views/doc-import");
    return `/edit/document#d=${await importDocument({ name: file.name, blob: file })}`;
  }
  throw new Error(`${file.name} is not a kind the workspace opens. Find a tool for it under Tools.`);
}
