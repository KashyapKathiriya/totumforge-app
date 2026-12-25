import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { readBookmarks } from "./bookmarks";

interface Part {
  pages: number[];
  /** Added to the file name. */
  label: string;
}
const MEGABYTE = 1024 ** 2;
const TYPE = "application/pdf";

const between = (start: number, end: number) => Array.from({ length: end - start }, (_, i) => start + i);
const pageLabel = (pages: number[]) => {
  const [first, last] = [pages[0] + 1, pages[pages.length - 1] + 1];
  return pages.length === 1 ? `page ${first}` : `pages ${first}-${last}`;
};
const numbered = (pages: number[]): Part => ({ pages, label: pageLabel(pages) });

async function save(source: PDFDocument, pages: number[]): Promise<Blob> {
  const pdf = await PDFDocument.create();
  for (const page of await pdf.copyPages(source, pages)) pdf.addPage(page);
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: TYPE });
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const source = await openPdf(file, { password: String(options.password), fix: "Type its password under More options." });
  const total = source.getPageCount();
  const base = safeName(baseName(file.name));
  const parts: EngineFile[] = [];
  let tooLarge = 0;
  const add = (label: string, blob: Blob) => {
    // The number in front keeps the order in any folder, and makes every name different.
    parts.push({
      name: `${base} ${String(parts.length + 1).padStart(String(total).length, "0")}, ${safeName(label).slice(0, 80)}.pdf`,
      blob,
      type: TYPE,
    });
  };

  if (options.by === "size") {
    const limit = Number(options.size) * MEGABYTE;
    for (let start = 0; start < total;) {
      signal.throwIfAborted();
      progress(start / total, "Measuring parts");
      // Pages share fonts and pictures, so only a saved part shows its real size.
      let [good, blob] = [1, await save(source, [start])];
      if (blob.size > limit) tooLarge++;
      let bad = total - start + 1;
      let tried = Math.min(total - start, Math.max(2, Math.floor(limit / blob.size)));
      while (good + 1 < bad) {
        signal.throwIfAborted();
        tried = Math.min(bad - 1, Math.max(good + 1, tried));
        const larger = await save(source, between(start, start + tried));
        if (larger.size <= limit) [good, blob] = [tried, larger];
        else bad = tried;
        tried = bad > total - start ? good * 2 : Math.floor((good + bad) / 2);
      }
      add(pageLabel(between(start, start + good)), blob);
      start += good;
    }
  } else {
    const plan = planParts(source, options.by as string, options, file.name);
    for (const [i, { pages, label }] of plan.entries()) {
      signal.throwIfAborted();
      progress(i / plan.length, `Saving part ${i + 1} of ${plan.length}`);
      add(label, await save(source, pages));
    }
  }

  signal.throwIfAborted();
  const facts = [count(total, "page"), count(parts.length, "file")];
  if (tooLarge) facts.push(`${count(tooLarge, "page")} alone ${tooLarge === 1 ? "is" : "are"} over ${options.size} MB`);
  else if (options.by === "size") facts.push(`Largest is ${formatBytes(Math.max(...parts.map((part) => part.blob.size)))}`);
  return packFiles(parts, `${base} split`, facts);
};

function planParts(source: PDFDocument, by: string, options: Record<string, unknown>, name: string): Part[] {
  const total = source.getPageCount();
  if (by === "every") {
    const size = Number(options.every);
    return Array.from({ length: Math.ceil(total / size) }, (_, i) => numbered(between(i * size, Math.min(total, (i + 1) * size))));
  }
  if (by === "ranges") {
    const ranges = String(options.ranges)
      .split(/[,;]/)
      .filter((range) => range.trim());
    if (!ranges.length)
      throw new ToolError("invalid_input", "There are no page ranges yet.", {
        fix: `Write ranges like 1-3, 4-6. This file has ${count(total, "page")}.`,
      });
    return ranges.map((range) => numbered(parsePages(range, total, name)));
  }
  const marks = readBookmarks(source);
  if (!marks.length) throw new ToolError("invalid_input", `${name} has no bookmarks.`, { fix: "Split it by pages instead." });
  const starts = marks[0].page > 0 ? [{ title: "Start", page: 0 }, ...marks] : marks;
  return starts.map(({ title, page }, i) => ({ pages: between(page, starts[i + 1]?.page ?? total), label: title || pageLabel([page]) }));
}
