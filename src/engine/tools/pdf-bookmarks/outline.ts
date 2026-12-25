/** Reads and writes the whole bookmark tree of a PDF. */
import { PDFArray, PDFDict, PDFHexString, PDFName, PDFNumber, PDFRef, PDFString, type PDFDocument, type PDFObject } from "@cantoo/pdf-lib";

export interface Bookmark {
  title: string;
  /** From 1. */
  page: number;
  /** 0 is the top level. */
  depth: number;
}
export const MOST = 3000;

const name = (value: string) => PDFName.of(value);
const readText = (value: PDFObject | undefined) => (value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "");

function findNamed(pdf: PDFDocument, wanted: string): PDFObject | undefined {
  const { catalog, context } = pdf;
  const old = catalog.lookup(name("Dests"));
  if (old instanceof PDFDict) return old.lookup(name(wanted));
  const names = catalog.lookup(name("Names"));
  const waiting = [names instanceof PDFDict ? names.lookup(name("Dests")) : undefined];
  for (let i = 0; i < waiting.length && i < 5000; i++) {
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

/** Bookmarks in reading order. Ones that lead nowhere inside the file are counted, not kept. */
export function readOutline(pdf: PDFDocument): { list: Bookmark[]; lost: number } {
  const refs = pdf.getPages().map((page) => page.ref);
  const pageOf = (target: PDFObject | undefined): number => {
    let place = target;
    if (place instanceof PDFName || place instanceof PDFString || place instanceof PDFHexString) place = findNamed(pdf, place.decodeText());
    if (place instanceof PDFDict) place = place.lookup(name("D"));
    const page = place instanceof PDFArray ? place.get(0) : undefined;
    return page instanceof PDFRef ? refs.indexOf(page) + 1 : 0;
  };
  const list: Bookmark[] = [];
  const seen = new Set<PDFDict>();
  let lost = 0;
  const walk = (first: PDFObject | undefined, depth: number) => {
    for (let item = first; item instanceof PDFDict && !seen.has(item) && seen.size < MOST && depth < 30; item = item.lookup(name("Next"))) {
      seen.add(item);
      const action = item.lookup(name("A"));
      const page = pageOf(item.lookup(name("Dest")) ?? (action instanceof PDFDict ? action.lookup(name("D")) : undefined));
      if (page) list.push({ title: readText(item.lookup(name("Title"))), page, depth });
      else lost++;
      walk(item.lookup(name("First")), page ? depth + 1 : depth);
    }
  };
  const root = pdf.catalog.lookup(name("Outlines"));
  walk(root instanceof PDFDict ? root.lookup(name("First")) : undefined, 0);
  return { list, lost };
}

/** Replaces the bookmarks. A level deeper than one more than the line before is pulled up. */
export function writeOutline(pdf: PDFDocument, list: Bookmark[]) {
  const { context, catalog } = pdf;
  catalog.delete(name("Outlines"));
  if (!list.length) return;
  interface Node {
    ref: PDFRef;
    dict: PDFDict;
    children: Node[];
  }
  const root: Node = { ref: context.nextRef(), dict: context.obj({ Type: "Outlines" }), children: [] };
  const stack = [root];
  for (const { title, page, depth } of list) {
    stack.length = Math.min(stack.length, Math.max(0, depth) + 1);
    const parent = stack[stack.length - 1];
    const node: Node = { ref: context.nextRef(), dict: context.obj({ Parent: parent.ref }), children: [] };
    node.dict.set(name("Title"), PDFHexString.fromText(title));
    node.dict.set(name("Dest"), context.obj([pdf.getPage(page - 1).ref, name("XYZ"), null, null, null]));
    parent.children.push(node);
    stack.push(node);
  }
  /** Returns how many lines show under a node when it is open. */
  const link = (node: Node): number => {
    let shown = 0;
    node.children.forEach((c, i) => {
      if (i) c.dict.set(name("Prev"), node.children[i - 1].ref);
      if (i + 1 < node.children.length) c.dict.set(name("Next"), node.children[i + 1].ref);
      shown += 1 + link(c);
    });
    if (node.children.length) {
      node.dict.set(name("First"), node.children[0].ref);
      node.dict.set(name("Last"), node.children[node.children.length - 1].ref);
      node.dict.set(name("Count"), PDFNumber.of(shown));
    }
    context.assign(node.ref, node.dict);
    return shown;
  };
  link(root);
  catalog.set(name("Outlines"), root.ref);
}
