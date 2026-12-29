import { getTool } from "@/bridge";

/** One part of the home page. The order in the list is the reading order, on every screen size. */
export interface Block {
  /** A part such as "tabs" or "popular", or the name of a tool that has its own panel. */
  id: string;
  /** Width in twelfths of the page. Phones always use the full width. */
  w: number;
  /** Height in pixels, for panels that hold a tool. Without it, a panel has its usual height. */
  h?: number;
}

export const COLUMNS = 12;
export const MIN_WIDTH = 4;
export const MIN_HEIGHT = 280;
export const MAX_HEIGHT = 1200;
export const HEIGHT_STEP = 40;

const SECTIONS: Record<string, string> = {
  headline: "Headline",
  tabs: "Tool tabs",
  categories: "Categories",
  popular: "Popular tools",
  why: "Why TotumForge",
  guides: "Guides",
};
export const sectionIds = Object.keys(SECTIONS);
export const blockName = (id: string) => SECTIONS[id] ?? getTool(id)?.name ?? id;
export const isTool = (id: string) => !(id in SECTIONS);
/** Text flows to its own height. Only panels with a tool can be made taller. */
export const canSetHeight = (id: string) => id === "tabs" || isTool(id);

const full = (id: string): Block => ({ id, w: COLUMNS });
/** A lean page: the tools and the categories. The other parts can be added from Arrange. */
export const DEFAULT_HOME: Block[] = ["headline", "tabs", "categories"].map(full);

const within = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));
export const fitWidth = (w: number) => within(w, MIN_WIDTH, COLUMNS);
export const fitHeight = (h: number) => within(h / 20, MIN_HEIGHT / 20, MAX_HEIGHT / 20) * 20;

/** Accepts anything, and drops parts that do not exist here. */
export function cleanHome(input: unknown): Block[] {
  if (!Array.isArray(input)) return DEFAULT_HOME;
  const seen = new Set<string>();
  return input.flatMap((item): Block[] => {
    const { id: saved, w, h } = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    // Layouts saved before had a band for each kind of job where the categories are now.
    const id = typeof saved === "string" && saved.startsWith("band-") ? "categories" : saved;
    if (typeof id !== "string" || seen.has(id) || !(Object.hasOwn(SECTIONS, id) || getTool(id))) return [];
    seen.add(id);
    const width = typeof w === "number" && Number.isFinite(w) ? fitWidth(w) : COLUMNS;
    return [{ id, w: width, ...(canSetHeight(id) && typeof h === "number" && Number.isFinite(h) ? { h: fitHeight(h) } : {}) }];
  });
}
export const isDefaultHome = (home: Block[]) =>
  home.length === DEFAULT_HOME.length && home.every((block, i) => block.id === DEFAULT_HOME[i].id && block.w === COLUMNS && !block.h);

/** Ready-made layouts, made from the user's own pinned tools. */
export const LAYOUTS: Record<string, { name: string; make: (bench: string[]) => Block[] }> = {
  showcase: { name: "Showcase", make: () => DEFAULT_HOME },
  workbench: {
    name: "Workbench",
    make: (bench) => [...bench.slice(0, 4).map((id, i) => ({ id, w: i % 3 ? 5 : 7, h: 420 })), full("tabs")],
  },
  tools: { name: "Only tools", make: (bench) => bench.map((id) => ({ id, w: 6, h: 420 })) },
};
