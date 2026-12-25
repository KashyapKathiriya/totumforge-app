import { degrees, StandardFonts, type PDFImage } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { sniffFile } from "../../core/files";
import { checkLetters, drawUpright, hexColor, MM, pdfName, pdfPart, pdfResult, place, openForEditing } from "../../core/pdf-tools";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  const types = await Promise.all(files.map((file) => sniffFile(file.blob)));
  const images = files.filter((_, i) => types[i] === "image/png" || types[i] === "image/jpeg");
  const documents = files.filter((file) => !images.includes(file));
  if (!documents.length) throw new ToolError("invalid_input", "There is no PDF yet.", { fix: "Add a PDF file." });
  if (images.length > 1) throw new ToolError("invalid_input", "There is more than one picture.", { fix: "Keep one picture as the watermark." });
  const text = String(options.text).trim();
  if (!images.length && !text) throw new ToolError("invalid_input", "There is nothing to stamp.", { fix: "Type some text, or add a PNG or JPEG." });

  const where = String(options.position);
  const opacity = Number(options.opacity) / 100;
  const share = Number(options.size) / 100;
  const margin = 12 * MM;
  const parts: EngineFile[] = [];
  let stamped = 0;
  for (const [n, file] of documents.entries()) {
    signal.throwIfAborted();
    progress(n / documents.length, file.name);
    const pdf = await openForEditing(file, {
      password: file.fields?.password,
      file: files.indexOf(file),
      fix: "Type its password in the list, then run again.",
    });
    const font = await pdf.embedFont(StandardFonts.HelveticaBold);
    let image: PDFImage | undefined;
    if (images.length) {
      const [picture] = images;
      const bytes = await picture.blob.arrayBuffer();
      try {
        image = types[files.indexOf(picture)] === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
      } catch (error) {
        throw new ToolError("invalid_input", `${picture.name} cannot be read.`, { fix: "Save it again as PNG or JPEG.", details: String(error) });
      }
    } else checkLetters(font, text);

    const pages = pdf.getPages();
    for (const index of new Set(parsePages(String(options.pages), pages.length, file.name))) {
      stamped++;
      drawUpright(pages[index], (width, height) => {
        const angle = where === "diagonal" ? (Math.atan2(height, width) * 180) / Math.PI : where === "tiled" ? 30 : 0;
        const long = where === "diagonal" ? Math.hypot(width, height) : width;
        const size = image ? 0 : (long * share) / font.widthOfTextAtSize(text, 1);
        const boxWidth = image ? width * share : font.widthOfTextAtSize(text, size);
        const boxHeight = image ? (boxWidth * image.height) / image.width : size * 0.72;
        const turn = (angle * Math.PI) / 180;
        /** Draws with its middle at the given point. */
        const stamp = (cx: number, cy: number) => {
          const x = cx - (boxWidth / 2) * Math.cos(turn) + (boxHeight / 2) * Math.sin(turn);
          const y = cy - (boxWidth / 2) * Math.sin(turn) - (boxHeight / 2) * Math.cos(turn);
          const look = { x, y, opacity, rotate: degrees(angle) };
          if (image) pages[index].drawImage(image, { ...look, width: boxWidth, height: boxHeight });
          else pages[index].drawText(text, { ...look, size, font, color: hexColor(String(options.color)) });
        };
        if (where === "tiled") {
          const stepX = boxWidth * 1.4 + 20;
          const stepY = Math.max(boxHeight * 3, height / 8);
          for (let row = 0; row * stepY < height + stepY; row++)
            for (let column = -1; column * stepX < width + stepX; column++) stamp(column * stepX + (row % 2) * (stepX / 2), row * stepY);
        } else if (where === "diagonal") stamp(width / 2, height / 2);
        else {
          const [x, y] = place(where, width, height, boxWidth, boxHeight, margin);
          stamp(x + boxWidth / 2, y + boxHeight / 2);
        }
      });
    }
    const name = pdfName(file.name, "watermarked");
    if (documents.length === 1) return pdfResult(pdf, name, [count(stamped, "page") + " stamped"]);
    parts.push(await pdfPart(pdf, name));
  }
  return packFiles(parts, "watermarked", [count(parts.length, "file"), count(stamped, "page") + " stamped"]);
};
