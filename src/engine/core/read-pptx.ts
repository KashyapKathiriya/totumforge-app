/** The words, tables and pictures of a PowerPoint file, slide by slide. */
import { ToolError, type EngineFile } from "./contract";
import type { Block, Span } from "./html-blocks";
import { child, children, dataUrl, descendants, openPackage, textOf, type XmlNode } from "./ooxml";

const FIX = "Add a .pptx file. Older .ppt files must be saved as .pptx first.";
const PICTURES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };

function spansOf(paragraph: XmlNode): Span[] {
  const spans: Span[] = [];
  for (const part of paragraph.children) {
    if (part.name === "br") spans.push({ text: "\n" });
    else if (part.name === "r" || part.name === "fld") {
      const props = child(part, "rPr")?.attrs;
      spans.push({ text: textOf(child(part, "t")), b: props?.b === "1" || undefined, i: props?.i === "1" || undefined });
    }
  }
  return spans;
}

export async function readPptx(file: EngineFile, { notes = true } = {}): Promise<Block[]> {
  const pack = await openPackage(file, FIX);
  const main = "ppt/presentation.xml";
  const root = child(await pack.xml(main), "presentation");
  if (!root) throw new ToolError("unsupported_format", `${file.name} is not a PowerPoint file.`, { fix: FIX });
  const rels = await pack.rels(main);
  const slides = children(child(root, "sldIdLst"), "sldId").flatMap((slide) => rels.get(slide.attrs["r:id"])?.target ?? []);
  const blocks: Block[] = [];
  for (const [n, path] of slides.entries()) {
    if (n) blocks.push({ type: "page" });
    const links = await pack.rels(path);
    const at = blocks.length;
    let titled = false;
    const walk = async (node: XmlNode) => {
      for (const part of node.children) {
        if (part.name === "sp") {
          const holder = child(part, "nvSpPr", "nvPr", "ph")?.attrs.type;
          const title = holder === "title" || holder === "ctrTitle";
          for (const p of children(child(part, "txBody"), "p")) {
            const spans = spansOf(p);
            if (!spans.some((span) => span.text.trim())) continue;
            const props = child(p, "pPr");
            const depth = Number(props?.attrs.lvl ?? 0);
            if (title) {
              titled = true;
              blocks.splice(at, 0, { type: "heading", level: 1, spans: spans.map(({ text }) => ({ text })) });
            } else if (child(props, "buChar") || (holder === "body" && !child(props, "buNone")) || depth)
              blocks.push({ type: "item", spans, depth, marker: child(props, "buAutoNum") ? "1." : "•", quote: 0 });
            else blocks.push({ type: "paragraph", spans, quote: 0 });
          }
        } else if (part.name === "pic") {
          const id = descendants(part, "blip")[0]?.attrs["r:embed"];
          const target = links.get(id ?? "")?.target ?? "";
          const type = PICTURES[target.split(".").pop()!.toLowerCase()];
          const bytes = type ? await pack.bytes(target) : undefined;
          if (bytes) blocks.push({ type: "image", src: dataUrl(bytes, type), alt: child(part, "nvPicPr", "cNvPr")?.attrs.descr ?? "" });
        } else if (part.name === "tbl") {
          const rows = children(part, "tr").map((row) =>
            children(row, "tc").map((cell) =>
              children(child(cell, "txBody"), "p").flatMap((p, i) => (i ? [{ text: "\n" }, ...spansOf(p)] : spansOf(p))),
            ),
          );
          if (rows.length) blocks.push({ type: "table", rows, header: true });
        } else await walk(part);
      }
    };
    await walk(child(await pack.xml(path), "sld", "cSld", "spTree") ?? { name: "", attrs: {}, children: [], text: "" });
    if (!titled) blocks.splice(at, 0, { type: "heading", level: 1, spans: [{ text: `Slide ${n + 1}` }] });
    const noted = [...links.values()].find((rel) => rel.type.endsWith("/notesSlide"));
    if (notes && noted) {
      // The notes page also holds the slide number, which is not a note.
      const words = descendants(await pack.xml(noted.target), "sp")
        .filter((shape) => child(shape, "nvSpPr", "nvPr", "ph")?.attrs.type === "body")
        .flatMap((shape) => children(child(shape, "txBody"), "p").map((p) => textOf(p).trim()))
        .filter(Boolean);
      if (words.length) blocks.push({ type: "paragraph", spans: [{ text: `Notes: ${words.join(" ")}`, i: true }], quote: 1 });
    }
  }
  return blocks;
}
