/** A slide deck: what each slide holds, and where it goes on a 960 by 540 slide. The screen and the files share this. */
import type { Block } from "../core/html-blocks";

export const WIDTH = 960;
export const HEIGHT = 540;
export const MOST_SLIDES = 300;
const MOST_TEXT = 5000;
const MOST_PICTURE = 4 * 1024 * 1024;

export const LAYOUTS = [
  { id: "title", name: "Title" },
  { id: "content", name: "Title and points" },
  { id: "two", name: "Two columns" },
  { id: "picture", name: "Points and picture" },
  { id: "section", name: "Section break" },
  { id: "quote", name: "Quote" },
  { id: "photo", name: "Full picture" },
] as const;
export type Layout = (typeof LAYOUTS)[number]["id"];

export const THEMES = [
  { id: "paper", name: "Paper", bg: "#ffffff", ink: "#14212a", soft: "#5b6b73", accent: "#00705c", font: "sans" },
  { id: "ink", name: "Ink", bg: "#101217", ink: "#f4f5f7", soft: "#a9adb7", accent: "#8fb4ff", font: "sans" },
  { id: "forest", name: "Forest", bg: "#12251f", ink: "#f1f6f2", soft: "#a9c2b6", accent: "#d3f05a", font: "sans" },
  { id: "cream", name: "Cream", bg: "#f8f3e8", ink: "#2c2419", soft: "#75664f", accent: "#a84300", font: "serif" },
  { id: "plum", name: "Plum", bg: "#2a1836", ink: "#f7eefb", soft: "#c3a9d0", accent: "#ff9f7a", font: "serif" },
] as const;
export type Theme = (typeof THEMES)[number];
export type ThemeId = Theme["id"];

/** A text box or shape the person placed themselves, on top of the layout. */
export interface Box {
  id: string;
  shape: "text" | "rect" | "ellipse";
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}
export const MOST_BOXES = 40;
export const MIN_BOX = 24;

/** A box's size and place, kept on the slide. */
export function fitBox<T extends Pick<Box, "x" | "y" | "width" | "height">>(box: T): T {
  const within = (value: number, low: number, high: number) => Math.round(Math.max(low, Math.min(high, Number.isFinite(value) ? value : low)));
  const width = within(box.width, MIN_BOX, WIDTH);
  const height = within(box.height, MIN_BOX, HEIGHT);
  return { ...box, width, height, x: within(box.x, 0, WIDTH - width), y: within(box.y, 0, HEIGHT - height) };
}

/** How a box's words are set, in the terms of a layout's place, so that the screen and the file agree. */
export const boxPlace = (box: Box): Place => ({
  part: "body",
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  size: 22,
  align: box.shape === "text" ? "left" : "center",
  anchor: box.shape === "text" ? "top" : "middle",
  color: "ink",
  hint: box.shape === "text" ? "Text box" : "Shape",
});

export interface Slide {
  id: string;
  layout: Layout;
  title: string;
  /** One point or paragraph to a line. A tab at the start sets a point in. */
  body: string;
  /** The right hand column. */
  aside: string;
  notes: string;
  /** A PNG or JPEG data URL, with its size in pixels. */
  picture?: { src: string; width: number; height: number };
  boxes?: Box[];
}
export interface Deck {
  name: string;
  theme: ThemeId;
  slides: Slide[];
}

export const newSlide = (layout: Layout = "content", part: Partial<Slide> = {}): Slide => ({ id: `s${Math.random().toString(36).slice(2, 9)}`, layout, title: "", body: "", aside: "", notes: "", ...part });
export const themeOf = (deck: Deck): Theme => THEMES.find((one) => one.id === deck.theme) ?? THEMES[0];

/** Checks data from outside, such as a saved file. Null when it is no deck. */
export function cleanDeck(value: unknown): Deck | null {
  const from = value as Partial<Deck> | null;
  if (!from || !Array.isArray(from.slides) || !from.slides.length) return null;
  const words = (text: unknown) => (typeof text === "string" ? text.slice(0, MOST_TEXT) : "");
  const ids = new Set<string>();
  const slides = from.slides.slice(0, MOST_SLIDES).map((slide) => {
    const clean = newSlide(LAYOUTS.some((one) => one.id === slide?.layout) ? slide.layout : "content", { title: words(slide?.title), body: words(slide?.body), aside: words(slide?.aside), notes: words(slide?.notes) });
    if (typeof slide?.id === "string" && !ids.has(slide.id)) clean.id = slide.id;
    ids.add(clean.id);
    const picture = slide?.picture;
    // Only pictures held in the file itself, so that opening a deck never reaches another site.
    if (picture && typeof picture.src === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(picture.src) && picture.src.length <= MOST_PICTURE && picture.width > 0 && picture.height > 0)
      clean.picture = { src: picture.src, width: Number(picture.width), height: Number(picture.height) };
    if (Array.isArray(slide?.boxes)) {
      const boxes = slide.boxes
        .filter((box) => box && ["text", "rect", "ellipse"].includes(box.shape))
        .slice(0, MOST_BOXES)
        .map((box, i) => fitBox({ id: typeof box.id === "string" ? box.id : `b${i}`, shape: box.shape, x: Number(box.x), y: Number(box.y), width: Number(box.width), height: Number(box.height), text: words(box.text) }));
      if (boxes.length) clean.boxes = boxes;
    }
    return clean;
  });
  return { name: words(from.name).slice(0, 120) || "Untitled", theme: THEMES.some((one) => one.id === from.theme) ? from.theme! : "paper", slides };
}

