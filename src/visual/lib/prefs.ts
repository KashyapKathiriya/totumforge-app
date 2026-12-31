import { cleanHome, DEFAULT_HOME, isDefaultHome, type Block } from "./layout";
import { createStore } from "./store";

/** How the app looks. Small, and needed before the first paint, so it lives in localStorage. */
export const ACCENTS = {
  meadow: {
    light: "#00705c",
    dark: "#8fb4ff",
    flow: ["#0a9f86", "#5fd08a", "#d3f05a", "#4cc4ff", "#1a55ee"],
    // Green in daylight, blue at night, so that dark mode carries no green.
    night: ["#0c2fd6", "#2a86ff", "#7ee3ff", "#0a7fb5", "#1a55ee"],
  },
  coral: { light: "#c2350f", dark: "#ff9d7d", flow: ["#e8331c", "#ff7a4a", "#ffd08f", "#ff86a6", "#b3164b"] },
  ocean: { light: "#1546dd", dark: "#8fb4ff", flow: ["#0c2fd6", "#2a86ff", "#7ee3ff", "#c9fbef", "#0a7fb5"] },
  amber: { light: "#9a4a00", dark: "#f9b13c", flow: ["#d9560b", "#f6a623", "#ffe58f", "#8fd6c4", "#12718a"] },
  rose: { light: "#be123c", dark: "#fb8da0", flow: ["#c2184b", "#ff5c8a", "#ffd0da", "#ffb27a", "#e0451f"] },
  ember: { light: "#a63a0b", dark: "#ff8a5c", flow: ["#d9481c", "#ff7a4d", "#ffc9a8", "#c9d4ff", "#7a8cff"] },
  graphite: { light: "#263038", dark: "#dfe7ea", flow: ["#4b5560", "#98a3ad", "#e6ebee", "#b9c3ca", "#2b333b"] },
};
export type AccentName = keyof typeof ACCENTS;

const SANS = "system-ui, sans-serif";
export const FONTS = {
  Hanken: `var(--font-hanken), ${SANS}`,
  Geist: `var(--font-geist), ${SANS}`,
  Manrope: `var(--font-manrope), ${SANS}`,
  Roboto: `var(--font-roboto), ${SANS}`,
  "Instrument Sans": `var(--font-instrument), ${SANS}`,
  "Space Grotesk": `var(--font-space), ${SANS}`,
  Rubik: `var(--font-rubik), ${SANS}`,
  "Fira Code": "var(--font-fira-code), ui-monospace, monospace",
  System: SANS,
};
export const CODE_FONTS = {
  "Fira Code": "var(--font-fira-code), ui-monospace, monospace",
  System: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
};

/** How the site is arranged around the tools: where navigation sits and what the home page holds. */
export const LAYOUTS = {
  classic: { name: "Classic", line: "Sidebar, top menu and an arrangeable home page", look: null },
  spotlight: { name: "Spotlight", line: "Search first, big category cards, no sidebar", look: "spotlight" },
  suite: { name: "Workspace", line: "Your files and apps first, tools one tap away", look: null },
  console: { name: "Console", line: "Explorer tree, tools in tabs and a status bar", look: "console" },
} as const;
export type LayoutName = keyof typeof LAYOUTS;

export interface Prefs {
  /** The arrangement of the whole site. */
  layout: LayoutName;
  /** The ready-made look in use, or "" after any part of it is changed. */
  look: LookName | "";
  theme: "system" | "light" | "dark";
  /** A named set of colors, or one color such as "#336699". */
  accent: AccentName | `#${string}`;
  tone: "cool" | "warm";
  /** Text size in percent. Everything else follows it. */
  size: number;
  density: "compact" | "default" | "comfortable";
  radius: number;
  /** Plain panels, or frosted ones over a soft wash of color. */
  surface: "solid" | "glass";
  font: keyof typeof FONTS;
  codeFont: keyof typeof CODE_FONTS;
  options: "left" | "top" | "right";
  /** Width of the options panel, in pixels. */
  optionsWidth: number;
  /** What is on the home page, in order, with sizes. */
  home: Block[];
  /** The sidebar: wide, icons only, or as the window allows. */
  sidebar: "auto" | "open" | "rail";
  /** Icons in several colors. */
  categoryColors: boolean;
  motion: boolean;
  /** Simple shows what most people need; power adds the fine controls, presets, pipelines and arranging. */
  power: boolean;
}

