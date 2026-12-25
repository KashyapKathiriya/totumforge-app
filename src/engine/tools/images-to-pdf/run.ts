import {
  clip,
  concatTransformationMatrix,
  drawObject,
  endPath,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  type PDFImage,
} from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { safeName, sniffFile } from "../../core/files";
import { makeCanvas, openImage } from "../../core/image";
import { MM, PAPER, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { imageMatrix, orientation } from "./layout";

/** A screen pixel is 1/96 inch. */
const PIXEL = 72 / 96;
const MOST_BYTES = 300 * 1024 ** 2;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (!files.length) throw new ToolError("invalid_input", "There are no pictures yet.", { fix: "Add one or more pictures." });
  if (files.reduce((sum, file) => sum + file.blob.size, 0) > MOST_BYTES)
    throw new ToolError("too_large", "The pictures are over 300 MB together.", { fix: "Make several smaller PDFs." });

  const pdf = await PDFDocument.create();
  const margin = Number(options.margin) * MM;
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, `Adding ${file.name}`);
    const type = await sniffFile(file.blob);
    if (!type.startsWith("image/"))
      throw new ToolError("unsupported_format", `${file.name} is not a picture.`, { fix: "Remove it from the list.", file: i });
    const bytes = new Uint8Array(await file.blob.arrayBuffer());
    let image: PDFImage;
    let turn = 1;
    try {
      if (type === "image/jpeg") {
        // The JPEG goes in as it is, so nothing is lost.
        turn = orientation(bytes);
        image = await pdf.embedJpg(bytes);
      } else if (type === "image/png") image = await pdf.embedPng(bytes);
      else {
        const picture = await openImage(file);
        const [canvas, context] = makeCanvas(picture.width, picture.height, file.name);
        context.drawImage(picture, 0, 0);
        picture.close();
        image = await pdf.embedPng(new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer()));
      }
      await image.embed();
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError("invalid_input", `${file.name} cannot be read.`, {
        fix: "Save it again as PNG or JPEG.",
        file: i,
        details: error instanceof Error ? error.message : String(error),
      });
    }

    const sideways = turn >= 5;
    const [width, height] = sideways ? [image.height, image.width] : [image.width, image.height];
    let pageWidth = width * PIXEL + margin * 2;
    let pageHeight = height * PIXEL + margin * 2;
    if (options.size !== "image") {
      const [short, long] = PAPER[String(options.size)];
      const landscape = options.orientation === "auto" ? width > height : options.orientation === "landscape";
      [pageWidth, pageHeight] = landscape ? [long, short] : [short, long];
    }
    const room = [pageWidth - margin * 2, pageHeight - margin * 2];
    if (room[0] <= 0 || room[1] <= 0) throw new ToolError("invalid_input", "The margins fill the whole page.", { fix: "Make them smaller." });
    let scale = PIXEL;
    if (options.size !== "image") {
      const fitted = [room[0] / width, room[1] / height];
      if (options.fit === "cover") scale = Math.max(...fitted);
      else if (options.fit === "contain") scale = Math.min(...fitted);
      else scale = Math.min(PIXEL, ...fitted);
    }
    const [w, h] = [width * scale, height * scale];
    const page = pdf.addPage([pageWidth, pageHeight]);
    const key = page.node.newXObject("Image", image.ref);
    page.pushOperators(
      pushGraphicsState(),
      rectangle(margin, margin, room[0], room[1]),
      clip(),
      endPath(),
      concatTransformationMatrix(...imageMatrix(turn, (pageWidth - w) / 2, (pageHeight - h) / 2, w, h)),
      drawObject(key),
      popGraphicsState(),
    );
  }
  signal.throwIfAborted();
  const name = safeName(String(options.name).replace(/\.pdf$/i, "") || "pictures");
  return pdfResult(pdf, `${name}.pdf`, [count(files.length, "page")]);
};
