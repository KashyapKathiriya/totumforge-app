/** OpenDocument text (.odt), as LibreOffice and Google Docs write it, into blocks. */
import { ToolError, type EngineFile } from "./contract";
import type { Block, Span } from "./html-blocks";
import { child, children, dataUrl, descendants, openPackage, textOf, type XmlNode } from "./ooxml";

const FIX = "Add an .odt file saved by a word processor.";
const PICTURES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

export async function readOdt(file: EngineFile): Promise<Block[]> {
  const pack = await openPackage(file, FIX);
  const root = child(await pack.xml("content.xml"), "document-content");
  const body = child(root, "body", "text");
  if (!body) throw new ToolError("unsupported_format", `${file.name} is not a text document.`, { fix: FIX });
  const styles = new Map<string, { b?: true; i?: true; strike?: true }>();
  for (const style of children(child(root, "automatic-styles"), "style")) {
    const props = child(style, "text-properties")?.attrs ?? {};
    styles.set(style.attrs["style:name"], {
      b: props["fo:font-weight"] === "bold" || undefined,
      i: props["fo:font-style"] === "italic" || undefined,
      strike: (props["style:text-line-through-style"] ?? "none") !== "none" || undefined,
    });
  }

  const inline = async (node: XmlNode, style: Omit<Span, "text">, spans: Span[], after: Block[]) => {
    for (const part of node.children) {
      if (!part.name) spans.push({ ...style, text: part.text.replace(/\s+/g, " ") });
      else if (part.name === "s") spans.push({ ...style, text: " ".repeat(Math.min(100, Number(part.attrs["text:c"] ?? 1))) });
      else if (part.name === "tab") spans.push({ ...style, text: " " });
      else if (part.name === "line-break") spans.push({ text: "\n" });
      else if (part.name === "a") await inline(part, { ...style, href: part.attrs["xlink:href"] }, spans, after);
      else if (part.name === "frame") {
        const path = (child(part, "image")?.attrs["xlink:href"] ?? "").replace(/^\.\//, "");
        const type = PICTURES[path.split(".").pop()!.toLowerCase()];
        const bytes = type ? await pack.bytes(path) : undefined;
        if (bytes) after.push({ type: "image", src: dataUrl(bytes, type), alt: textOf(child(part, "title")) });
      } else if (part.name !== "annotation" && part.name !== "tracked-changes")
        await inline(part, { ...style, ...styles.get(part.attrs["text:style-name"]) }, spans, after);
    }
  };

  const blocks: Block[] = [];
  const walk = async (node: XmlNode, depth: number, marker: string) => {
    let number = 0;
    for (const part of node.children) {
      if (part.name === "h" || part.name === "p") {
        const spans: Span[] = [];
        const after: Block[] = [];
        await inline(part, { ...styles.get(part.attrs["text:style-name"]) }, spans, after);
        if (spans.some((span) => span.text.trim())) {
          if (part.name === "h")
            blocks.push({ type: "heading", level: Math.min(6, Number(part.attrs["text:outline-level"] ?? 1)), spans: spans.map(({ text }) => ({ text })) });
          else if (depth) blocks.push({ type: "item", spans, depth: depth - 1, marker, quote: 0 });
          else blocks.push({ type: "paragraph", spans, quote: 0 });
        }
        blocks.push(...after);
      } else if (part.name === "list") await walk(part, depth + 1, "•");
      else if (part.name === "list-item") await walk(part, depth, marker === "•" ? marker : `${++number}.`);
      else if (part.name === "table") {
        const rows: Span[][][] = [];
        for (const row of descendants(part, "table-row")) {
          const cells: Span[][] = [];
          for (const cell of children(row, "table-cell")) {
            const spans: Span[] = [];
            for (const p of descendants(cell, "p")) {
              if (spans.length) spans.push({ text: "\n" });
              await inline(p, {}, spans, []);
            }
            cells.push(spans);
          }
          rows.push(cells);
        }
        if (rows.length) blocks.push({ type: "table", rows, header: false });
      } else if (part.name !== "tracked-changes" && part.name !== "sequence-decls") await walk(part, depth, marker);
    }
  };
  await walk(body, 0, "•");
  return blocks;
}
