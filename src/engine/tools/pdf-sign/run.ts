import { PDFDict, PDFName, PDFSignature, StandardFonts, type PDFDocument, type PDFImage } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { sniffFile } from "../../core/files";
import { checkLetters, drawUpright, hexColor, MM, pdfName, pdfResult, place, openForEditing } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";

/** Says whether the file already carries a digital signature, which any change breaks. */
function hasDigitalSignature(pdf: PDFDocument) {
  if (!(pdf.catalog.lookup(PDFName.of("AcroForm")) instanceof PDFDict)) return false;
  try {
    return pdf
      .getForm()
      .getFields()
      .some((field) => field instanceof PDFSignature && field.acroField.dict.has(PDFName.of("V")));
  } catch {
    return false;
  }
}

export const run: RunTool = async (inputs, options) => {
  const files = inputs.files as FileItem[];
  const types = await Promise.all(files.map((file) => sniffFile(file.blob)));
  const pictures = files.filter((_, i) => types[i] === "image/png" || types[i] === "image/jpeg");
  const documents = files.filter((file) => !pictures.includes(file));
  if (documents.length !== 1) throw new ToolError("invalid_input", "Signing takes one PDF at a time.", { fix: "Keep one PDF in the list." });
  if (pictures.length > 1) throw new ToolError("invalid_input", "There is more than one picture.", { fix: "Keep one picture of your signature." });
  const name = String(options.name).trim();
  if (!pictures.length && !name)
    throw new ToolError("invalid_input", "There is no signature yet.", { fix: "Type your name, or add a PNG or JPEG of your signature." });

  const [file] = documents;
  const pdf = await openForEditing(file, { password: file.fields?.password, fix: "Type its password in the list, then run again." });
  const signed = hasDigitalSignature(pdf);
  const script = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const small = await pdf.embedFont(StandardFonts.Helvetica);
  const note = String(options.note).trim();
  let image: PDFImage | undefined;
  if (pictures.length) {
    const bytes = await pictures[0].blob.arrayBuffer();
    try {
      image = types[files.indexOf(pictures[0])] === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    } catch (error) {
      throw new ToolError("invalid_input", `${pictures[0].name} cannot be read.`, { fix: "Save it again as PNG or JPEG.", details: String(error) });
    }
  } else checkLetters(script, name);
  checkLetters(small, note);

  const pages = pdf.getPages();
  const chosen = String(options.pages).trim() ? [...new Set(parsePages(String(options.pages), pages.length, file.name))] : [pages.length - 1];
  const color = hexColor(String(options.color));
  for (const index of chosen) {
    const page = pages[index];
    drawUpright(page, (width, height) => {
      const boxWidth = Number(options.width) * MM;
      const size = image ? 0 : Math.min(48, boxWidth / script.widthOfTextAtSize(name, 1));
      const signHeight = image ? (boxWidth * image.height) / image.width : size;
      const noteHeight = note ? 14 : 0;
      const [x, y] = place(String(options.position), width, height, boxWidth, signHeight + noteHeight, Number(options.margin) * MM);
      if (image) page.drawImage(image, { x, y: y + noteHeight, width: boxWidth, height: signHeight });
      else page.drawText(name, { x, y: y + noteHeight + size * 0.25, size, font: script, color });
      if (note) {
        page.drawLine({ start: { x, y: y + 12 }, end: { x: x + boxWidth, y: y + 12 }, thickness: 0.6, color });
        page.drawText(note, { x, y: y + 2, size: Math.min(9, boxWidth / small.widthOfTextAtSize(note, 1)), font: small, color });
      }
    });
  }
  const facts = ["Visual signature only, not a digital signature", `${count(chosen.length, "page")} signed`];
  if (signed) facts.push("Warning: this change breaks the digital signature already in the file");
  return pdfResult(pdf, pdfName(file.name, "signed"), facts);
};