export const LOOKS = {
  silk: {
    name: "Silk",
    set: {
      theme: "system",
      accent: "meadow",
      tone: "cool",
      size: 100,
      density: "default",
      radius: 2,
      surface: "solid",
      font: "Hanken",
      options: "right",
    },
  },
  glass: {
    name: "Glass",
    set: {
      theme: "system",
      accent: "ocean",
      tone: "cool",
      size: 100,
      density: "default",
      radius: 4,
      surface: "glass",
      font: "Hanken",
      options: "right",
    },
  },
  terminal: {
    name: "Terminal",
    set: {
      theme: "dark",
      accent: "meadow",
      tone: "cool",
      size: 94,
      density: "compact",
      radius: 0,
      surface: "solid",
      font: "Fira Code",
      options: "left",
    },
  },
  paper: {
    name: "Paper",
    set: {
      theme: "light",
      accent: "coral",
      tone: "warm",
      size: 100,
      density: "comfortable",
      radius: 4,
      surface: "solid",
      font: "Manrope",
      options: "right",
    },
  },
  spotlight: {
    name: "Spotlight",
    set: {
      theme: "system",
      accent: "ember",
      tone: "warm",
      size: 100,
      density: "default",
      radius: 3,
      surface: "glass",
      font: "Instrument Sans",
      options: "right",
    },
  },
  suite: {
    name: "Suite",
    set: {
      theme: "system",
      accent: "ocean",
      tone: "cool",
      size: 100,
      density: "default",
      radius: 4,
      surface: "glass",
      font: "Roboto",
      options: "right",
    },
  },
  console: {
    name: "Console",
    set: {
      theme: "dark",
      accent: "amber",
      tone: "cool",
      size: 96,
      density: "compact",
      radius: 2,
      surface: "glass",
      font: "Space Grotesk",
      options: "right",
    },
  },
  ledger: {
    name: "Ledger",
    set: {
      theme: "light",
      accent: "graphite",
      tone: "cool",
      size: 94,
      density: "compact",
      radius: 1,
      surface: "solid",
      font: "Geist",
      options: "top",
    },
  },
} satisfies Record<string, { name: string; set: Partial<Prefs> }>;
export type LookName = keyof typeof LOOKS;

export const DEFAULT_PREFS: Prefs = {
  layout: "spotlight",
  look: "silk",
  theme: "system",
  accent: "meadow",
  tone: "cool",
  size: 100,
  density: "default",
  radius: 2,
  surface: "solid",
  font: "Hanken",
  codeFont: "Fira Code",
  options: "right",
  optionsWidth: 288,
  home: DEFAULT_HOME,
  sidebar: "auto",
  categoryColors: true,
  motion: true,
  power: false,
};
export const MAX_RADIUS = 16;
export const TEXT_SIZES = { min: 80, max: 150 };
export const OPTIONS_WIDTHS = { min: 220, max: 480 };
/** Text sizes were three names before they became a number. */
const NAMED_SIZES: Record<string, number> = { small: 94, regular: 100, large: 112 };

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const between = (value: unknown, { min, max }: { min: number; max: number }, fallback: number) => {
  const number = Number(value ?? fallback);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
};
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

/** Accepts anything, such as an imported file, and returns usable settings. */
export function cleanPrefs(input: unknown): Prefs {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const base = DEFAULT_PREFS;
  return {
    layout: oneOf(given.layout, Object.keys(LAYOUTS) as LayoutName[], base.layout),
    look: oneOf(given.look, [...(Object.keys(LOOKS) as LookName[]), ""], ""),
    theme: oneOf(given.theme, ["system", "light", "dark"], base.theme),
    accent: /^#[\da-f]{6}$/i.test(String(given.accent))
      ? (given.accent as `#${string}`)
      : oneOf(given.accent, Object.keys(ACCENTS) as AccentName[], base.accent),
    tone: oneOf(given.tone, ["cool", "warm"], base.tone),
    size: between(NAMED_SIZES[String(given.size)] ?? given.size, TEXT_SIZES, base.size),
    density: oneOf(given.density, ["compact", "default", "comfortable"], base.density),
    radius: between(given.radius, { min: 0, max: MAX_RADIUS }, base.radius),
    surface: oneOf(given.surface, ["solid", "glass"], base.surface),
    font: oneOf(given.font, Object.keys(FONTS) as (keyof typeof FONTS)[], base.font),
    codeFont: oneOf(given.codeFont, Object.keys(CODE_FONTS) as (keyof typeof CODE_FONTS)[], given.font === "System" ? "System" : base.codeFont),
    options: oneOf(given.options, ["left", "top", "right"], base.options),
    optionsWidth: between(given.optionsWidth, OPTIONS_WIDTHS, base.optionsWidth),
    home: cleanHome(given.home),
    sidebar: oneOf(given.sidebar, ["auto", "open", "rail"], base.sidebar),
    categoryColors: flag(given.categoryColors, base.categoryColors),
    motion: flag(given.motion, base.motion),
    power: flag(given.power, base.power),
  };
}

