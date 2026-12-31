/** Reads an EPUB 2 or 3 book: its details, and its chapters in reading order. */
import { ToolError, type EngineFile } from "../../core/contract";
import { htmlToBlocks } from "../../core/html-blocks";
import { bookKind, readEbook, type EBook } from "../../core/read-ebook";
import { child, children, dataUrl, descendants, openPackage, resolvePath, textOf } from "../../core/ooxml";

export type Book = EBook;

const FIX = "Add an .epub book that has no copy protection.";

export async function readBook(file: EngineFile): Promise<Book> {
  const kind = await bookKind(file);
  if (kind && kind !== "epub") return readEbook(file, kind);
  const pack = await openPackage(file, FIX);
  const container = await pack.xml("META-INF/container.xml");
  const opfPath = descendants(container, "rootfile")[0]?.attrs["full-path"];
  const opf = opfPath ? child(await pack.xml(opfPath), "package") : undefined;
  if (!opfPath || !opf) throw new ToolError("unsupported_format", `${file.name} is not an EPUB book.`, { fix: FIX });
  // Fonts may be scrambled in a sound book. Scrambled chapters mean copy protection.
  const locked = descendants(await pack.xml("META-INF/encryption.xml"), "CipherReference").some((ref) => /\.x?html?$/i.test(ref.attrs.URI ?? ""));
  if (locked) throw new ToolError("unsupported_format", `${file.name} is copy protected.`, { fix: FIX });

  const metadata = child(opf, "metadata");
  const all = (name: string) =>
    children(metadata, name)
      .map((node) => textOf(node).trim())
      .filter(Boolean)
      .join(", ");
  const details: [string, string][] = (
    [
      ["Title", all("title")],
      ["Author", all("creator")],
      ["Language", all("language")],
      ["Publisher", all("publisher")],
      ["Date", all("date")],
      ["Subject", all("subject")],
      ["Identifier", all("identifier")],
      ["Rights", all("rights")],
      [
        "About",
        all("description")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " "),
      ],
    ] as [string, string][]
  ).filter(([, value]) => value);

  const href = (value: string, from = opfPath) => {
    try {
      return resolvePath(from, decodeURIComponent(value.split("#")[0]));
    } catch {
      return resolvePath(from, value.split("#")[0]);
    }
  };
  const items = new Map(children(child(opf, "manifest"), "item").map((node) => [node.attrs.id, node.attrs]));
  const spine = child(opf, "spine");

  // Chapter names come from the EPUB 3 contents page, or else the EPUB 2 one.
  const titles = new Map<string, string>();
  const nav = [...items.values()].find((item) => item.properties?.split(" ").includes("nav"));
  if (nav) {
    const path = href(nav.href);
    for (const [, target, label] of ((await pack.text(path)) ?? "").matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      const at = href(target, path);
      if (!titles.has(at))
        titles.set(
          at,
          label
            .replace(/<[^>]+>/g, "")
            .replace(/\s+/g, " ")
            .trim(),
        );
    }
  }
  const ncx = items.get(spine?.attrs.toc ?? "");
  if (ncx) {
    const path = href(ncx.href);
    for (const point of descendants(await pack.xml(path), "navPoint")) {
      const at = href(child(point, "content")?.attrs.src ?? "", path);
      if (!titles.has(at)) titles.set(at, textOf(child(point, "navLabel")).trim());
    }
  }

  let pictures = 0;
  const picture = async (path: string) => {
    const type = /\.png$/i.test(path)
      ? "image/png"
      : /\.jpe?g$/i.test(path)
        ? "image/jpeg"
        : /\.gif$/i.test(path)
          ? "image/gif"
          : /\.webp$/i.test(path)
            ? "image/webp"
            : "";
    const bytes = type ? await pack.bytes(path) : undefined;
    if (!bytes || pictures + bytes.length > 15 * 1024 ** 2) return "";
    pictures += bytes.length;
    return dataUrl(bytes, type);
  };

  const chapters: Book["chapters"] = [];
  let length = 0;
  for (const ref of children(spine, "itemref")) {
    const item = items.get(ref.attrs.idref);
    if (!item) continue;
    const path = href(item.href);
    const html = await pack.text(path);
    if (html === undefined) continue;
    length += html.length;
    if (length > 20_000_000) throw new ToolError("too_large", "This book has more than 20 million characters.", { fix: "Use an e-book reader app." });
    const blocks = htmlToBlocks(html);
    for (const block of blocks) if (block.type === "image") block.src = block.src.startsWith("data:") ? "" : await picture(href(block.src, path));
    if (!blocks.length) continue;
    const heading = blocks.find((block) => block.type === "heading");
    const title = titles.get(path) || (heading?.type === "heading" ? heading.spans.map((s) => s.text).join("") : "") || `Part ${chapters.length + 1}`;
    chapters.push({ title, blocks });
  }
  if (!chapters.length) throw new ToolError("invalid_input", `${file.name} has no readable chapters.`, { fix: FIX });

  const coverId = children(metadata, "meta").find((meta) => meta.attrs.name === "cover")?.attrs.content;
  const coverItem = [...items.values()].find((item) => item.properties?.includes("cover-image")) ?? items.get(coverId ?? "");
  return { details, cover: coverItem ? await picture(href(coverItem.href)) : "", chapters };
}
