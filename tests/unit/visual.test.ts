import { GUIDES } from "@/visual/lib/guides";
import { defaultOptions, getTool, tools } from "@/bridge";
import { canShare, readShare, shareQuery } from "@/visual/lib/shareLink";
import { jobGroups, toolsIn } from "@/visual/lib/categories";
import { cleanHome, DEFAULT_HOME, LAYOUTS } from "@/visual/lib/layout";
import { describe, expect, test } from "vitest";
import { ACCENTS, cleanPrefs, contrast, DEFAULT_PREFS, inkOn, flowOf, LAYOUTS as SITE_LAYOUTS, LOOKS, upgradePrefs } from "@/visual/lib/prefs";
import { cleanLibrary, currentLibrary, DEFAULT_LIBRARY, importOldSettings } from "@/visual/lib/library";
import { DEFAULT_KEYS, keyProblem, readCombo, showKeys } from "@/visual/lib/keys";
import { findConversion, isNear, searchTools } from "@/visual/lib/ui";
import { moveItem } from "@/visual/lib/useDragOrder";

describe("search", () => {
  const first = (query: string) => searchTools(query)[0]?.slug;
  test.each([
    ["json", "json-formatter"],
    ["compress image", "image-compressor"],
    ["uuid", "uuid-generator"],
    ["pasword", "password-generator"],
    ["fromatter", "json-formatter"],
    ["b64", "base64-converter"],
    ["make my photo smaller", "image-compressor"],
    ["how to join pdf files", "pdf-merge"],
  ])("%s finds %s first", (query, slug) => expect(first(query)).toBe(slug));
  // Everyday queries that once found nothing, or the wrong thing.
  test.each([
    ["emi calculator", "loan-calculator"],
    ["compress image to 20kb", "image-compressor"],
    ["resize image to 50 kb", "image-compressor"],
    ["merge pfd", "pdf-merge"],
    ["image to text", "ocr-extract"],
    ["edit pdf", "pdf-annotate"],
    ["remove background", "green-screen"],
    ["youtube thumbnail", "social-image"],
    ["date difference", "date-calculator"],
    ["discount calculator", "percentage-calculator"],
  ])("%s finds %s among the first", (query, slug) => expect(searchTools(query).slice(0, 5).map((tool) => tool.slug)).toContain(slug));
  test("a shared word alone is not a match", () => expect(searchTools("kettle calculator")).toEqual([]));
  test("a size is filled in", () => {
    expect(findConversion("compress image to 20kb")).toMatchObject({ tool: { slug: "image-compressor" }, options: { by: "size", target: 20 } });
    expect(findConversion("compress pdf to 1mb")).toMatchObject({ tool: { slug: "pdf-compress" }, options: { by: "size", target: 1000 } });
    expect(findConversion("increase image size to 200kb")).toBeNull();
  });
  test("nonsense finds nothing", () => expect(searchTools("qqqqqq")).toEqual([]));
  test("one letter off or swapped is near", () => {
    expect(isNear("password", "pasword")).toBe(true);
    expect(isNear("format", "fromat")).toBe(true);
    expect(isNear("format", "fromta")).toBe(false);
  });
  test("a conversion picks the format", () => {
    expect(findConversion("png to jpg")).toMatchObject({ tool: { slug: "image-converter" }, options: { format: "jpeg" } });
    expect(findConversion("png to cake")).toBeNull();
  });
});

describe("shortcuts", () => {
  const press = (key: string, extra = {}) => readCombo({ key, code: "", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });
  test("reads what was pressed", () => {
    expect(press("k", { code: "KeyK", ctrlKey: true })).toBe("mod+k");
    expect(press("ç", { code: "KeyC", altKey: true })).toBe("alt+c");
    expect(press("?", { shiftKey: true })).toBe("?");
    expect(press("G", { shiftKey: true })).toBe("shift+g");
  });
  test("refuses keys that cannot work", () => {
    expect(keyProblem("mod+w", "copy", DEFAULT_KEYS, false)).toContain("browser");
    expect(keyProblem("alt+3", "copy", DEFAULT_KEYS, false)).toContain("bench");
    expect(keyProblem("mod+k", "copy", DEFAULT_KEYS, false)).toContain("Open search");
    expect(keyProblem("g", "copy", DEFAULT_KEYS, false)).toContain("already used");
    expect(keyProblem("mod+k", "palette", DEFAULT_KEYS, false)).toBeNull();
  });
  test("shows keys for the platform", () => {
    expect(showKeys("mod+k", true)).toBe("⌘ K");
    expect(showKeys("g h", false)).toBe("G then H");
  });
});