export type Part = "title" | "body" | "aside" | "picture";
export interface Place {
  part: Part;
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  align: "left" | "center";
  anchor: "top" | "middle" | "bottom";
  color: "ink" | "soft" | "accent";
  bold?: boolean;
  bullets?: boolean;
  hint: string;
}

const place = (part: Part, x: number, y: number, width: number, height: number, size: number, more: Partial<Place> = {}): Place => ({
  part,
  x,
  y,
  width,
  height,
  size,
  align: "left",
  anchor: "top",
  color: "ink",
  hint: part === "title" ? "Title" : "Text",
  ...more,
});
const heading = () => place("title", 56, 40, 848, 84, 38, { bold: true, anchor: "bottom" });

export const PLACES: Record<Layout, Place[]> = {
  title: [
    place("title", 80, 150, 800, 160, 56, { bold: true, align: "center", anchor: "bottom" }),
    place("body", 80, 340, 800, 90, 24, { align: "center", color: "soft", hint: "Subtitle" }),
  ],
  content: [heading(), place("body", 56, 156, 848, 344, 26, { bullets: true, hint: "One point to a line" })],
  two: [heading(), place("body", 56, 156, 408, 344, 22, { bullets: true, hint: "Left column" }), place("aside", 496, 156, 408, 344, 22, { bullets: true, hint: "Right column" })],
  picture: [heading(), place("body", 56, 156, 408, 344, 22, { bullets: true, hint: "One point to a line" }), place("picture", 496, 156, 408, 344, 18, { hint: "Picture" })],
  section: [
    place("title", 80, 150, 800, 170, 48, { bold: true, anchor: "bottom", color: "accent" }),
    place("body", 80, 340, 800, 90, 22, { color: "soft", hint: "What comes next" }),
  ],
  quote: [
    place("body", 100, 100, 760, 280, 36, { align: "center", anchor: "middle", hint: "The quote" }),
    place("title", 100, 400, 760, 60, 22, { align: "center", color: "accent", hint: "Who said it" }),
  ],
  photo: [place("picture", 0, 0, 960, 450, 18, { hint: "Picture" }), place("title", 56, 464, 848, 56, 28, { bold: true, anchor: "middle", hint: "Caption" })],
};

export const LINE = 1.25;

export interface Point {
  text: string;
  depth: number;
}
export const points = (text: string): Point[] =>
  text
    .replace(/\s+$/, "")
    .split("\n")
    .map((line) => {
      const [, tabs, words] = /^([\t ]*)(.*)$/.exec(line)!;
      return { text: words, depth: Math.min(4, Math.floor(tabs.replace(/\t/g, "  ").length / 2)) };
    });

/** The size at which the words fit their place, never larger than the layout's. An estimate from the width of an average letter. */
export function fitSize(text: string, at: Place): number {
  for (let size = at.size; size > 10; size -= 1) {
    const rows = points(text).reduce((sum, point) => {
      const room = at.width - (at.bullets ? (point.depth + 1) * size * 1.1 : 0) - 8;
      return sum + Math.max(1, Math.ceil((point.text.length * size * (at.bold ? 0.56 : 0.5)) / room));
    }, 0);
    if (rows * size * LINE + (at.bullets ? rows * size * 0.3 : 0) <= at.height) return size;
  }
  return 10;
}

/** Slides from a read document or presentation: a new one at each top heading and page break. */
export function fromBlocks(blocks: Block[], name: string): Deck {
  const slides: Slide[] = [];
  let slide: Slide | null = null;
  const open = (part: Partial<Slide> = {}) => slides.push((slide = newSlide("content", part)));
  const add = (line: string) => {
    if (!slide) open();
    // A full slide goes on to another with the same title.
    else if (slide.body.split("\n").length >= 9) open({ title: slide.title });
    slide!.body += `${slide!.body ? "\n" : ""}${line}`;
  };
  const words = (spans: { text: string }[]) => spans.map((span) => span.text).join("").replace(/\s*\n\s*/g, " ");
  for (const block of blocks) {
    if (block.type === "page") slide = null;
    else if (block.type === "heading" && block.level <= 2) {
      const at = slide as Slide | null;
      if (at && !at.title) at.title = words(block.spans);
      else open({ title: words(block.spans) });
    } else if (block.type === "heading" || block.type === "paragraph") add(words(block.spans));
    else if (block.type === "item") add(`${"\t".repeat(block.depth)}${words(block.spans)}`);
    else if (block.type === "code") block.text.split("\n").forEach(add);
    else if (block.type === "table") block.rows.forEach((row) => add(row.map(words).join("  |  ")));
    else if (block.type === "image" && /^data:image\/(png|jpeg);base64,/.test(block.src)) {
      if (!slide || (slide as Slide).picture) open();
      // The screen measures it when it first shows it.
      slide!.picture = { src: block.src, width: 4, height: 3 };
    }
  }
  for (const one of slides) {
    if (one.picture) one.layout = one.body ? "picture" : "photo";
    else if (!one.body) one.layout = one === slides[0] ? "title" : "section";
  }
  return cleanDeck({ name, theme: "paper", slides: slides.length ? slides : [newSlide("title", { title: name })] })!;
}
