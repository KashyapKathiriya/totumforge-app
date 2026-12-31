/** What a reader keeps about each book: where it was left, its bookmarks and highlights. No DOM. */

export interface Mark {
  chapter: number;
  block: number;
  /** Characters into the block's text. */
  start: number;
  end: number;
  text: string;
  color: string;
  note: string;
}
export interface Bookmark {
  chapter: number;
  /** How far down the chapter, 0 to 1. */
  at: number;
}
export interface Reading {
  title: string;
  author: string;
  /** A small picture, or empty. */
  cover: string;
  chapter: number;
  at: number;
  /** Of the whole book, 0 to 1. */
  progress: number;
  bookmarks: Bookmark[];
  highlights: Mark[];
}
export interface Look {
  theme: "auto" | "paper" | "sepia" | "night" | "black";
  /** Text size in pixels. */
  size: number;
  font: "serif" | "book" | "sans";
  /** Line height as a multiple of the size. */
  leading: number;
  margins: "narrow" | "normal" | "wide";
  /** Turn pages like a book, or scroll like a web page. */
  mode: "paged" | "scroll";
  justify: boolean;
}
export interface Shelf {
  look: Look;
  books: Record<string, Reading>;
}

export const COLORS = ["yellow", "green", "blue"] as const;
export const THEMES = ["auto", "paper", "sepia", "night", "black"] as const;
export const FONTS = ["serif", "book", "sans"] as const;
export const MARGINS = ["narrow", "normal", "wide"] as const;
export const SIZE = { min: 14, max: 32 } as const;
export const LEADING = { min: 1.3, max: 2, step: 0.05 } as const;
export const defaultLook = (): Look => ({ theme: "auto", size: 19, font: "serif", leading: 1.65, margins: "normal", mode: "paged", justify: false });

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const whole = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
const part = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);
const words = (value: unknown, most = 500) => (typeof value === "string" ? value.slice(0, most) : "");

export const newReading = (): Reading => ({ title: "", author: "", cover: "", chapter: 0, at: 0, progress: 0, bookmarks: [], highlights: [] });

export function cleanShelf(value: unknown): Shelf {
  const raw = record(value);
  const look = record(raw.look);
  return {
    look: {
      theme: THEMES.find((t) => t === look.theme) ?? "auto",
      size: Math.min(SIZE.max, Math.max(SIZE.min, whole(look.size) || 19)),
      font: FONTS.find((f) => f === look.font) ?? "serif",
      leading: typeof look.leading === "number" && Number.isFinite(look.leading) ? Math.round(Math.min(LEADING.max, Math.max(LEADING.min, look.leading)) * 100) / 100 : 1.65,
      margins: MARGINS.find((m) => m === look.margins) ?? "normal",
      mode: look.mode === "scroll" ? "scroll" : "paged",
      justify: look.justify === true,
    },
    books: Object.fromEntries(
      Object.entries(record(raw.books)).map(([id, saved]) => {
        const book = record(saved);
        const cover = words(book.cover, 200_000);
        return [
          id,
          {
            title: words(book.title),
            author: words(book.author),
            cover: cover.startsWith("data:image/") ? cover : "",
            chapter: whole(book.chapter),
            at: part(book.at),
            progress: part(book.progress),
            bookmarks: (Array.isArray(book.bookmarks) ? book.bookmarks : []).slice(0, 500).map((b) => ({ chapter: whole(record(b).chapter), at: part(record(b).at) })),
            highlights: (Array.isArray(book.highlights) ? book.highlights : []).slice(0, 2000).flatMap((h) => {
              const mark = record(h);
              const [start, end] = [whole(mark.start), whole(mark.end)];
              if (end <= start) return [];
              return [{ chapter: whole(mark.chapter), block: whole(mark.block), start, end, text: words(mark.text, 2000), color: COLORS.find((c) => c === mark.color) ?? "yellow", note: words(mark.note, 2000) }];
            }),
          },
        ];
      }),
    ),
  };
}

/** Adds a highlight. One that it overlaps in the same block is replaced, so that marks never stack. */
export const addMark = (marks: Mark[], mark: Mark) =>
  [...marks.filter((m) => m.chapter !== mark.chapter || m.block !== mark.block || m.end <= mark.start || m.start >= mark.end), mark].sort((a, b) => a.chapter - b.chapter || a.block - b.block || a.start - b.start);

/** Runs of text cut where highlights begin and end, so that each piece is either marked or not. */
export function markSpans<S extends { text: string }>(spans: S[], marks: Mark[]): (S & { mark?: Mark })[] {
  const out: (S & { mark?: Mark })[] = [];
  let at = 0;
  for (const span of spans) {
    const end = at + span.text.length;
    const cuts = [at, ...marks.flatMap((m) => [m.start, m.end]).filter((n) => n > at && n < end), end].sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const [from, to] = [cuts[i]!, cuts[i + 1]!];
      if (to > from) out.push({ ...span, text: span.text.slice(from - at, to - at), mark: marks.find((m) => m.start <= from && m.end >= to) });
    }
    at = end;
  }
  return out;
}

/** How far through the book a place is, counting each chapter by how much it holds. */
export function progressOf(sizes: number[], chapter: number, at: number) {
  const total = sizes.reduce((sum, n) => sum + n, 0);
  if (!total) return 0;
  return part((sizes.slice(0, chapter).reduce((sum, n) => sum + n, 0) + (sizes[chapter] ?? 0) * at) / total);
}

/** The inverse of progressOf: which chapter, and how far into it, a point in the whole book falls. */
export function placeAt(sizes: number[], progress: number) {
  const total = sizes.reduce((sum, n) => sum + n, 0);
  if (!total || !sizes.length) return { chapter: 0, at: 0 };
  let left = part(progress) * total;
  for (let chapter = 0; chapter < sizes.length; chapter++) {
    const size = sizes[chapter]!;
    if (left <= size || chapter === sizes.length - 1) return { chapter, at: size ? part(left / size) : 0 };
    left -= size;
  }
  return { chapter: sizes.length - 1, at: 1 };
}

/** The page a place falls on, counting from 0, when a chapter is cut into pages. */
export const pageOf = (at: number, pages: number) => (pages <= 1 ? 0 : Math.min(pages - 1, Math.max(0, Math.round(part(at) * (pages - 1)))));
/** The place that a page starts at. */
export const atOfPage = (page: number, pages: number) => (pages <= 1 ? 0 : part(page / (pages - 1)));

/** Minutes left in the rest of a stretch of text, at an ordinary reading pace. */
export const minutesLeft = (characters: number, at: number, perMinute = 1100) => Math.max(0, Math.ceil((characters * (1 - part(at))) / perMinute));

/** Where a character offset falls in a chapter, 0 to 1. */
export const atOfOffset = (offset: number, length: number) => (length ? part(offset / length) : 0);
