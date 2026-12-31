/**
 * E-books other than EPUB: FictionBook, Kindle's MOBI and AZW3, and comic archives.
 * Each is read into chapters of blocks, the same shape the other documents use.
 */
import { openArchive } from "./archive";
import { ToolError, type EngineFile } from "./contract";
import { htmlToBlocks, type Block } from "./html-blocks";
import { child, children, dataUrl, descendants, parseXml, textOf, type XmlNode } from "./ooxml";

export interface EBook {
  details: [string, string][];
  cover: string;
  chapters: { title: string; blocks: Block[] }[];
}

export type BookKind = "epub" | "fb2" | "mobi" | "comic";

/** The most picture data one comic may unpack to. */
export const MOST_COMIC = 150 * 1024 ** 2;
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;
const typeOf = (name: string) => `image/${/\.png$/i.test(name) ? "png" : /\.gif$/i.test(name) ? "gif" : /\.webp$/i.test(name) ? "webp" : "jpeg"}`;
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const FIX = "Add an EPUB, FB2, MOBI, AZW3, CBZ or CBR book without copy protection.";
const unreadable = (name: string, why = "is not a book this reader knows") => new ToolError("unsupported_format", `${name} ${why}.`, { fix: FIX });

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

/** Told from the first bytes, so a wrong ending does not matter. Null when it is none of these. */
export async function bookKind({ name, blob }: EngineFile): Promise<BookKind | null> {
  const head = new Uint8Array(await blob.slice(0, 2048).arrayBuffer());
  if (ascii(head, 60, 68) === "BOOKMOBI") return "mobi";
  if (ascii(head, 0, 4) === "Rar!") return "comic";
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const paths = (await openArchive(blob, name)).entries.map((entry) => entry.path);
    if (paths.includes("META-INF/container.xml")) return "epub";
    if (paths.some((path) => /\.fb2$/i.test(path))) return "fb2";
    return /\.cbz$/i.test(name) && paths.some((path) => PICTURE.test(path)) ? "comic" : null;
  }
  return ascii(head, 0, head.length).includes("<FictionBook") ? "fb2" : null;
}

/* ---------- Comics ---------- */

async function rarEntries(blob: Blob) {
  // Only a browser can unpack RAR: the library is WebAssembly in a worker of its own, served by this site.
  if (typeof Worker === "undefined") throw new ToolError("unsupported_format", "CBR files can only be opened in a browser.", { fix: "Use a CBZ file." });
  const { Archive } = await import("libarchive.js");
  Archive.init({ workerUrl: "/vendor/libarchive/worker-bundle.js" });
  const archive = await Archive.open(new File([blob], "comic.rar"));
  try {
    if (await archive.hasEncryptedData()) throw new ToolError("unsupported_format", "This comic is protected with a password.", { fix: FIX });
    const listed = (await archive.getFilesArray()) as { file: { name: string; size: number; extract: () => Promise<File> }; path: string }[];
    const pages = listed.filter(({ file, path }) => PICTURE.test(file.name) && !path.includes("__MACOSX"));
    if (pages.reduce((sum, { file }) => sum + file.size, 0) > MOST_COMIC) throw new ToolError("too_large", "This comic unpacks to more than 150 MB.", { fix: "Split it into smaller files." });
    const out: { path: string; bytes: Uint8Array<ArrayBuffer> }[] = [];
    for (const { file, path } of pages) out.push({ path: path + file.name, bytes: new Uint8Array(await (await file.extract()).arrayBuffer()) });
    return out;
  } finally {
    await archive.close();
  }
}

async function zipEntries(blob: Blob, name: string) {
  const pages = (await openArchive(blob, name)).entries.filter((entry) => entry.kind === "file" && PICTURE.test(entry.path) && !entry.path.startsWith("__MACOSX"));
  if (pages.reduce((sum, entry) => sum + entry.size, 0) > MOST_COMIC) throw new ToolError("too_large", "This comic unpacks to more than 150 MB.", { fix: "Split it into smaller files." });
  const out: { path: string; bytes: Uint8Array<ArrayBuffer> }[] = [];
  for (const entry of pages) out.push({ path: entry.path, bytes: (await entry.read()) as Uint8Array<ArrayBuffer> });
  return out;
}