/* ---------- Contrast ---------- */

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
/** White or near-black, whichever is readable on this color. */
export const inkOn = (color: string) => (contrast(color, "#ffffff") >= 4.5 ? "#ffffff" : "#09090b");

export const accentColors = (accent: Prefs["accent"]) => (accent in ACCENTS ? ACCENTS[accent as AccentName] : { light: accent, dark: accent });

/** Moves a color toward black, or toward white when the amount is positive. */
function shade(hex: string, amount: number): string {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(amount > 0 ? value + (255 - value) * amount : value * (1 + amount))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}
/** The five colors that flow through the silk. */
export function flowOf(accent: Prefs["accent"], dark = false): string[] {
  if (!(accent in ACCENTS)) return [-0.15, 0.25, 0.75, 0.45, -0.45].map((amount) => shade(accent, amount));
  const set: { flow: string[]; night?: string[] } = ACCENTS[accent as AccentName];
  return (dark && set.night) || set.flow;
}

/** The same colors for a style sheet, which picks between light and dark itself. */
const flowStyle = (accent: Prefs["accent"]) => {
  const night = flowOf(accent, true);
  return flowOf(accent).map((day, at) => (day === night[at] ? day : `light-dark(${day}, ${night[at]})`));
};

/* ---------- Applying the look ---------- */

interface Applied {
  data: Record<string, string>;
  style: Record<string, string>;
}

export function describeLook(prefs: Prefs): Applied {
  const { light, dark } = accentColors(prefs.accent);
  return {
    data: {
      layout: prefs.layout,
      theme: prefs.theme,
      tone: prefs.tone,
      density: prefs.density,
      surface: prefs.surface,
      options: prefs.options,
      side: prefs.sidebar,
      home: isDefaultHome(prefs.home) ? "default" : "custom",
      cats: prefs.categoryColors ? "on" : "off",
      motion: prefs.motion ? "on" : "off",
      power: prefs.power ? "on" : "off",
    },
    style: {
      "--accent": `light-dark(${light}, ${dark})`,
      "--on-accent": `light-dark(${inkOn(light)}, ${inkOn(dark)})`,
      "--font-ui": FONTS[prefs.font],
      "--font-code": CODE_FONTS[prefs.codeFont],
      "font-size": `${prefs.size}%`,
      "--options-width": `${prefs.optionsWidth}px`,
      "--flow": `linear-gradient(115deg, ${flowStyle(prefs.accent).join(", ")})`,
      "--radius": `${prefs.radius}px`,
      "--radius-panel": `${prefs.radius * 2}px`,
    },
  };
}

const KEY = "totumforge:prefs";
const APPLIED = "totumforge:applied";
const VERSION = 4;

/** Runs in the page head before the first paint, so the saved look never flashes. */
export const BOOT_SCRIPT = `(function(){try{var l=JSON.parse(localStorage.getItem("${APPLIED}")),d=document.documentElement,k;if(!l)return;for(k in l.data)d.dataset[k]=l.data[k];for(k in l.style)d.style.setProperty(k,l.style[k])}catch(e){}})()`;

function apply(prefs: Prefs) {
  const root = document.documentElement;
  const look = describeLook(prefs);
  Object.assign(root.dataset, look.data);
  for (const [name, value] of Object.entries(look.style)) root.style.setProperty(name, value);
  return look;
}

export const prefs = createStore<Prefs>(DEFAULT_PREFS);

/** What version 2 had by default, which version 3 changed. */
const OLD_RADIUS = 7;
const OLD_HOME = ["headline", "tabs", "categories", "popular", "why", "guides"];

/**
 * Version 1 had another look: settings about how someone works carry over, and colors, fonts and corners start fresh.
 * Version 2 had rounder corners and a fuller home page: whoever never changed them gets the new ones.
 */
