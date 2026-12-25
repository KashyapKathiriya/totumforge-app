import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { openForEditing, pdfName, pdfResult, dropUnused } from "../../core/pdf-tools";
import { linesOf } from "../../core/pdf-lines";
import { readPdf } from "../../core/pdfjs";
import { count, textOutput } from "../../core/text";
import { findHeadings } from "./headings";
import { MOST, readOutline, writeOutline, type Bookmark } from "./outline";

const FIX = "Type its password in the box.";

export function readList(json: string, pages: number): Bookmark[] {
  const fail = (message: string) => new ToolError("invalid_input", message, { fix: "Give every bookmark a title and a page in the file." });
  let list: unknown;
  try {
    list = JSON.parse(json.trim() || "[]");
  } catch {
    throw fail("The list of bookmarks cannot be read.");
  }
  if (!Array.isArray(list)) throw fail("The list of bookmarks cannot be read.");
  if (list.length > MOST)
    throw new ToolError("too_large", `There are more than ${MOST.toLocaleString("en")} bookmarks.`, { fix: "Keep fewer of them." });
  return (list as Bookmark[]).map((mark, i) => {
    const title = typeof mark?.title === "string" ? mark.title.trim() : "";
    if (!title) throw fail(`Bookmark ${i + 1} has no title.`);
    if (!Number.isInteger(mark.page) || mark.page < 1 || mark.page > pages) throw fail(`“${title}” points at a page that does not exist.`);
    return { title, page: mark.page, depth: Number.isInteger(mark.depth) ? Math.min(20, Math.max(0, mark.depth)) : 0 };
  });
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a PDF." });
  const password = String(options.password);
  const pdf = await openForEditing(file, { password, fix: FIX });
  const pages = pdf.getPageCount();
  if (options.action === "read") return textOutput(JSON.stringify({ pages, ...readOutline(pdf) }), [], "json");
  if (options.action === "headings") {
    if (pages > 1000) throw new ToolError("too_large", "This file has more than 1,000 pages.", { fix: "Split it first." });
    const { task, pdf: source } = await readPdf(file, password, FIX);
    try {
      const lines = [];
      for (let number = 1; number <= pages; number++) {
        signal.throwIfAborted();
        lines.push(linesOf((await (await source.getPage(number)).getTextContent()).items));
      }
      const list = findHeadings(lines).slice(0, MOST);
      if (!list.length)
        throw new ToolError("invalid_input", "No headings were found.", {
          fix: "Headings need letters larger than the body text. Add them by hand.",
        });
      return textOutput(JSON.stringify({ pages, list, lost: 0 }), [count(list.length, "heading")], "json");
    } finally {
      await task.destroy();
    }
  }
  const list = readList(String(options.bookmarks), pages);
  writeOutline(pdf, list);
  await dropUnused(pdf);
  return pdfResult(pdf, pdfName(file.name, "bookmarked"), [list.length ? count(list.length, "bookmark") : "Bookmarks removed"]);
};
