import { PDFArray, PDFDict, PDFDocument, PDFName, PDFObjectCopier, PDFPage, PDFRef } from "@cantoo/pdf-lib";

const name = (value: string) => PDFName.of(value);
const latin = (bytes: Uint8Array) => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
};

export const load = (bytes: Uint8Array, password: string) =>
  PDFDocument.load(bytes, { password: password || undefined, updateMetadata: false, throwOnInvalidObject: false });

/** Keeps the objects that are complete and writes a new ending that points at the catalogue. */
export function salvage(bytes: Uint8Array): { bytes: Uint8Array; objects: number; cut: boolean } | null {
  const text = latin(bytes);
  const start = text.indexOf("%PDF-");
  const header = start >= 0 ? text.slice(start, start + 8) : "%PDF-1.7";
  const found = new Map<number, string>();
  const opening = /(\d{1,10})[\x00\t\n\f\r ]+(\d{1,5})[\x00\t\n\f\r ]+obj\b/g;
  let cut = false;
  let root = 0;
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    let from = opening.lastIndex;
    // A stream can hold anything, so look past it for the end of the object.
    const stream = /stream\r?\n/g;
    stream.lastIndex = from;
    const first = text.indexOf("endobj", from);
    const opened = stream.exec(text);
    if (opened && (first < 0 || opened.index < first)) from = text.indexOf("endstream", stream.lastIndex);
    const end = from < 0 ? -1 : text.indexOf("endobj", from);
    if (end < 0) {
      cut = true;
      continue;
    }
    const body = text.slice(match.index, end + 6);
    // A later copy of an object replaces an earlier one.
    found.set(Number(match[1]), body);
    if (/\/Type\s*\/Catalog\b/.test(body)) root = Number(match[1]);
    opening.lastIndex = end + 6;
  }
  if (!found.size) return null;
  let out = `${header}\n`;
  const offsets = new Map<number, number>();
  for (const [id, body] of found) {
    offsets.set(id, out.length);
    out += `${body}\n`;
  }
  const size = Math.max(...found.keys()) + 1;
  const xref = out.length;
  const rows = ["0 1", "0000000000 65535 f "];
  for (const [id, offset] of [...offsets].sort((a, b) => a[0] - b[0])) rows.push(`${id} 1`, `${String(offset).padStart(10, "0")} 00000 n `);
  out += `xref\n${rows.join("\n")}\ntrailer\n<< /Size ${size}${root ? ` /Root ${root} 0 R` : ""} >>\nstartxref\n${xref}\n%%EOF\n`;
  return { bytes: Uint8Array.from(out, (c) => c.charCodeAt(0)), objects: found.size, cut };
}

export const pageCount = (pdf: PDFDocument) => {
  try {
    return pdf.getPages().length;
  } catch {
    return 0;
  }
};

/** Whether everything a page needs to be drawn is still there. */
export function missingContent(pdf: PDFDocument): number {
  let broken = 0;
  for (const page of pdf.getPages()) {
    const contents = page.node.get(name("Contents"));
    if (!contents) continue;
    const resolved = contents instanceof PDFRef ? pdf.context.lookup(contents) : contents;
    const parts = resolved instanceof PDFArray ? resolved.asArray() : [contents];
    if (!resolved || parts.some((part) => part instanceof PDFRef && !pdf.context.lookup(part))) broken++;
  }
  return broken;
}

/** Pages that still exist when the list of pages is gone, in the order of their object numbers. */
export function loosePages(pdf: PDFDocument): PDFRef[] {
  return pdf.context
    .enumerateIndirectObjects()
    .filter(([, object]) => object instanceof PDFDict && object.get(name("Type")) === name("Page"))
    .map(([ref]) => ref)
    .sort((a, b) => a.objectNumber - b.objectNumber);
}

/** A new document holding the pages of an old one that can still be copied. */
export async function rebuild(source: PDFDocument, refs: PDFRef[]) {
  const pdf = await PDFDocument.create();
  let lost = 0;
  for (const ref of refs) {
    try {
      // Give the page a plain parent, so that copying it does not follow the broken page list.
      const node = source.context.lookup(ref, PDFDict);
      for (const key of ["MediaBox", "Resources", "CropBox", "Rotate"]) {
        let parent = node.lookup(name("Parent"));
        for (let depth = 0; !node.get(name(key)) && parent instanceof PDFDict && depth < 40; depth++) {
          const value = parent.get(name(key));
          if (value) node.set(name(key), value);
          parent = parent.lookup(name("Parent"));
        }
      }
      if (!node.get(name("MediaBox"))) node.set(name("MediaBox"), source.context.obj([0, 0, 595.28, 841.89]));
      node.delete(name("Parent"));
      node.delete(name("Annots"));
      // A page stays a page when it is copied.
      const leaf = PDFObjectCopier.for(source.context, pdf.context).copy(node) as Parameters<typeof PDFPage.of>[0];
      pdf.addPage(PDFPage.of(leaf, pdf.context.register(leaf), pdf));
    } catch {
      lost++;
    }
  }
  return { pdf, lost };
}
