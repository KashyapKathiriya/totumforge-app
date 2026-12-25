import Papa from "papaparse";

/** Spaced repetition after SM-2: each good answer pushes the card further away. */
export interface Card {
  front: string;
  back: string;
  /** Days between the last two reviews. */
  interval: number;
  /** How fast the interval grows. */
  ease: number;
  /** When it is due, in milliseconds. 0 means never seen. */
  due: number;
}
export type Grade = "again" | "hard" | "good" | "easy";

export const DAY = 86_400_000;
const AGAIN_AFTER = 60_000;
export const MAX_CARDS = 5000;

export const newCard = (front: string, back: string): Card => ({ front, back, interval: 0, ease: 2.5, due: 0 });

/** The days until the card comes back after this answer. 0 means in a minute. */
export function nextInterval({ interval, ease }: Card, grade: Grade): number {
  if (grade === "again") return 0;
  if (!interval) return grade === "easy" ? 4 : 1;
  const factor = grade === "hard" ? 1.2 : grade === "easy" ? ease * 1.3 : ease;
  return Math.min(3650, Math.max(interval + 1, Math.round(interval * factor)));
}

export function review(card: Card, grade: Grade, now: number): Card {
  const change = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 }[grade];
  const interval = nextInterval(card, grade);
  return { ...card, interval, ease: Math.max(1.3, card.ease + change), due: now + (interval ? interval * DAY : AGAIN_AFTER) };
}

/** Cards to study now: the ones seen before first, the longest waiting at the front. */
export const dueCards = (cards: Card[], now: number) =>
  cards.filter((card) => card.due <= now).sort((a, b) => Number(!a.due) - Number(!b.due) || a.due - b.due);

/** Two columns, front and back, split by commas, tabs or semicolons. */
export function readCards(text: string): Card[] {
  const first = text.trim().split("\n", 1)[0];
  const delimiter = ["\t", ";", ","].find((mark) => first.includes(mark)) ?? ",";
  const rows = Papa.parse<string[]>(text.trim(), { delimiter, skipEmptyLines: "greedy" }).data;
  if (rows.length && /^(front|question|term)$/i.test(rows[0][0]?.trim())) rows.shift();
  return rows
    .map(([front = "", ...back]) => newCard(front.trim(), back.join(delimiter).trim()))
    .filter((card) => card.front && card.back)
    .slice(0, MAX_CARDS);
}

export const writeCards = (cards: Card[]) =>
  Papa.unparse([["front", "back"], ...cards.map((card) => [card.front, card.back])], { newline: "\n", escapeFormulae: true });
