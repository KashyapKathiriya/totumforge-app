import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { openDjvu } from "@/engine/core/djvu";
import { routeBetween } from "@/engine/convert/graph";
import { convert } from "@/engine/convert/run";

const fixture = (name: string, as = name) => ({ name: as, blob: new Blob([readFileSync(`tests/fixtures/${name}`)]) });
const context = () => ({ signal: new AbortController().signal, progress: () => {} });

describe("DjVu", () => {
  test("counts pages, sizes them and draws them", async () => {
    const book = await openDjvu(fixture("three-pages.djvu"));
    expect(book.pages).toBe(3);
    expect(book.info(0)).toMatchObject({ width: 620, height: 877, dpi: 75 });
    expect(book.info(0, 150)).toMatchObject({ width: 1240, height: 1754 });
    const { pixels, width, height } = book.render(1, 0);
    expect(pixels.length).toBe(width * height * 4);
    // Black letters on white paper.
    const dark = pixels.filter((_, at) => at % 4 === 0 && pixels[at]! < 100).length;
    expect(dark).toBeGreaterThan(500);
    expect(dark).toBeLessThan(width * height * 0.2);
    expect(book.text(0)).toBeUndefined();
    book.close();
  });

  test("reads the text layer of a book that has one", async () => {
    const book = await openDjvu(fixture("three-pages-text.djvu"));
    expect(book.text(0)).toContain("A scanned line of text");
    expect(book.text(1)).toContain("Second page text");
    expect(book.text(2)).toBeUndefined();
    book.close();
  });

  test("refuses a file that is not DjVu", async () => {
    await expect(openDjvu({ name: "a.djvu", blob: new Blob(["not a book at all, but long enough"]) })).rejects.toThrow("not a DjVu file");
  });

  test("goes to PDF, pictures and comics, and to text only where it can", () => {
    for (const to of ["pdf", "png", "jpg", "webp", "cbz"]) expect(routeBetween("djvu", to)?.read).toBe("image");
    for (const to of ["text", "markdown", "html"]) expect(routeBetween("djvu", to)?.read).toBe("document");
    expect(routeBetween("png", "djvu")).toBeNull();
    expect(routeBetween("djvu", "excel")).toBeNull();
  });

  test("turns the words of a book into text, and says when a scan has none", async () => {
    const out = await convert(fixture("three-pages-text.djvu"), "text", {}, context(), "djvu");
    const text = await out.file.blob.text();
    expect(text).toContain("A scanned line of text");
    expect(text).toContain("Second page text");
    await expect(convert(fixture("three-pages.djvu"), "text", {}, context(), "djvu")).rejects.toThrow("no text layer");
  });
});
