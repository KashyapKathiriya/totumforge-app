import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile } from "./contract";
import { sniffFile } from "./files";

interface OpenPdf {
  password?: string;
  /** Place of the file in the list, for the error. */
  file?: number;
  /** Where to type a missing password. */
  fix: string;
}

export const lockedPdf = ({ name }: EngineFile, { password, file, fix }: OpenPdf, details?: string) =>
  new ToolError("password_required", password ? `That password does not open ${name}.` : `${name} is locked with a password.`, {
    fix,
    file,
    details,
  });
export const damagedPdf = ({ name }: EngineFile, file?: number, details?: string) =>
  new ToolError("invalid_input", `${name} is damaged and cannot be read.`, {
    fix: "Open it in a PDF reader, save a new copy and add that one.",
    file,
    details,
  });
export async function checkPdf({ name, blob }: EngineFile, file?: number) {
  if ((await sniffFile(blob)) !== "application/pdf")
    throw new ToolError("unsupported_format", `${name} is not a PDF.`, { fix: "Remove it from the list.", file });
}

/** Opens a PDF for editing and gives a clear reason when that fails. */
export async function openPdf(source: EngineFile, options: OpenPdf): Promise<PDFDocument> {
  await checkPdf(source, options.file);
  try {
    const pdf = await PDFDocument.load(await source.blob.arrayBuffer(), { password: options.password || undefined, updateMetadata: false });
    // The parser accepts almost anything. Counting the pages shows whether there is a document inside.
    if (!pdf.getPageCount()) throw new Error("The file has no pages.");
    return pdf;
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    throw /encrypt|password/i.test(details) ? lockedPdf(source, options, details) : damagedPdf(source, options.file, details);
  }
}