describe("saved settings", () => {
  test("settings from the first look keep how someone works", () => {
    const old = { version: 1, look: "", theme: "dark", density: "compact", accent: "rose", font: "Inter", radius: 12, wideRail: false };
    expect(upgradePrefs(old)).toEqual({ ...DEFAULT_PREFS, look: "", theme: "dark", density: "compact" });
    expect(upgradePrefs({ version: 1, look: "workshop" })).toEqual(DEFAULT_PREFS);
    expect(upgradePrefs({ version: 2, ...DEFAULT_PREFS, accent: "rose" })).toMatchObject({ accent: "rose" });
  });
  test("untouched corners and home page move to the new defaults, and chosen ones stay", () => {
    const full = ["headline", "tabs", "categories", "popular", "why", "guides"].map((id) => ({ id, w: 12 }));
    expect(upgradePrefs({ version: 2, radius: 7, home: full })).toMatchObject({ radius: 2, surface: "solid", home: DEFAULT_HOME });
    const kept = upgradePrefs({ version: 2, radius: 12, home: full.slice(1) });
    expect(kept.radius).toBe(12);
    expect(kept.home).toEqual(full.slice(1));
  });
  test("bad values fall back", () => {
    expect(cleanPrefs(null)).toEqual({ ...DEFAULT_PREFS, look: "" });
    expect(cleanPrefs({ radius: 900, accent: "red;}", font: "Comic", theme: 4 })).toMatchObject({
      radius: 16,
      accent: "meadow",
      font: "Hanken",
      theme: "system",
    });
  });
  test("unknown and repeated tools are dropped", () => {
    const library = cleanLibrary({
      bench: [{ slug: "json-formatter", size: "huge" }, { slug: "json-formatter" }, { slug: "gone" }],
      recent: ["gone", "word-counter"],
    });
    expect(library.bench).toEqual(["json-formatter"]);
    expect(cleanLibrary({ bench: ["pdf-merge", "gone", "pdf-merge"] }).bench).toEqual(["pdf-merge"]);
    // What is hidden keeps real tools once, drops tools that no longer exist, and defaults to nothing hidden.
    expect(cleanLibrary({ hidden: { categories: ["security", "security"], tools: ["word-counter", "gone", "word-counter"] } }).hidden).toEqual({
      categories: ["security"],
      tools: ["word-counter"],
    });
    expect(cleanLibrary({}).hidden).toEqual({ categories: [], tools: [] });
    expect(cleanLibrary({ hidden: "everything" }).hidden).toEqual({ categories: [], tools: [] });
    expect(library.recent).toEqual(["word-counter"]);
  });
  test("the old bench with every tool becomes the short one, unless it was changed", () => {
    const old = [...DEFAULT_LIBRARY.bench, "url-encoder", "base64-converter", "uuid-generator", "text-cleaner", "ocr-extract"];
    expect(cleanLibrary({ bench: old }).bench).toEqual(DEFAULT_LIBRARY.bench);
    expect(cleanLibrary({ bench: old.slice(1) }).bench).toEqual(old.slice(1));
  });

  test("favorites from the first version move to the bench", () => {
    const old: Record<string, string> = { "totumforge:favorites": '["ocr","json"]', "totumforge:recent": '["pdf"]' };
    const library = importOldSettings({ getItem: (key) => old[key] ?? null });
    expect(library.bench).toEqual(["ocr-extract", "json-formatter"]);
    expect(library.recent).toEqual(["pdf-merge"]);
    expect(importOldSettings({ getItem: () => null })).toEqual(DEFAULT_LIBRARY);
    expect(currentLibrary()).toBe(DEFAULT_LIBRARY);
  });
});

describe("colors", () => {
  test.each(Object.entries(ACCENTS))("%s is readable in both themes", (_, { light, dark }) => {
    expect(contrast(light, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark, "#17181c")).toBeGreaterThanOrEqual(4.5);
    for (const color of [light, dark]) expect(contrast(color, inkOn(color))).toBeGreaterThanOrEqual(4.5);
  });
});

