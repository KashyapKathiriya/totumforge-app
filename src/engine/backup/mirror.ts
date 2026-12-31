/**
 * A workspace file as the ordinary file other programs open. Spreadsheets and documents need their own
 * engines, so the interface converts those; the rest are made here. Null when a kind has no such form.
 */
import { flowSvg, cleanFlow } from "../diagram/flow";
import { mapSvg } from "../diagram/layout";
import { cleanOrg, orgSvg } from "../diagram/org";
import { cleanTree } from "../diagram/tree";
import { boardSvg, cleanBoard } from "../plan/board";
import { cleanSchedule, scheduleSvg } from "../plan/schedule";
import { cleanDeck } from "../slides/deck";
import { deckPptx } from "../slides/pptx";

export interface Mirrored {
  extension: string;
  data: string | Uint8Array<ArrayBuffer>;
}

const source = (content: unknown, extension: string): Mirrored | null => {
  const text = typeof content === "string" ? content : (content as { text?: unknown; source?: unknown } | null)?.text ?? (content as { source?: unknown } | null)?.source;
  return typeof text === "string" ? { extension, data: text } : null;
};
const drawn = <T>(value: T | null, draw: (value: T) => string): Mirrored | null => (value === null ? null : { extension: "svg", data: draw(value) });

export function mirrorOf(kind: string, content: unknown): Mirrored | null {
  if (kind === "markdown") return source(content, "md");
  if (kind === "latex") return source(content, "tex");
  if (kind === "mermaid") return source(content, "mmd");
  if (kind === "deck") {
    const deck = cleanDeck(content);
    return deck && { extension: "pptx", data: deckPptx(deck) };
  }
  if (kind === "flowchart") return drawn(cleanFlow(content), (flow) => flowSvg(flow));
  if (kind === "mindmap") return drawn(cleanTree(content), (tree) => mapSvg(tree));
  if (kind === "orgchart") return drawn(cleanOrg(content), orgSvg);
  if (kind === "gantt" || kind === "roadmap") return drawn(cleanSchedule(content), (plan) => scheduleSvg(plan, "week", kind === "gantt" ? "rows" : "lanes"));
  if (kind === "kanban" || kind === "swot" || kind === "eisenhower" || kind === "retro") return drawn(cleanBoard(content), (board) => boardSvg(board, kind === "swot" || kind === "eisenhower" ? 2 : board.columns.length));
  return null;
}
