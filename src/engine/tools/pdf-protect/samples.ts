import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { pdfjs, readPdf } from "../../core/pdfjs";

/** Checks the lock with PDF.js, which is not the library that made it. */
const locked =
  (password: string, blocked: ("COPY" | "PRINT")[] = []) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const raw = await output.file.blob.text();
    if (!/\/V 5\b/.test(raw) || !/\/R 6\b/.test(raw) || !raw.includes("/AESV3")) throw new Error("Not AES-256");
    if (raw.includes("Price list")) throw new Error("Text left readable");
    if (password) {
      const opened = await PDFDocument.load(await output.file.blob.arrayBuffer()).then(
        () => true,
        () => false,
      );
      if (opened) throw new Error("Opens without a password");
      const wrong = await readPdf(output.file, "nope", "x").then(
        () => true,
        () => false,
      );
      if (wrong) throw new Error("Opens with a wrong password");
    }
    const { task, pdf } = await readPdf(output.file, password, "x");
    const content = await (await pdf.getPage(1)).getTextContent();
    const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
    const flags = await pdf.getPermissions();
    await task.destroy();
    if (!text.includes("Price list")) throw new Error(`Cannot read the text back: ${text}`);
    for (const flag of blocked) if (flags?.has(pdfjs.PermissionFlag[flag])) throw new Error(`${flag} is still allowed`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: [await makePdf("a.pdf", ["Price list"])] };
  return [
    { name: "locks with a password", inputs: files, options: { password: "clamp" }, expect: locked("clamp") },
    { name: "handles accented passwords", inputs: files, options: { password: "Schlüssel 7" }, expect: locked("Schlüssel 7") },
    {
      name: "limits copying and printing",
      inputs: files,
      options: { password: "clamp", copying: false, printing: false },
      expect: locked("clamp", ["COPY", "PRINT"]),
    },
    { name: "limits without an open password", inputs: files, options: { copying: false }, expect: locked("", ["COPY"]) },
    {
      name: "changes an old password",
      inputs: { files: [await makePdf("l.pdf", ["Price list"], "old")] },
      options: { password: "new", current: "old" },
      expect: locked("new"),
    },
    { name: "needs a password or a limit", inputs: files, error: "invalid_input" },
    { name: "refuses equal passwords with limits", inputs: files, options: { password: "a", owner: "a", copying: false }, error: "invalid_input" },
    {
      name: "asks for the current password",
      inputs: { files: [await makePdf("l.pdf", ["x"], "old")] },
      options: { password: "new" },
      error: "password_required",
    },
  ];
};
export default samples;
