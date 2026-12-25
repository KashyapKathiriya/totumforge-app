import {
  concatTransformationMatrix,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFRef,
  PDFStream,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFFont,
  type PDFObject,
  type PDFPage,
} from "@cantoo/pdf-lib";
import { ToolError, type EngineFile, type FileOutput } from "./contract";
import { baseName, formatBytes, safeName } from "./files";
import { openPdf } from "./pdf";

/** PDF sizes are in points, and an inch has 72 of them. */
export const MM = 72 / 25.4;
/** Width and height of upright paper, in points. */
export const PAPER: Record<string, [number, number]> = {
  a3: [841.89, 1190.55],
  a4: [595.28, 841.89],
  a5: [419.53, 595.28],
  letter: [612, 792],
  legal: [612, 1008],
};
export const PAPER_CHOICES = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
  { value: "legal", label: "Legal" },
  { value: "a3", label: "A3" },
  { value: "a5", label: "A5" },
];
export const PLACE_CHOICES = [
  { value: "top-left", label: "Top left" },
  { value: "top-center", label: "Top middle" },
  { value: "top-right", label: "Top right" },
  { value: "middle-left", label: "Middle left" },
  { value: "center", label: "Middle" },
  { value: "middle-right", label: "Middle right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom middle" },
  { value: "bottom-right", label: "Bottom right" },
];

/** Where the lower left corner of a box goes. */
export function place(where: string, width: number, height: number, boxWidth: number, boxHeight: number, margin: number): [number, number] {
  const x = where.endsWith("left") ? margin : where.endsWith("right") ? width - margin - boxWidth : (width - boxWidth) / 2;
  const y = where.startsWith("bottom") ? margin : where.startsWith("top") ? height - margin - boxHeight : (height - boxHeight) / 2;
  return [x, y];
}

export type Matrix = [number, number, number, number, number, number];

/** A page as a reader shows it, with its crop and turn applied. The matrix leads from that view to the page's own points. */
export function pageView(page: PDFPage): { width: number; height: number; matrix: Matrix } {
  const { x, y, width: w, height: h } = page.getCropBox();
  const turn = ((page.getRotation().angle % 360) + 360) % 360;
  if (turn === 90) return { width: h, height: w, matrix: [0, 1, -1, 0, x + w, y] };
  if (turn === 180) return { width: w, height: h, matrix: [-1, 0, 0, -1, x + w, y + h] };
  if (turn === 270) return { width: h, height: w, matrix: [0, -1, 1, 0, x, y + h] };
  return { width: w, height: h, matrix: [1, 0, 0, 1, x, y] };
}

/** Draws on a page in the directions the reader sees, whatever its turn. */
export function drawUpright(page: PDFPage, draw: (width: number, height: number) => void) {
  const { width, height, matrix } = pageView(page);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix));
  draw(width, height);
  page.pushOperators(popGraphicsState());
}

export const hexColor = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

/** The built-in PDF fonts only hold Western European letters. */
export function checkLetters(font: PDFFont, text: string) {
  // Unknown letters would silently become question marks.
  const known = new Set(font.getCharacterSet());
  for (const letter of new Set(text.replace(/[\r\n\t]/g, ""))) {
    if (!known.has(letter.codePointAt(0)!)) {
      throw new ToolError("invalid_input", `The built-in PDF fonts cannot write “${letter}”.`, {
        fix: "Use Latin letters, numbers and common punctuation.",
      });
    }
  }
}

export const pdfBlob = async (pdf: PDFDocument) => new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });

export const pdfName = (source: string, suffix: string) => `${safeName(baseName(source))}${suffix ? ` ${suffix}` : ""}.pdf`;

export async function pdfResult(pdf: PDFDocument, name: string, facts: string[]): Promise<FileOutput> {
  const blob = await pdfBlob(pdf);
  return { kind: "file", file: { name, blob, type: "application/pdf" }, facts: [...facts, formatBytes(blob.size)] };
}

export const pdfPart = async (pdf: PDFDocument, name: string): Promise<EngineFile> => ({
  name,
  blob: await pdfBlob(pdf),
  type: "application/pdf",
});

/** Adds pages of one document to another, in any order and as often as asked. */
export async function copyInOrder(target: PDFDocument, source: PDFDocument, indices: number[]): Promise<PDFPage[]> {
  // One copy call gives a repeated page only once, so each repeat needs its own call.
  const seen = new Map<number, number>();
  const rounds: { index: number; at: number }[][] = [];
  indices.forEach((index, at) => {
    const round = seen.get(index) ?? 0;
    seen.set(index, round + 1);
    (rounds[round] ??= []).push({ index, at });
  });
  const pages: PDFPage[] = new Array(indices.length);
  for (const round of rounds) {
    const copies = await target.copyPages(
      source,
      round.map((entry) => entry.index),
    );
    copies.forEach((page, i) => (pages[round[i].at] = page));
  }
  return pages;
}

/** Leaves out objects that nothing in the document points to any more, so removed content does not stay in the file. */
export async function dropUnused(pdf: PDFDocument) {
  await pdf.flush();
  const { context } = pdf;
  const used = new Set<PDFRef>();
  const waiting: (PDFObject | undefined)[] = [context.trailerInfo.Root, context.trailerInfo.Info, context.trailerInfo.Encrypt];
  while (waiting.length) {
    const object = waiting.pop();
    if (object instanceof PDFRef) {
      if (used.has(object)) continue;
      used.add(object);
      waiting.push(context.lookup(object));
    } else if (object instanceof PDFDict) {
      for (const value of object.values()) waiting.push(value);
    } else if (object instanceof PDFArray) {
      for (const value of object.asArray()) waiting.push(value);
    } else if (object instanceof PDFStream) {
      for (const value of object.dict.values()) waiting.push(value);
    }
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!used.has(ref)) context.delete(ref);
}

/**
 * Opens a PDF that will be saved again. A locked file leaves old index records behind that still name the lock,
 * so those are dropped.
 */
export async function openForEditing(...[source, options]: Parameters<typeof openPdf>) {
  const pdf = await openPdf(source, options);
  if (pdf.context.isDecrypted) await dropUnused(pdf);
  return pdf;
}
