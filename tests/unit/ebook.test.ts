import { describe, expect, it } from "vitest";
import { read, write } from "@/engine/convert/io/document";
import { routeBetween } from "@/engine/convert/graph";
import type { Block } from "@/engine/core/html-blocks";
import { bookKind, readEbook } from "@/engine/core/read-ebook";
import { mobi } from "@/engine/convert/mobi-sample";
import { addMark, cleanShelf, markSpans, progressOf } from "@/engine/books";

const file = (name: string, body: BlobPart) => ({ name, blob: new Blob([body]) });
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
const settings = { paper: [595, 842] as [number, number], notes: new Set<string>(), signal: new AbortController().signal } as never;

const BLOCKS: Block[] = [
  { type: "heading", level: 1, spans: [{ text: "The bench" }] },
  { type: "paragraph", quote: 0, spans: [{ text: "Make it " }, { text: "heavy", i: true }, { text: " & flat <always>." }] },
  { type: "image", src: PIXEL, alt: "" },
  { type: "heading", level: 1, spans: [{ text: "The tools" }] },
  { type: "paragraph", quote: 0, spans: [{ text: "Keep them sharp." }] },
];

describe("e-books", () => {
  it("writes FB2 and reads it back, with chapters, emphasis and pictures", async () => {
    const made = file("a.fb2", (await write(BLOCKS, "fb2", "Workshop", settings)) as string);
    expect(await bookKind(made)).toBe("fb2");
    const book = await readEbook(made);
    expect(book.chapters.map((c) => c.title)).toEqual(["The bench", "The tools"]);
    expect(book.details[0]).toEqual(["Title", "Workshop"]);
    const text = JSON.stringify(book.chapters[0]!.blocks);
    expect(text).toContain('"i":true');
    expect(text).toContain("flat <always>.");
    expect(text).toContain("data:image/png;base64,");
  });
  it("makes a comic from the pictures and reads its pages in order", async () => {
    const made = file("a.cbz", (await write(BLOCKS, "cbz", "c", settings)) as Uint8Array<ArrayBuffer>);
    expect(await bookKind(made)).toBe("comic");
    expect((await readEbook(made)).chapters.map((c) => c.title)).toEqual(["Page 1"]);
    await expect(write([BLOCKS[0]!], "cbz", "c", settings)).rejects.toThrow("no pictures");
  });
  it("reads a MOBI book and refuses a protected one", async () => {
    const made = file("a.mobi", mobi("<html><body><h1>Start</h1><p>Hello from <b>Kindle</b>.</p></body></html>"));
    expect(await bookKind(made)).toBe("mobi");
    const book = await readEbook(made);
    expect(JSON.stringify(book.chapters)).toContain("Kindle");
    expect(book.details[0]).toEqual(["Title", "Small Book"]);
    await expect(readEbook(file("b.mobi", mobi("<p>x</p>", 2)))).rejects.toThrow("copy protected");
  });
  it("offers only the conversions that make sense", () => {
    expect(routeBetween("mobi", "epub")).not.toBeNull();
    expect(routeBetween("epub", "mobi")).toBeNull();
    expect(routeBetween("cbr", "cbz")).not.toBeNull();
    expect(routeBetween("cbz", "word")).toBeNull();
    expect(routeBetween("pdf", "cbz")?.write).toBe("image");
  });
});

describe("the reader's shelf", () => {
  const mark = (start: number, end: number) => ({ chapter: 0, block: 0, start, end, text: "x", color: "yellow", note: "" });
  it("cuts spans at highlights and never stacks them", () => {
    expect(markSpans([{ text: "Hello " }, { text: "there" }], [mark(3, 8)]).map((s) => [s.text, !!s.mark])).toEqual([["Hel", false], ["lo ", true], ["th", true], ["ere", false]]);
    expect(addMark([mark(0, 4), mark(8, 9)], mark(2, 6)).map((m) => m.start)).toEqual([2, 8]);
  });
  it("counts progress by length and cleans what was saved", () => {
    expect(progressOf([100, 300], 1, 0.5)).toBe(0.625);
    const shelf = cleanShelf({ look: { size: 90 }, books: { a: { cover: "http://x", highlights: [mark(5, 5)] } } });
    expect(shelf.look.size).toBe(28);
    expect(shelf.books.a).toMatchObject({ cover: "", highlights: [] });
  });
});

describe("long PDFs", () => {
  it("converts a 700-page PDF to EPUB with progress, where the limit used to be 500", async () => {
    const { PDFDocument, StandardFonts } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.TimesRoman);
    for (let n = 1; n <= 700; n++) {
      const page = doc.addPage([595, 842]);
      if (n % 100 === 1) page.drawText(`Chapter ${Math.ceil(n / 100)}`, { x: 56, y: 780, size: 24, font });
      for (let line = 0; line < 30; line++) page.drawText(`Page ${n} line ${line}: the quick brown fox jumps over the lazy dog.`, { x: 56, y: 740 - line * 20, size: 11, font });
    }
    const bytes = await doc.save();
    const seen: number[] = [];
    const blocks = await read({ name: "long.pdf", blob: new Blob([bytes as BlobPart]) }, "pdf", {
      ...(settings as object),
      password: "",
      progress: (fraction: number) => seen.push(fraction),
    } as never);
    expect(blocks.length).toBeGreaterThan(100);
    expect(seen.length).toBeGreaterThan(600);
    expect(seen.at(-1)!).toBeGreaterThan(0.99);
    const epub = (await write(blocks, "epub", "Long", settings)) as Blob;
    expect(epub.size ?? (epub as unknown as Uint8Array).length).toBeGreaterThan(1000);
  }, 180_000);
});