test("any color gives five colors for the silk", () => {
  for (const color of flowOf("#336699")) expect(color).toMatch(/^#[\da-f]{6}$/);
  expect(new Set(flowOf("#336699")).size).toBe(5);
});

test("moving an item keeps the rest in order", () => {
  expect(moveItem([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
  expect(moveItem([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
});

describe("home layout", () => {
  test("anything saved becomes a usable layout", () => {
    expect(cleanHome(undefined)).toEqual(DEFAULT_HOME);
    expect(cleanHome([])).toEqual([]);
    expect(
      cleanHome([
        { id: "json-formatter", w: 99, h: 5 },
        { id: "json-formatter" },
        { id: "gone" },
        null,
        { id: "headline", w: 1, h: 900 },
        { id: "toString" },
      ]),
    ).toEqual([
      { id: "json-formatter", w: 12, h: 280 },
      { id: "headline", w: 4 },
    ]);
  });
  test("the old bands become the list of categories", () => {
    expect(cleanHome([{ id: "band-code" }, { id: "yours" }, { id: "band-words" }])).toEqual([{ id: "categories", w: 12 }]);
  });
  test("every developer tool is under a heading, once", () => {
    const grouped = jobGroups.developer!.flatMap((group) => group.tools);
    expect([...grouped].sort()).toEqual(toolsIn("developer").map((tool) => tool.slug).sort());
  });
  test("every ready-made layout is valid", () => {
    for (const { make } of Object.values(LAYOUTS)) {
      const blocks = make(DEFAULT_LIBRARY.bench);
      expect(cleanHome(blocks)).toEqual(blocks);
    }
  });
  test("text sizes with names become numbers", () => {
    expect(cleanPrefs({ size: "large" }).size).toBe(112);
    expect(cleanPrefs({ size: 500 }).size).toBe(150);
    expect(cleanPrefs({ font: "System" }).codeFont).toBe("System");
  });
  test("divider places outside the limits are dropped", () => {
    expect(cleanLibrary({ splits: { "json-formatter": 30, "pdf-merge": 99, gone: 40 } }).splits).toEqual({ "json-formatter": 30 });
  });
});

test("every guide is about a tool that exists, under its own address", () => {
  expect(GUIDES.filter((guide) => !getTool(guide.tool))).toEqual([]);
  expect(new Set(GUIDES.map((guide) => guide.slug)).size).toBe(GUIDES.length);
});

describe("settings in a link", () => {
  const tool = getTool("password-generator")!;
  test("only what was changed travels, and comes back the same", () => {
    const query = shareQuery(tool, { ...defaultOptions(tool), length: 40 });
    expect(query).toBe("length=40");
    expect(readShare(tool, `?${query}`)).toEqual({ length: 40 });
  });
  test("a link cannot bring what the tool does not declare, or reach a tool that uses the network", () => {
    expect(readShare(tool, "?nothing=1")).toBeNull();
    expect(readShare(getTool("model-chat")!, "?server=https%3A%2F%2Fexample.com")).toBeNull();
    for (const each of tools.filter((t) => t.network !== "none")) expect(canShare(each)).toBe(false);
  });
});

describe("power mode", () => {
  test("is off by default and survives a round trip", () => {
    expect(DEFAULT_PREFS.power).toBe(false);
    expect(cleanPrefs({ power: true }).power).toBe(true);
    expect(cleanPrefs({ power: "yes" }).power).toBe(false);
  });
  test("stays on for whoever had already made the site their own", () => {
    expect(upgradePrefs({ version: 3, theme: "dark" }).power).toBe(false);
    expect(upgradePrefs({ version: 3, sidebar: "rail" }).power).toBe(true);
    expect(upgradePrefs({ version: 3, sidebar: "rail", power: false }).power).toBe(false);
  });
});

describe("layouts", () => {
  test("an unknown layout falls back to the workspace, and a known one is kept", () => {
    expect(cleanPrefs({ layout: "nope" }).layout).toBe("spotlight");
    expect(cleanPrefs({ layout: "console" }).layout).toBe("console");
  });
  test("every layout's look exists", () => {
    for (const { look } of Object.values(SITE_LAYOUTS)) if (look) expect(LOOKS[look]).toBeDefined();
  });
});
