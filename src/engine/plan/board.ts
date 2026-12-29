/** A kanban board: columns of cards. */
import Papa from "papaparse";

export const MOST_COLUMNS = 20;
export const MOST_CARDS = 1000;

export interface Card {
  id: string;
  title: string;
  note: string;
  /** 0 to 5, a colored edge. 0 is none. */
  tint: number;
}
export interface Column {
  id: string;
  title: string;
  cards: Card[];
}
export interface Board {
  name: string;
  columns: Column[];
}

export const newId = () => `k${Math.random().toString(36).slice(2, 9)}`;
export const newCard = (part: Partial<Card> = {}): Card => ({ id: newId(), title: "", note: "", tint: 0, ...part });

/** Checks data from outside, such as a saved file. Null when it is no board. */
export function cleanBoard(value: unknown): Board | null {
  const from = value as Partial<Board> | null;
  if (!from || !Array.isArray(from.columns)) return null;
  const ids = new Set<string>();
  const id = (given: unknown) => {
    const out = typeof given === "string" && !ids.has(given) ? given : newId();
    ids.add(out);
    return out;
  };
  const words = (text: unknown, most = 200) => (typeof text === "string" ? text.slice(0, most) : "");
  let room = MOST_CARDS;
  const columns = from.columns.slice(0, MOST_COLUMNS).map((column) => {
    const cards = (Array.isArray(column?.cards) ? column.cards : []).slice(0, room).map((card) => ({ id: id(card?.id), title: words(card?.title), note: words(card?.note, 4000), tint: Number.isInteger(card?.tint) && card.tint >= 0 && card.tint <= 5 ? card.tint : 0 }));
    room -= cards.length;
    return { id: id(column?.id), title: words(column?.title), cards };
  });
  return { name: words(from.name) || "Board", columns };
}

/** Moves a card to a place in a column. The place is counted after the card has been taken out. */
export function moveCard(board: Board, card: string, column: string, index: number): Board {
  const moving = board.columns.flatMap((one) => one.cards).find((one) => one.id === card);
  if (!moving || !board.columns.some((one) => one.id === column)) return board;
  return {
    ...board,
    columns: board.columns.map((one) => {
      const cards = one.cards.filter((other) => other.id !== card);
      if (one.id === column) cards.splice(Math.max(0, Math.min(cards.length, index)), 0, moving);
      return { ...one, cards };
    }),
  };
}

export function boardMarkdown(board: Board): string {
  const line = (text: string) => text.replace(/\s*\n\s*/g, " ");
  const columns = board.columns.map((column) => [`## ${line(column.title)}`, "", ...column.cards.flatMap((card) => [`- ${line(card.title)}`, ...card.note.split("\n").filter((l) => l.trim()).map((l) => `  ${l.trim()}`)]), ""].join("\n"));
  return `# ${line(board.name)}\n\n${columns.join("\n")}`;
}

const harmless = (cell: string) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell);

export function boardCsv(board: Board): string {
  return `${Papa.unparse({ fields: ["Column", "Card", "Note"], data: board.columns.flatMap((column) => column.cards.map((card) => [harmless(column.title), harmless(card.title), harmless(card.note)])) })}\r\n`;
}

/** JSON as saved here, Markdown with a heading for each column, or a CSV table with Column and Card. */
export function readBoard(text: string, name = ""): Board | null {
  const body = text.replace(/^\uFEFF/, "").trim();
  if (!body) return null;
  const title = name.replace(/\.[^.]+$/, "") || "Board";
  if (body.startsWith("{")) {
    try {
      return cleanBoard(JSON.parse(body));
    } catch {
      return null;
    }
  }
  if (/^##\s/m.test(body)) {
    const board: Board = { name: /^#\s+(.+)$/m.exec(body)?.[1] ?? title, columns: [] };
    for (const line of body.split("\n")) {
      const column = /^##\s+(.*)$/.exec(line);
      const card = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line);
      const last = board.columns.at(-1);
      if (column) board.columns.push({ id: newId(), title: column[1].trim(), cards: [] });
      else if (card && last) last.cards.push(newCard({ title: card[1].trim() }));
      else if (/^\s+\S/.test(line) && last?.cards.length) {
        const at = last.cards.at(-1)!;
        at.note += `${at.note ? "\n" : ""}${line.trim()}`;
      }
    }
    return cleanBoard(board);
  }
  const { data, meta } = Papa.parse<Record<string, string>>(body, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  const column = ["column", "status", "list"].find((one) => meta.fields?.includes(one));
  const card = ["card", "title", "task", "name"].find((one) => meta.fields?.includes(one));
  if (!column || !card) return null;
  const columns = [...new Set(data.map((row) => row[column]))].map((heading) => ({ id: newId(), title: heading, cards: data.filter((row) => row[column] === heading).map((row) => newCard({ title: row[card], note: row.note ?? row.description ?? "" })) }));
  return cleanBoard({ name: title, columns });
}
