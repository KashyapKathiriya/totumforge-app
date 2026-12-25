import { PDFArray, PDFDict, PDFHexString, PDFName, PDFRef, PDFString, type PDFDocument, type PDFObject } from "@cantoo/pdf-lib";

export interface Bookmark {
  title: string;
  /** Zero-based. */
  page: number;
}
/** Broken files can have lists that go in circles. */
const MOST = 5000;

const name = (value: string) => PDFName.of(value);
const readText = (value: PDFObject | undefined) => (value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "");

/** Looks a name up in the tree of named places. */
function findNamed(pdf: PDFDocument, wanted: string): PDFObject | undefined {
  const { catalog, context } = pdf;
  const old = catalog.lookup(name("Dests"));
  if (old instanceof PDFDict) return old.lookup(name(wanted));
  const names = catalog.lookup(name("Names"));
  const waiting = [names instanceof PDFDict ? names.lookup(name("Dests")) : undefined];
  for (let i = 0; i < waiting.length && i < MOST; i++) {
    const node = waiting[i];
    if (!(node instanceof PDFDict)) continue;
    const pairs = node.lookup(name("Names"));
    if (pairs instanceof PDFArray)
      for (let at = 0; at + 1 < pairs.size(); at += 2) if (readText(pairs.lookup(at)) === wanted) return context.lookup(pairs.get(at + 1));
    const kids = node.lookup(name("Kids"));
    if (kids instanceof PDFArray) for (let at = 0; at < kids.size(); at++) waiting.push(kids.lookup(at));
  }
  return undefined;
}

/** The top bookmarks, in the order of their pages. */
export function readBookmarks(pdf: PDFDocument): Bookmark[] {
  const refs = pdf.getPages().map((page) => page.ref);
  const pageOf = (target: PDFObject | undefined): number => {
    let place = target;
    if (place instanceof PDFName) place = findNamed(pdf, place.decodeText());
    else if (place instanceof PDFString || place instanceof PDFHexString) place = findNamed(pdf, place.decodeText());
    if (place instanceof PDFDict) place = place.lookup(name("D"));
    const page = place instanceof PDFArray ? place.get(0) : undefined;
    return page instanceof PDFRef ? refs.indexOf(page) : -1;
  };

  const outlines = pdf.catalog.lookup(name("Outlines"));
  const found: Bookmark[] = [];
  let item = outlines instanceof PDFDict ? outlines.lookup(name("First")) : undefined;
  for (let i = 0; item instanceof PDFDict && i < MOST; i++) {
    const action = item.lookup(name("A"));
    const page = pageOf(item.lookup(name("Dest")) ?? (action instanceof PDFDict ? action.lookup(name("D")) : undefined));
    if (page >= 0) found.push({ title: readText(item.lookup(name("Title"))).trim(), page });
    item = item.lookup(name("Next"));
  }
  return found.sort((a, b) => a.page - b.page).filter((mark, i, all) => mark.page !== all[i - 1]?.page);
}
