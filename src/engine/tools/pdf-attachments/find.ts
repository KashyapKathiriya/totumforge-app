import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFString,
  type PDFDocument,
  type PDFObject,
} from "@cantoo/pdf-lib";

const name = (value: string) => PDFName.of(value);
const readText = (value: PDFObject | undefined) => (value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "");

export interface Attachment {
  name: string;
  description: string;
  stream: PDFRawStream;
}

/** Attachments of the whole document and those pinned to a page. */
export function findAttachments(pdf: PDFDocument): Attachment[] {
  const found: Attachment[] = [];
  const seen = new Set<PDFRawStream>();
  const add = (spec: PDFObject | undefined, fallback: string) => {
    if (!(spec instanceof PDFDict)) return;
    const files = spec.lookup(name("EF"));
    if (!(files instanceof PDFDict)) return;
    const stream = files.lookup(name("UF")) ?? files.lookup(name("F"));
    if (!(stream instanceof PDFRawStream) || seen.has(stream)) return;
    seen.add(stream);
    found.push({
      name: readText(spec.lookup(name("UF"))) || readText(spec.lookup(name("F"))) || fallback,
      description: readText(spec.lookup(name("Desc"))),
      stream,
    });
  };
  const names = pdf.catalog.lookup(name("Names"));
  const waiting = [names instanceof PDFDict ? names.lookup(name("EmbeddedFiles")) : undefined];
  // The limit guards against lists that go in circles.
  for (let i = 0; i < waiting.length && i < 5000; i++) {
    const node = waiting[i];
    if (!(node instanceof PDFDict)) continue;
    const pairs = node.lookup(name("Names"));
    if (pairs instanceof PDFArray) for (let at = 0; at + 1 < pairs.size(); at += 2) add(pairs.lookup(at + 1), readText(pairs.lookup(at)));
    const kids = node.lookup(name("Kids"));
    if (kids instanceof PDFArray) for (let at = 0; at < kids.size(); at++) waiting.push(kids.lookup(at));
  }
  for (const page of pdf.getPages()) {
    const annotations = page.node.Annots();
    for (let i = 0; annotations && i < annotations.size(); i++) {
      const annotation = annotations.lookup(i);
      if (annotation instanceof PDFDict && annotation.lookup(name("Subtype")) === name("FileAttachment"))
        add(annotation.lookup(name("FS")), "attachment");
    }
  }
  return found;
}

export const contentsOf = ({ stream }: Attachment): Uint8Array => decodePDFRawStream(stream).decode();
