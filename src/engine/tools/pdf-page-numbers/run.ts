import { StandardFonts } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName } from "../../core/files";
import { checkLetters, drawUpright, hexColor, MM, pdfName, pdfResult, place, openForEditing } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { formatNumber } from "./numbers";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const slots = ["header", "footer"].map((edge) => ({
    text: String(options[edge]),
    where: `${edge === "header" ? "top" : "bottom"}-${options[`${edge}Align`]}`,
  }));
  if (slots.every((slot) => !slot.text.trim()))
    throw new ToolError("invalid_input", "The header and footer are both empty.", { fix: "Type text. {page} stands for the page number." });
  const pdf = await openForEditing(file, { password: String(options.password), fix: "Type its password under More options." });
  const pages = pdf.getPages();
  const skipped = new Set(String(options.skip).trim() ? parsePages(String(options.skip), pages.length, file.name) : []);
  const numbered = pages.map((_, i) => i).filter((i) => !skipped.has(i));
  if (!numbered.length) throw new ToolError("invalid_input", "Every page is skipped.", { fix: "Skip fewer pages." });

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const size = Number(options.size);
  const style = String(options.style);
  const start = Number(options.start);
  const counting = Boolean(options.countSkipped);
  const total = start + (counting ? pages.length : numbered.length) - 1;
  for (const [nth, index] of numbered.entries()) {
    signal.throwIfAborted();
    const values: Record<string, string> = {
      page: formatNumber(start + (counting ? index : nth), style),
      total: formatNumber(total, style),
      file: baseName(file.name),
    };
    drawUpright(pages[index], (width, height) => {
      for (const slot of slots) {
        const text = slot.text.replace(/\{(page|total|file)\}/g, (_, key: string) => values[key]);
        if (!text.trim()) continue;
        checkLetters(font, text);
        const [x, y] = place(slot.where, width, height, font.widthOfTextAtSize(text, size), size * 0.72, Number(options.margin) * MM);
        pages[index].drawText(text, { x, y, size, font, color: hexColor(String(options.color)) });
      }
    });
  }
  return pdfResult(pdf, pdfName(file.name, "numbered"), [`${count(numbered.length, "page")} of ${pages.length} marked`]);
};
