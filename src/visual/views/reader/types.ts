export interface Span {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
  strike?: boolean;
}
export type Block =
  | { type: "heading"; level: number; spans: Span[] }
  | { type: "paragraph"; spans: Span[]; quote: number }
  | { type: "item"; spans: Span[]; depth: number; marker: string }
  | { type: "code"; text: string }
  | { type: "table"; rows: Span[][][] }
  | { type: "image"; src: string; alt: string }
  | { type: "rule" }
  | { type: "page" };
export interface Chapter {
  title: string;
  blocks: Block[];
  text: string;
  markdown: string;
}
export interface Book {
  details: [string, string][];
  cover: string;
  chapters: Chapter[];
}