export function upgradePrefs(saved: unknown): Prefs {
  const given = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  // Version 4 made the workspace the home page. Whoever arranged the classic one keeps it.
  if (given.version === 3) {
    const next = upgradePrefs({ ...given, version: VERSION });
    return next.layout === "classic" && isDefaultHome(next.home) ? { ...next, layout: "suite" } : next;
  }
  if (given.version === VERSION) {
    const next = cleanPrefs(given);
    // Whoever already made the site their own before there were modes keeps seeing everything.
    if (typeof given.power !== "boolean") next.power = !isDefaultHome(next.home) || next.sidebar !== "auto";
    return next;
  }
  if (given.version === 2) {
    const next = cleanPrefs(given);
    const untouched = next.home.length === OLD_HOME.length && next.home.every((block, i) => block.id === OLD_HOME[i] && block.w === 12 && !block.h);
    return { ...next, radius: given.radius === OLD_RADIUS ? DEFAULT_PREFS.radius : next.radius, home: untouched ? DEFAULT_HOME : next.home };
  }
  const { theme, density, options, motion } = given;
  const kept = cleanPrefs({ theme, density, options, motion });
  const { set } = LOOKS.silk;
  return { ...kept, look: kept.theme === set.theme && kept.density === set.density && kept.options === set.options ? "silk" : "" };
}

function read(): Prefs | null {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return upgradePrefs(JSON.parse(saved));
    // Before this version, only the theme was saved.
    const theme = localStorage.getItem("totumforge:theme");
    return theme === "light" || theme === "dark" ? { ...DEFAULT_PREFS, theme } : null;
  } catch {
    return null;
  }
}

/** Loads the saved look and keeps every open tab in step. */
export function startPrefs(): () => void {
  prefs.set(read() ?? DEFAULT_PREFS);
  apply(prefs.get());
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    prefs.set(read() ?? DEFAULT_PREFS);
    apply(prefs.get());
  };
  window.addEventListener("storage", fromOtherTab);
  return () => window.removeEventListener("storage", fromOtherTab);
}

export function savePrefs(next: Prefs) {
  prefs.set(next);
  const look = apply(next);
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...next }));
    localStorage.setItem(APPLIED, JSON.stringify(look));
  } catch {
    // Private windows may refuse to save. The look still applies until the tab closes.
  }
}

const PART_OF_LOOK = new Set<keyof Prefs>(["theme", "accent", "tone", "size", "density", "radius", "surface", "font", "options"]);
export const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) =>
  savePrefs({ ...prefs.get(), [key]: value, ...(PART_OF_LOOK.has(key) ? { look: "" } : {}) });
export const setLook = (look: LookName) => savePrefs({ ...prefs.get(), ...(LOOKS[look].set as Partial<Prefs>), look });
/** A new layout brings the look made for it. The look can be changed afterwards, and the layout stays. */
export const setLayout = (layout: LayoutName) => {
  const look = LAYOUTS[layout].look;
  // No view transition here: a snapshot of a whole page with frosted panels is slow on phones, and the page rises in anyway.
  savePrefs({ ...prefs.get(), ...(look ? { ...(LOOKS[look].set as Partial<Prefs>), look } : {}), layout });
};

export const isDark = (theme: Prefs["theme"]) => (theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark");
/** Light and dark trade places in a circle that grows from where the person clicked. */
export const toggleTheme = () => reveal(() => setPref("theme", isDark(prefs.get().theme) ? "light" : "dark"), "theme");
/** Power mode: what was hidden comes in gently, so the change is easy to see. */
export const togglePower = () => {
  const power = !prefs.get().power;
  document.documentElement.dataset.powerChanging = "";
  setPref("power", power);
  setTimeout(() => delete document.documentElement.dataset.powerChanging, 700);
  return power;
};
/** Runs a change of look inside a view transition when motion is welcome. */
export function reveal(change: () => void, kind: "theme") {
  const calm = !prefs.get().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !document.startViewTransition) return change();
  const root = document.documentElement;
  root.dataset.transition = kind;
  root.style.setProperty("--reveal-x", `${lastPointer.x}px`);
  root.style.setProperty("--reveal-y", `${lastPointer.y}px`);
  const transition = document.startViewTransition(change);
  void transition.finished.finally(() => delete root.dataset.transition);
}
const lastPointer = { x: 0, y: 0 };
if (typeof window !== "undefined") {
  lastPointer.x = window.innerWidth - 80;
  window.addEventListener("pointerdown", (event) => Object.assign(lastPointer, { x: event.clientX, y: event.clientY }), {
    capture: true,
    passive: true,
  });
}
