/** The chapters of an EPUB book, in reading order. */
import { ToolError, type EngineFile } from "./contract";
import { htmlToBlocks, type Block } from "./html-blocks";
import { child, children, dataUrl, descendants, openPackage, resolvePath } from "./ooxml";

const FIX = "Add an .epub file without copy protection.";
const PICTURES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

export async function readEpubBlocks(file: EngineFile): Promise<Block[]> {
  const pack = await openPackage(file, FIX);
  const wrong = () => new ToolError("unsupported_format", `${file.name} is not an EPUB book.`, { fix: FIX });
  const opf = descendants(await pack.xml("META-INF/container.xml"), "rootfile")[0]?.attrs["full-path"];
  const root = opf ? child(await pack.xml(opf), "package") : undefined;
  if (!opf || !root) throw wrong();
  const items = new Map(children(child(root, "manifest"), "item").map((item) => [item.attrs.id, item.attrs.href]));
  const blocks: Block[] = [];
  for (const ref of children(child(root, "spine"), "itemref")) {
    const href = items.get(ref.attrs.idref);
    if (!href) continue;
    const path = resolvePath(opf, decodeURIComponent(href));
    const html = await pack.text(path);
    if (!html) continue;
    if (blocks.length) blocks.push({ type: "page" });
    // Pictures stand between the words, so the chapter is read in the parts between them.
    const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
    for (const [i, part] of body.split(/<(?:img|image)\b[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/i).entries()) {
      if (i % 2 === 0) blocks.push(...htmlToBlocks(part));
      else {
        const target = resolvePath(path, decodeURIComponent(part));
        const type = PICTURES[target.split(".").pop()!.toLowerCase()];
        const bytes = type ? await pack.bytes(target) : undefined;
        if (bytes) blocks.push({ type: "image", src: dataUrl(bytes, type), alt: "" });
      }
    }
  }
  return blocks;
}
