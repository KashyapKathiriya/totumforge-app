/** A Word file from the editor's document tree (ProseMirror JSON). No page needed. */
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";

export interface DocNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: DocNode[];
}

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];
const hex = (color: unknown) => (typeof color === "string" && /^#[\da-f]{6}$/i.test(color) ? color.slice(1) : undefined);

/** The first name in a CSS font list. */
const family = (value: unknown) => (typeof value === "string" ? value.split(",")[0]!.replace(/["']/g, "").trim() || undefined : undefined);
/** Word counts size in half points. Sizes are set in points here, or in pixels by text that was pasted. */
function halfPoints(value: unknown) {
  const found = typeof value === "string" ? /^([\d.]+)(pt|px)$/.exec(value) : null;
  if (!found) return undefined;
  const points = Number(found[1]) * (found[2] === "px" ? 0.75 : 1);
  return points >= 1 && points <= 400 ? Math.round(points * 2) : undefined;
}

function run(node: DocNode): ParagraphChild {
  if (node.type === "hardBreak") return new TextRun({ break: 1 });
  if (node.type === "image") return picture(node) ?? new TextRun("");
  const mark = (type: string) => node.marks?.find((m) => m.type === type);
  const text = new TextRun({
    text: node.text ?? "",
    bold: Boolean(mark("bold")),
    italics: Boolean(mark("italic")),
    underline: mark("underline") || mark("link") ? {} : undefined,
    strike: Boolean(mark("strike")),
    font: mark("code") ? "Consolas" : family(mark("textStyle")?.attrs?.fontFamily),
    size: halfPoints(mark("textStyle")?.attrs?.fontSize),
    color: hex(mark("textStyle")?.attrs?.color) ?? (mark("link") ? "0563C1" : undefined),
    shading: mark("highlight") ? { fill: hex(mark("highlight")?.attrs?.color) ?? "FFF3A3" } : undefined,
  });
  const href = mark("link")?.attrs?.href;
  return typeof href === "string" ? new ExternalHyperlink({ link: href, children: [text] }) : text;
}

function picture(node: DocNode) {
  const match = /^data:image\/(png|jpeg|gif);base64,(.+)$/.exec(String(node.attrs?.src));
  if (!match) return null;
  const data = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  const width = Number(node.attrs?.width) || 480;
  const height = Number(node.attrs?.height) || 320;
  const scale = Math.min(1, 600 / width);
  return new ImageRun({
    data,
    type: match[1] === "jpeg" ? "jpg" : (match[1] as "png" | "gif"),
    transformation: { width: width * scale, height: height * scale },
  });
}

const align = (node: DocNode) =>
  ({ center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED })[String(node.attrs?.textAlign) as "center"];

function blocks(nodes: DocNode[] = [], extra: IParagraphOptions = {}, depth = 0): (Paragraph | Table)[] {
  return nodes.flatMap((node): (Paragraph | Table)[] => {
    const inline = () => (node.content ?? []).map(run);
    switch (node.type) {
      case "heading":
        return [new Paragraph({ ...extra, heading: HEADINGS[Number(node.attrs?.level) - 1], alignment: align(node), children: inline() })];
      case "paragraph":
        return [new Paragraph({ ...extra, alignment: align(node), children: inline() })];
      case "codeBlock":
        return (node.content?.[0]?.text ?? "").split("\n").map((line) => new Paragraph({ children: [new TextRun({ text: line, font: "Consolas" })] }));
      case "blockquote":
        return blocks(node.content, { ...extra, indent: { left: 720 } }, depth);
      case "bulletList":
      case "orderedList":
      case "taskList": {
        const reference = node.type === "orderedList" ? "numbers" : null;
        return (node.content ?? []).flatMap((item) => {
          const [first, ...rest] = item.content ?? [];
          const box = node.type === "taskList" ? [new TextRun(item.attrs?.checked ? "☒ " : "☐ ")] : [];
          const level = Math.min(depth, 5);
          const marker: IParagraphOptions = reference
            ? { numbering: { reference, level } }
            : node.type === "bulletList"
              ? { bullet: { level } }
              : { indent: { left: 360 * (level + 1) } };
          return [
            new Paragraph({ ...marker, children: [...box, ...(first?.content ?? []).map(run)] }),
            ...blocks(rest, { indent: { left: 720 * (level + 1) } }, depth + 1),
          ];
        });
      }
      case "table":
        return [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: (node.content ?? []).map(
              (row) =>
                new TableRow({
                  children: (row.content ?? []).map(
                    (cell) =>
                      new TableCell({
                        columnSpan: Number(cell.attrs?.colspan) || 1,
                        rowSpan: Number(cell.attrs?.rowspan) || 1,
                        children: blocks(cell.content, cell.type === "tableHeader" ? { style: "Strong" } : {}),
                      }),
                  ),
                }),
            ),
          }),
        ];
      case "image": {
        const image = picture(node);
        return image ? [new Paragraph({ children: [image] })] : [];
      }
      case "horizontalRule":
        return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999" } } })];
      default:
        return blocks(node.content, extra, depth);
    }
  });
}

export function docxBlob(doc: DocNode, title: string): Promise<Blob> {
  const levels = Array.from({ length: 6 }, (_, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));
  return Packer.toBlob(new Document({ title, numbering: { config: [{ reference: "numbers", levels }] }, sections: [{ children: blocks(doc.content) }] }));
}
