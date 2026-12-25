import { decodePDFRawStream, PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, type PDFDocument } from "@cantoo/pdf-lib";
import type { Matrix } from "../../core/pdf-tools";

export interface Shown {
  /** Largest size on any page, in points. */
  width: number;
  height: number;
}

const name = (value: string) => PDFName.of(value);
const times = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

/** Calls back for each drawing command that matters here. Strings, comments and inline pictures are stepped over. */
export function scan(content: string, handle: (operator: string, operands: string[]) => void) {
  const token = /%[^\r\n]*|\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|<<|>>|<[^<>]*>|[[\]{}]|\/[^\s()<>[\]{}/%]*|[^\s()<>[\]{}/%]+/g;
  let operands: string[] = [];
  for (let match = token.exec(content); match; match = token.exec(content)) {
    const word = match[0];
    if (/^[-+.\d]/.test(word) || word.startsWith("/")) operands.push(word);
    else if (word === "ID") {
      const end = /\sEI(?=\s|$)/g;
      end.lastIndex = token.lastIndex;
      token.lastIndex = end.exec(content) ? end.lastIndex : content.length;
      operands = [];
    } else if (/^[A-Za-z'"*]/.test(word)) {
      handle(word, operands);
      operands = [];
    }
  }
}

const text = (bytes: Uint8Array) => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
};

/** Finds how large each picture appears. Pictures drawn in ways this cannot follow are left out. */
export function placements(pdf: PDFDocument): Map<PDFRef, Shown> {
  const found = new Map<PDFRef, Shown>();
  let budget = 20_000;
  const walk = (content: string, resources: PDFDict | undefined, matrix: Matrix, depth: number) => {
    const objects = resources?.lookup(name("XObject"));
    const stack: Matrix[] = [];
    let now = matrix;
    scan(content, (operator, operands) => {
      if (operator === "q") stack.push(now);
      else if (operator === "Q") now = stack.pop() ?? matrix;
      else if (operator === "cm" && operands.length >= 6) now = times(operands.slice(-6).map(Number) as Matrix, now);
      else if (operator === "Do" && objects instanceof PDFDict) {
        const ref = objects.get(PDFName.of(operands[operands.length - 1]?.slice(1) ?? ""));
        if (!(ref instanceof PDFRef)) return;
        const object = pdf.context.lookup(ref);
        if (!(object instanceof PDFRawStream)) return;
        const kind = object.dict.lookup(name("Subtype"));
        if (kind === name("Image")) {
          const before = found.get(ref);
          found.set(ref, {
            width: Math.max(before?.width ?? 0, Math.hypot(now[0], now[1])),
            height: Math.max(before?.height ?? 0, Math.hypot(now[2], now[3])),
          });
        } else if (kind === name("Form") && depth < 8 && budget-- > 0) {
          const own = object.dict.lookup(name("Matrix"));
          const inner =
            own instanceof PDFArray && own.size() === 6 ? (own.asArray().map((_, i) => (own.lookup(i) as PDFNumber).asNumber()) as Matrix) : null;
          const given = object.dict.lookup(name("Resources"));
          walk(text(decodePDFRawStream(object).decode()), given instanceof PDFDict ? given : resources, inner ? times(inner, now) : now, depth + 1);
        }
      }
    });
  };
  for (const page of pdf.getPages()) {
    const contents = page.node.Contents();
    if (!contents) continue;
    const streams = contents instanceof PDFArray ? contents.asArray().map((_, i) => contents.lookup(i)) : [contents];
    try {
      const whole = streams.map((stream) => (stream instanceof PDFRawStream ? text(decodePDFRawStream(stream).decode()) : "")).join("\n");
      walk(whole, page.node.Resources(), [1, 0, 0, 1, 0, 0], 0);
    } catch {
      // A page that cannot be unpacked keeps its pictures at full size.
    }
  }
  return found;
}
