import { StandardFonts } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { checkLetters, drawUpright, hexColor, MM, pdfName, pdfPart, pdfResult, place, openForEditing } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (!files.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Add one or more PDF files." });
  const size = Number(options.size);
  const digits = Number(options.digits);
  const label = (n: number) => `${options.prefix}${String(n).padStart(digits, "0")}${options.suffix}`;
  const first = Number(options.start);
  let next = first;
  const parts: EngineFile[] = [];
  const names = new Set<string>();
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, `Numbering ${file.name}`);
    const pdf = await openForEditing(file, { password: file.fields?.password, file: i, fix: "Type its password in the list, then run again." });
    const font = await pdf.embedFont(StandardFonts.CourierBold);
    checkLetters(font, label(next));
    for (const page of pdf.getPages()) {
      const text = label(next++);
      drawUpright(page, (width, height) => {
        const textWidth = font.widthOfTextAtSize(text, size);
        const [x, y] = place(String(options.position), width, height, textWidth, size * 0.66, Number(options.margin) * MM);
        // A white strip keeps the number readable on dark pages.
        page.drawRectangle({ x: x - 2, y: y - 2.5, width: textWidth + 4, height: size * 0.66 + 5, color: hexColor("#ffffff") });
        page.drawText(text, { x, y, size, font, color: hexColor("#000000") });
      });
    }
    let name = pdfName(file.name, "bates");
    for (let n = 2; names.has(name.toLowerCase()); n++) name = pdfName(file.name, `bates ${n}`);
    names.add(name.toLowerCase());
    if (files.length === 1) return pdfResult(pdf, name, [`${label(first)} to ${label(next - 1)}`, count(next - first, "page")]);
    parts.push(await pdfPart(pdf, name));
  }
  return packFiles(parts, "bates numbered", [`${label(first)} to ${label(next - 1)}`, count(parts.length, "file"), count(next - first, "page")]);
};
