import { PDFDocument, PDFHexString, PDFName, PDFString } from "@cantoo/pdf-lib";
import type { EngineFile, Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";

const parts = (output: Output): EngineFile[] => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return output.parts ?? [output.file];
};
/** Checks the page counts and part of each name. */
const gives =
  (...wanted: [pages: number, name: string][]) =>
  async (output: Output) => {
    const found = await Promise.all(
      parts(output).map(async ({ name, blob }) => [(await PDFDocument.load(await blob.arrayBuffer())).getPageCount(), name] as const),
    );
    const right = found.length === wanted.length && wanted.every(([pages, name], i) => found[i][0] === pages && found[i][1].includes(name));
    if (!right) throw new Error(`Unexpected parts: ${JSON.stringify(found)}`);
    if (wanted.length > 1 && (output.kind !== "file" || output.file.type !== "application/zip")) throw new Error("Expected a ZIP");
  };

/** One bookmark points straight at a page, one through an action, and one by name. */
async function withBookmarks(file: EngineFile): Promise<EngineFile> {
  const pdf = await PDFDocument.load(await file.blob.arrayBuffer());
  const { context, catalog } = pdf;
  const place = (page: number) => context.obj([pdf.getPages()[page].ref, PDFName.of("Fit")]);
  const outline = context.nextRef();
  const [a, b, c] = [context.nextRef(), context.nextRef(), context.nextRef()];
  context.assign(a, context.obj({ Title: PDFHexString.fromText("Wood"), Parent: outline, Dest: place(1), Next: b }));
  context.assign(b, context.obj({ Title: PDFString.of("Glue / clamps"), Parent: outline, A: { S: "GoTo", D: place(3) }, Prev: a, Next: c }));
  context.assign(c, context.obj({ Title: PDFString.of("End"), Parent: outline, Dest: PDFString.of("last"), Prev: b }));
  context.assign(outline, context.obj({ Type: "Outlines", First: a, Last: c, Count: 3 }));
  catalog.set(PDFName.of("Outlines"), outline);
  catalog.set(PDFName.of("Names"), context.obj({ Dests: { Names: [PDFString.of("last"), { D: place(4) }] } }));
  return { name: file.name, blob: new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>]) };
}

const samples = async (): Promise<Sample[]> => {
  const five = await makePdf("guide.pdf", ["1", "2", "3", "4", "5"]);
  const files = { files: [five] };
  const locked = await makePdf("locked.pdf", ["1", "2"], "clamp");
  const marked = await withBookmarks(five);
  return [
    {
      name: "makes one file for each page",
      inputs: files,
      expect: gives([1, "guide 1, page 1.pdf"], [1, "page 2"], [1, "page 3"], [1, "page 4"], [1, "page 5"]),
    },
    { name: "splits every two pages", inputs: files, options: { every: 2 }, expect: gives([2, "pages 1-2"], [2, "pages 3-4"], [1, "page 5"]) },
    {
      name: "splits by ranges",
      inputs: files,
      options: { by: "ranges", ranges: "2-3, 5, 4-" },
      expect: gives([2, "pages 2-3"], [1, "page 5"], [2, "pages 4-5"]),
    },
    {
      name: "splits by bookmarks",
      inputs: { files: [marked] },
      options: { by: "bookmarks" },
      expect: gives([1, "Start"], [2, "Wood"], [1, "Glue - clamps"], [1, "End"]),
    },
    { name: "keeps a small file whole", inputs: files, options: { by: "size" }, expect: gives([5, "pages 1-5"]) },
    { name: "opens a locked file", inputs: { files: [locked] }, options: { password: "clamp" }, expect: gives([1, "page 1"], [1, "page 2"]) },
    { name: "asks for a password", inputs: { files: [locked] }, error: "password_required" },
    { name: "needs ranges", inputs: files, options: { by: "ranges" }, error: "invalid_input" },
    { name: "rejects pages that do not exist", inputs: files, options: { by: "ranges", ranges: "4-9" }, error: "invalid_input" },
    { name: "says when there are no bookmarks", inputs: files, options: { by: "bookmarks" }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [{ name: "a.txt", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
  ];
};
export default samples;
