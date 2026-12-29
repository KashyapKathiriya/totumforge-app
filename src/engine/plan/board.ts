/** A kanban board: columns of cards. */
import Papa from "papaparse";
import { xmlText } from "../core/xml-text";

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

/** The board as a standalone picture, on white paper, with so many columns side by side. */
export function boardSvg(board: Board, across: number): string {
  const width = 280;
  const gap = 16;
  /** Card titles, broken at about 36 letters. */
  const lines = (text: string) => text.match(/.{1,36}(\s|$)|.{1,36}/g)?.map((line) => line.trim()) ?? [""];
  const tints = ["#c5d0d4", "#2f6fb5", "#177a5b", "#a66a00", "#b4453c", "#7a55a8"];
  const tall = board.columns.map((column) => 44 + column.cards.reduce((sum, card) => sum + lines(card.title).length * 18 + 22, 0) + 8);
  const rows: number[] = [];
  tall.forEach((height, i) => (rows[Math.floor(i / across)] = Math.max(rows[Math.floor(i / across)] ?? 120, height)));
  const columns = Math.min(across, board.columns.length) || 1;
  const total = columns * (width + gap) + gap;
  const height = 56 + rows.reduce((sum, row) => sum + row + gap, 0);
  const parts = board.columns.map((column, i) => {
    const x = gap + (i % across) * (width + gap);
    const y = 56 + rows.slice(0, Math.floor(i / across)).reduce((sum, row) => sum + row + gap, 0);
    let at = y + 44;
    const cards = column.cards.map((card) => {
      const words = lines(card.title);
      const h = words.length * 18 + 14;
      const out = `<rect x="${x + 10}" y="${at}" width="${width - 20}" height="${h}" rx="5" fill="#fff" stroke="#d5dee0"/><rect x="${x + 10}" y="${at}" width="4" height="${h}" fill="${tints[card.tint]}"/>${words.map((word, n) => `<text x="${x + 22}" y="${at + 20 + n * 18}">${xmlText(word)}</text>`).join("")}`;
      at += h + 8;
      return out;
    });
    return `<rect x="${x}" y="${y}" width="${width}" height="${rows[Math.floor(i / across)]}" rx="8" fill="#f3f6f6"/><text x="${x + 12}" y="${y + 28}" font-weight="700" font-size="15">${xmlText(column.title)}</text>${cards.join("")}`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${height}" font-family="system-ui, sans-serif" font-size="13" fill="#14212a"><rect width="100%" height="100%" fill="#fff"/><text x="${gap}" y="36" font-weight="700" font-size="20">${xmlText(board.name)}</text>${parts.join("")}</svg>`;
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
