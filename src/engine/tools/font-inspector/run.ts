import { ToolError, type EngineFile, type RecordOutput, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { count } from "../../core/text";
import { axes, characters, features, names, openFont } from "./font";

const BLOCKS: [string, number, number][] = [
  ["Basic Latin", 0x20, 0x7e],
  ["Latin-1", 0xa0, 0xff],
  ["Latin Extended", 0x100, 0x24f],
  ["Greek", 0x370, 0x3ff],
  ["Cyrillic", 0x400, 0x4ff],
  ["Armenian", 0x530, 0x58f],
  ["Hebrew", 0x590, 0x5ff],
  ["Arabic", 0x600, 0x6ff],
  ["Devanagari", 0x900, 0x97f],
  ["Thai", 0xe00, 0xe7f],
  ["Georgian", 0x10a0, 0x10ff],
  ["Punctuation", 0x2000, 0x206f],
  ["Currency", 0x20a0, 0x20cf],
  ["Arrows", 0x2190, 0x21ff],
  ["Math symbols", 0x2200, 0x22ff],
  ["Box drawing", 0x2500, 0x257f],
  ["Kana", 0x3040, 0x30ff],
  ["Chinese characters", 0x4e00, 0x9fff],
  ["Hangul", 0xac00, 0xd7a3],
  ["Private use", 0xe000, 0xf8ff],
  ["Emoji and pictographs", 0x1f300, 0x1faff],
];
const FEATURES: Record<string, string> = {
  liga: "ligatures",
  kern: "kerning",
  smcp: "small capitals",
  onum: "old-style figures",
  lnum: "lining figures",
  tnum: "tabular figures",
  pnum: "proportional figures",
  frac: "fractions",
  zero: "slashed zero",
  salt: "alternates",
  calt: "contextual alternates",
  dlig: "extra ligatures",
  sups: "superscripts",
  subs: "subscripts",
  case: "capital-friendly marks",
};
const MOST = 30 * 1024 * 1024;
const short = (text: string) => (text.length > 600 ? `${text.slice(0, 600)}…` : text);

export const run: RunTool = async (inputs) => {
  const given = (inputs.font ?? "") as string | EngineFile;
  let bytes: Uint8Array;
  const tooLarge = () => new ToolError("too_large", "This file is over 30 MB.", { fix: "Open a smaller font." });
  if (typeof given === "string") {
    const text = given.replace(/^\s*data:[^,]*,/, "").replace(/\s/g, "");
    if (!text) throw new ToolError("invalid_input", "There is no font yet.", { fix: "Open a TTF, OTF or WOFF file." });
    if (text.length > MOST * 1.4) throw tooLarge();
    try {
      bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    } catch {
      throw new ToolError("invalid_input", "This text is not a font.", { fix: "Open a font file, or paste one as Base64." });
    }
  } else {
    if (given.blob.size > MOST) throw tooLarge();
    bytes = new Uint8Array(await given.blob.arrayBuffer());
  }

  try {
    const font = openFont(bytes);
    const text = names(font);
    const { tables } = font;
    const rows: RecordOutput["rows"] = [];
    const add = (label: string, value: string | number | undefined, note?: string) => {
      if (value !== undefined && value !== "") rows.push({ label, value: String(value), ...(note ? { note } : {}) });
    };

    add("Family", text.get(16) ?? text.get(1));
    add("Style", text.get(17) ?? text.get(2));
    add("Full name", text.get(4));
    add("Version", text.get(5));
    add("Format", font.fontsInFile > 1 ? `${font.format}, showing font 1 of ${font.fontsInFile}` : font.format);
    add("Outlines", font.outlines);
    const color = ["COLR", "CBDT", "sbix", "SVG "].filter((name) => tables.has(name));
    add("Color glyphs", color.join(", "));
    const glyphs = tables.get("maxp")?.getUint16(4);
    add("Glyphs", glyphs?.toLocaleString("en"));

    const ranges = characters(font);
    const inside = (from: number, to: number) => ranges.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from) + 1), 0);
    const total = inside(0, 0x10ffff);
    add("Characters", total.toLocaleString("en"));
    for (const [name, from, to] of BLOCKS) {
      const have = inside(from, to);
      if (have) add(`· ${name}`, `${have.toLocaleString("en")} of ${(to - from + 1).toLocaleString("en")}`);
    }
    add(
      "Features",
      features(font)
        .map((f) => (FEATURES[f] ? `${f} (${FEATURES[f]})` : f))
        .join(", "),
    );

    const variable = axes(font);
    for (const axis of variable.axes) add(`Axis ${axis.tag}`, `${axis.min} to ${axis.max}, default ${axis.normal}`, text.get(axis.name));
    add(
      "Named styles",
      variable.instances
        .map((id) => text.get(id))
        .filter(Boolean)
        .join(", "),
    );

    const head = tables.get("head");
    const hhea = tables.get("hhea");
    const os2 = tables.get("OS/2");
    const post = tables.get("post");
    add("Units per em", head?.getUint16(18));
    add("Ascender", hhea?.getInt16(4));
    add("Descender", hhea?.getInt16(6));
    add("Line gap", hhea?.getInt16(8));
    if (os2) {
      add("Weight class", os2.getUint16(4));
      add("Width class", os2.getUint16(6), "5 is normal");
      if (os2.getUint16(0) >= 2 && os2.byteLength >= 90) {
        add("x-height", os2.getInt16(86));
        add("Cap height", os2.getInt16(88));
      }
      const use = os2.getUint16(8);
      add(
        "Embedding",
        use & 2 ? "Not allowed" : use & 4 ? "Preview and print only" : use & 8 ? "Editing allowed" : "Installable",
        "What the file says, not a license",
      );
    }
    if (post) {
      add("Italic angle", `${post.getInt32(4) / 65536}°`);
      add("Monospaced", post.getUint32(12) ? "Yes" : "No");
    }
    add("Designer", text.get(9));
    add("Maker", text.get(8));
    add("Copyright", short(text.get(0) ?? ""));
    add("License", short(text.get(13) ?? "Not stated in the file"));
    add("License link", text.get(14));

    return { kind: "record", rows, facts: [count(glyphs ?? 0, "glyph"), formatBytes(bytes.length)] };
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError("invalid_input", "This font is damaged or cut off.", { fix: "Download or export the font again.", details: String(error) });
  }
};