/** One chapter for each page, in the order of the names, so that 2 comes before 10. */
async function readComic({ name, blob }: EngineFile): Promise<EBook> {
  const rar = ascii(new Uint8Array(await blob.slice(0, 4).arrayBuffer()), 0, 4) === "Rar!";
  const pages = (rar ? await rarEntries(blob) : await zipEntries(blob, name)).sort((a, b) => natural.compare(a.path, b.path));
  if (!pages.length) throw unreadable(name, "has no pictures in it");
  const chapters = pages.map(({ path, bytes }, i) => ({ title: `Page ${i + 1}`, blocks: [{ type: "image" as const, src: dataUrl(bytes, typeOf(path)), alt: `Page ${i + 1}` }] }));
  return { details: [["Title", name.replace(/\.[^.]+$/, "")], ["Pages", String(pages.length)]], cover: chapters[0]!.blocks[0]!.src, chapters };
}

/* ---------- FictionBook ---------- */

async function fb2Text({ name, blob }: EngineFile): Promise<string> {
  let bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const inside = (await openArchive(blob, name)).entries.find((entry) => /\.fb2$/i.test(entry.path));
    if (!inside) throw unreadable(name);
    bytes = (await inside.read()) as Uint8Array<ArrayBuffer>;
  }
  if (bytes.length > 60 * 1024 ** 2) throw new ToolError("too_large", `${name} is over 60 MB.`, { fix: "Use a smaller book." });
  // Many are in Windows-1251, and say so in the first line.
  const encoding = /^[^>]*encoding=["']([\w-]+)["']/.exec(ascii(bytes, 0, 200))?.[1] ?? "utf-8";
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

const escapeAttr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** FictionBook's tags as their HTML cousins. */
function fb2Html(markup: string, pictures: Map<string, string>): string {
  return markup
    .replace(/<title\b[^>]*>([\s\S]*?)<\/title>/g, (_, inner: string) => `<h2>${inner.replace(/<\/p>\s*<p\b[^>]*>/g, " ").replace(/<\/?p\b[^>]*>|<empty-line\s*\/>/g, "")}</h2>`)
    .replace(/<image\b[^>]*?href=["']#([^"']+)["'][^>]*?\/?>/g, (_, id: string) => (pictures.has(id) ? `<img src="${escapeAttr(pictures.get(id)!)}" alt="">` : ""))
    .replace(/<(\/?)emphasis\b/g, "<$1em")
    .replace(/<(\/?)strikethrough\b/g, "<$1s")
    .replace(/<(\/?)subtitle\b/g, "<$1h3")
    .replace(/<(\/?)(epigraph|cite)\b/g, "<$1blockquote")
    .replace(/<(\/?)v\b/g, "<$1p")
    .replace(/<text-author\b[^>]*>([\s\S]*?)<\/text-author>/g, "<p><em>$1</em></p>")
    .replace(/<empty-line\s*\/>/g, "");
}

/** The outermost sections of a body, each with what is nested in it. */
function sections(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  let from = 0;
  for (const tag of body.matchAll(/<section\b[^>]*?(\/?)>|<\/section\s*>/g)) {
    if (tag[0].startsWith("</")) {
      if (depth && !--depth) {
        out.push(body.slice(start, tag.index));
        from = tag.index + tag[0].length;
      }
    } else if (!tag[1] && !depth++) {
      // What stands before the first section, such as the title of the book.
      if (body.slice(from, tag.index).trim()) out.push(body.slice(from, tag.index));
      start = tag.index + tag[0].length;
    }
  }
  if (body.slice(from).trim()) out.push(body.slice(from));
  return out;
}

async function readFb2(file: EngineFile): Promise<EBook> {
  const text = await fb2Text(file);
  if (!text.includes("<FictionBook")) throw unreadable(file.name);
  const pictures = new Map<string, string>();
  for (const [, attrs, data] of text.matchAll(/<binary\b([^>]*)>([^<]*)<\/binary>/g)) {
    const id = /\bid=["']([^"']+)["']/.exec(attrs!)?.[1];
    const type = /content-type=["'](image\/(?:png|jpe?g|gif|webp))["']/i.exec(attrs!)?.[1];
    if (id && type) pictures.set(id, `data:${type.toLowerCase()};base64,${data!.replace(/\s/g, "")}`);
  }
  let info: XmlNode | undefined;
  try {
    const head = /<description\b[\s\S]*?<\/description>/.exec(text)?.[0];
    info = head ? child(parseXml(head), "description") : undefined;
  } catch {
    // The book can be read without its details.
  }
  const title = child(info, "title-info");
  const value = (node: XmlNode | undefined) => (node ? textOf(node).replace(/\s+/g, " ").trim() : "");
  const authors = children(title, "author")
    .map((author) => ["first-name", "middle-name", "last-name", "nickname"].map((part) => value(child(author, part))).filter(Boolean).join(" "))
    .filter(Boolean)
    .join(", ");
  const details = (
    [
      ["Title", value(child(title, "book-title"))],
      ["Author", authors],
      ["Language", value(child(title, "lang"))],
      ["Subject", children(title, "genre").map(value).join(", ")],
      ["Publisher", value(descendants(info, "publisher")[0])],
      ["About", value(child(title, "annotation"))],
    ] as [string, string][]
  ).filter(([, found]) => found);

  const chapters: EBook["chapters"] = [];
  for (const body of text.matchAll(/<body\b[^>]*>([\s\S]*?)<\/body>/g)) {
    for (const part of sections(body[1]!)) {
      const blocks = htmlToBlocks(fb2Html(part, pictures));
      if (!blocks.length) continue;
      const heading = blocks.find((block) => block.type === "heading");
      chapters.push({ title: heading?.type === "heading" ? heading.spans.map((s) => s.text).join("") : `Part ${chapters.length + 1}`, blocks });
    }
  }
  if (!chapters.length) throw unreadable(file.name, "has no readable chapters");
  const cover = /<coverpage\b[\s\S]*?href=["']#([^"']+)["']/.exec(text)?.[1];
  return { details, cover: (cover && pictures.get(cover)) || "", chapters };
}

/* ---------- MOBI and AZW3 ---------- */

/** The cover record. Read here because the library misses a cover that is the first picture. */
function mobiCover(bytes: Uint8Array): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const recordAt = (n: number) => (86 + n * 8 <= bytes.length ? view.getUint32(78 + n * 8) : bytes.length);
  try {
    const first = recordAt(0);
    if (!(view.getUint32(first + 128) & 0x40)) return "";
    let at = first + 16 + view.getUint32(first + 20);
    const count = view.getUint32(at + 8);
    at += 12;
    for (let i = 0; i < Math.min(count, 500); i++) {
      const length = view.getUint32(at + 4);
      if (view.getUint32(at) === 201) {
        const record = view.getUint32(first + 108) + view.getUint32(at + 8);
        const picture = bytes.subarray(recordAt(record), recordAt(record + 1));
        const type = picture[0] === 0xff && picture[1] === 0xd8 ? "image/jpeg" : ascii(picture, 1, 4) === "PNG" ? "image/png" : ascii(picture, 0, 3) === "GIF" ? "image/gif" : "";
        return type ? dataUrl(picture as Uint8Array<ArrayBuffer>, type) : "";
      }
      at += length;
    }
  } catch {
    // A header that points outside the file has no cover.
  }
  return "";
}

async function readMobi({ name, blob }: EngineFile): Promise<EBook> {
  if (blob.size > 100 * 1024 ** 2) throw new ToolError("too_large", `${name} is over 100 MB.`, { fix: "Use a smaller book." });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const record = bytes.length > 86 ? view.getUint32(78) : 0;
  if (!record || record + 40 > bytes.length) throw unreadable(name, "is damaged");
  if (view.getUint16(record + 12)) throw unreadable(name, "is copy protected, and only books without protection can be opened");
  const parser = await import("@lingo-reader/mobi-parser");
  // Version 8 is what Kindle calls KF8, the inside of AZW3.
  const open = view.getUint32(record + 36) >= 8 ? parser.initKf8File : parser.initMobiFile;
  let book: Awaited<ReturnType<typeof parser.initMobiFile>> | Awaited<ReturnType<typeof parser.initKf8File>>;
  try {
    book = await open(bytes);
  } catch {
    throw unreadable(name, "is damaged or uses a form of MOBI that cannot be read");
  }
  try {
    const found = new Map<string, string>();
    const inline = async (url: string) => {
      if (!url.startsWith("blob:")) return url.startsWith("data:") ? url : "";
      let data = found.get(url);
      if (data === undefined) {
        const picture = await (await fetch(url)).blob();
        data = picture.type.startsWith("image/") ? dataUrl(new Uint8Array(await picture.arrayBuffer()), picture.type) : "";
        found.set(url, data);
      }
      return data;
    };
    const titles = new Map<string, string>();
    const walk = (items: { label: string; href: string; children?: unknown }[]) => {
      for (const item of items) {
        const id = book.resolveHref(item.href)?.id;
        if (id !== undefined && !titles.has(id)) titles.set(id, item.label.trim());
        if (Array.isArray(item.children)) walk(item.children as typeof items);
      }
    };
    walk(book.getToc() ?? []);
    const chapters: EBook["chapters"] = [];
    let length = 0;
    for (const part of book.getSpine()) {
      const html = book.loadChapter(part.id)?.html ?? "";
      length += html.length;
      if (length > 20_000_000) throw new ToolError("too_large", "This book has more than 20 million characters.", { fix: "Use an e-book reader app." });
      const blocks = htmlToBlocks(html);
      for (const block of blocks) if (block.type === "image") block.src = await inline(block.src);
      if (!blocks.some((block) => block.type !== "page" && (block.type !== "image" || block.src))) continue;
      const heading = blocks.find((block) => block.type === "heading");
      chapters.push({ title: titles.get(part.id) || (heading?.type === "heading" ? heading.spans.map((s) => s.text).join("") : "") || `Part ${chapters.length + 1}`, blocks });
    }
    if (!chapters.length) throw unreadable(name, "has no readable chapters");
    const meta = book.getMetadata();
    const details = (
      [
        ["Title", meta.title],
        ["Author", meta.author?.join(", ")],
        ["Language", meta.language],
        ["Publisher", meta.publisher],
        ["Date", meta.published],
        ["Subject", meta.subject?.join(", ")],
        ["Rights", meta.rights],
        ["About", meta.description?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")],
      ] as [string, string | undefined][]
    ).filter((row): row is [string, string] => !!row[1]);
    return { details, cover: mobiCover(bytes), chapters };
  } finally {
    book.destroy();
  }
}

/** Every kind but EPUB, which the EPUB reader takes apart itself. */
export async function readEbook(file: EngineFile, kind?: BookKind | null): Promise<EBook> {
  const found = kind ?? (await bookKind(file));
  if (found === "fb2") return readFb2(file);
  if (found === "mobi") return readMobi(file);
  if (found === "comic") return readComic(file);
  throw unreadable(file.name);
}

/** The whole book as one run of blocks, each chapter on a new page. */
export const bookBlocks = (book: EBook): Block[] => book.chapters.flatMap(({ blocks }, i) => (i ? [{ type: "page" } as const, ...blocks] : blocks));
