/** Writes real PDF comments, each with its own drawing so that every reader shows it alike. */
import { PDFHexString, PDFName, StandardFonts, type PDFDocument, type PDFFont, type PDFObject, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError } from "../../core/contract";
import { checkLetters, hexColor, pageView, type Matrix } from "../../core/pdf-tools";

export const KINDS = ["highlight", "rect", "ellipse", "line", "arrow", "ink", "text", "note"] as const;
export interface Mark {
  /** From 1. */
  page: number;
  type: (typeof KINDS)[number];
  /** Places are fractions of the page as shown, from its top left. A line runs from (x, y) by (w, h). */
  x: number;
  y: number;
  w: number;
  h: number;
  points?: [number, number][];
  text?: string;
  color: string;
}

export function readMarks(json: string, pages: number): Mark[] {
  const fail = () => new ToolError("invalid_input", "The list of marks cannot be read.", { fix: "Draw the marks again." });
  let list: unknown;
  try {
    list = JSON.parse(json.trim() || "[]");
  } catch {
    throw fail();
  }
  if (!Array.isArray(list) || list.length > 2000) throw fail();
  if (!list.length) throw new ToolError("invalid_input", "There are no marks yet.", { fix: "Draw on a page first." });
  return (list as Mark[]).map((mark) => {
    const numbers = [mark?.x, mark?.y, mark?.w, mark?.h, ...(mark?.points ?? []).flat()];
    if (!KINDS.includes(mark?.type) || !numbers.every(Number.isFinite) || !/^#[\da-f]{6}$/i.test(mark.color)) throw fail();
    if (mark.type === "ink" && (!mark.points || mark.points.length < 2 || mark.points.length > 5000)) throw fail();
    if (!Number.isInteger(mark.page) || mark.page < 1 || mark.page > pages)
      throw new ToolError("invalid_input", `There is no page ${mark.page}.`, { fix: "Draw the mark again." });
    if ((mark.type === "text" || mark.type === "note") && !mark.text?.trim())
      throw new ToolError("invalid_input", "A text mark or note has no words.", { fix: "Type its words, or remove it." });
    return mark;
  });
}

const n = (value: number) => Number(value.toFixed(3));
const through = ([a, b, c, d, e, f]: Matrix, x: number, y: number) => [n(a * x + c * y + e), n(b * x + d * y + f)];

/** An ellipse as four curves. */
function ellipse(x: number, y: number, w: number, h: number) {
  const k = 0.5523;
  const [cx, cy, rx, ry] = [x + w / 2, y + h / 2, w / 2, h / 2];
  const c = (...v: number[]) => `${v.map(n).join(" ")} c`;
  return [
    `${n(cx + rx)} ${n(cy)} m`,
    c(cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry),
    c(cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy),
    c(cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry),
    c(cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy),
  ].join(" ");
}

export async function addMarks(pdf: PDFDocument, marks: Mark[]) {
  let font: PDFFont | undefined;
  for (const mark of marks) {
    const page: PDFPage = pdf.getPage(mark.page - 1);
    const { width, height, matrix } = pageView(page);
    // In the view as shown, but with y upward as PDF counts it.
    const X = (x: number) => x * width;
    const Y = (y: number) => height - y * height;
    const color = hexColor(mark.color);
    const rgbList = [color.red, color.green, color.blue].map(n);
    const paint = rgbList.join(" ");
    const [x0, x1] = [X(Math.min(mark.x, mark.x + mark.w)), X(Math.max(mark.x, mark.x + mark.w))];
    const [y0, y1] = [Y(Math.max(mark.y, mark.y + mark.h)), Y(Math.min(mark.y, mark.y + mark.h))];
    let box = [x0, y0, x1, y1];
    let content = "";
    const extra: Record<string, PDFObject | number | string | number[] | number[][]> = {};
    const resources: Record<string, unknown> = {};
    let subtype = "";
    const line = 2;

    if (mark.type === "highlight") {
      subtype = "Highlight";
      resources.ExtGState = { M: { Type: "ExtGState", BM: "Multiply" } };
      content = `/M gs ${paint} rg ${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)} re f`;
      extra.QuadPoints = [
        [x0, y1],
        [x1, y1],
        [x0, y0],
        [x1, y0],
      ].flatMap(([x, y]) => through(matrix, x, y));
    } else if (mark.type === "rect" || mark.type === "ellipse") {
      subtype = mark.type === "rect" ? "Square" : "Circle";
      const [x, y, w, h] = [x0 + 1, y0 + 1, Math.max(0, x1 - x0 - 2), Math.max(0, y1 - y0 - 2)];
      content = `${paint} RG ${line} w ${mark.type === "rect" ? `${n(x)} ${n(y)} ${n(w)} ${n(h)} re` : ellipse(x, y, w, h)} S`;
    } else if (mark.type === "line" || mark.type === "arrow") {
      subtype = "Line";
      const [from, to] = [
        [X(mark.x), Y(mark.y)],
        [X(mark.x + mark.w), Y(mark.y + mark.h)],
      ];
      content = `${paint} RG ${line} w 1 J ${from.map(n).join(" ")} m ${to.map(n).join(" ")} l S`;
      if (mark.type === "arrow") {
        const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
        const head = [-1, 1].map((side) => [to[0] - 10 * Math.cos(angle + side * 0.45), to[1] - 10 * Math.sin(angle + side * 0.45)].map(n).join(" "));
        content += ` ${head[0]} m ${to.map(n).join(" ")} l ${head[1]} l S`;
        extra.LE = pdf.context.obj(["None", "OpenArrow"]);
      }
      box = [x0 - 11, y0 - 11, x1 + 11, y1 + 11];
      extra.L = [...through(matrix, from[0], from[1]), ...through(matrix, to[0], to[1])];
    } else if (mark.type === "ink") {
      subtype = "Ink";
      const points = mark.points!.map(([x, y]) => [X(x), Y(y)]);
      content = `${paint} RG ${line} w 1 J 1 j ${points.map((p, i) => `${p.map(n).join(" ")} ${i ? "l" : "m"}`).join(" ")} S`;
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      box = [Math.min(...xs) - line, Math.min(...ys) - line, Math.max(...xs) + line, Math.max(...ys) + line];
      extra.InkList = [points.flatMap(([x, y]) => through(matrix, x, y))];
    } else if (mark.type === "text") {
      subtype = "FreeText";
      font ??= await pdf.embedFont(StandardFonts.Helvetica);
      checkLetters(font, mark.text!);
      const size = 14;
      const lines = mark.text!.replace(/\r/g, "").split("\n").slice(0, 100);
      const wide = Math.max(...lines.map((text) => font!.widthOfTextAtSize(text, size))) + 4;
      box = [X(mark.x), Y(mark.y) - lines.length * size * 1.25 - 4, X(mark.x) + wide, Y(mark.y)];
      resources.Font = { F: font.ref };
      content = `BT /F ${size} Tf ${paint} rg ${lines
        .map((text, i) => `1 0 0 1 ${n(box[0] + 2)} ${n(box[3] - (i + 1) * size * 1.25 + 3)} Tm ${font!.encodeText(text).toString()} Tj`)
        .join(" ")} ET`;
      extra.DA = PDFHexString.fromText(`/Helv ${size} Tf ${paint} rg`);
      extra.Rotate = page.getRotation().angle;
    } else {
      subtype = "Text";
      box = [X(mark.x), Y(mark.y) - 20, X(mark.x) + 20, Y(mark.y)];
      const [x, y] = box;
      content = `${paint} rg 0.2 0.2 0.2 RG 1 w ${n(x + 1)} ${n(y + 1)} 18 18 re B ${[5, 9, 13]
        .map((up) => `${n(x + 4)} ${n(y + up + 1)} m ${n(x + 16)} ${n(y + up + 1)} l`)
        .join(" ")} S`;
      extra.Name = PDFName.of("Note");
    }

    const corners = [
      [box[0], box[1]],
      [box[2], box[1]],
      [box[2], box[3]],
      [box[0], box[3]],
    ].map(([x, y]) => through(matrix, x, y));
    const xs = corners.map((c) => c[0]);
    const ys = corners.map((c) => c[1]);
    const rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const form = pdf.context.register(
      pdf.context.stream(`q ${matrix.join(" ")} cm ${content} Q`, {
        Type: "XObject",
        Subtype: "Form",
        BBox: rect,
        Resources: resources as never,
      }),
    );
    const annotation = pdf.context.obj({
      Type: "Annot",
      Subtype: subtype,
      Rect: rect,
      // Printed with the page.
      F: 4,
      C: rgbList,
      P: page.ref,
      AP: { N: form },
    });
    annotation.set(PDFName.of("Contents"), PDFHexString.fromText(mark.text ?? ""));
    for (const [key, value] of Object.entries(extra)) annotation.set(PDFName.of(key), pdf.context.obj(value as never));
    let list = page.node.Annots();
    if (!list) {
      list = pdf.context.obj([]);
      page.node.set(PDFName.of("Annots"), list);
    }
    list.push(pdf.context.register(annotation));
  }
}
