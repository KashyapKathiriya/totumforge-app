/** Sizes, templates and where each line of text goes. */
export interface Platform {
  width: number;
  height: number;
  /** Space to keep clear, where apps lay their own buttons or crop: top, right, bottom, left. */
  safe: [number, number, number, number];
}

const even = (width: number, height: number): Platform => {
  const m = Math.round(Math.min(width, height) * 0.08);
  return { width, height, safe: [m, m, m, m] };
};

export const PLATFORMS: Record<string, Platform> = {
  link: even(1200, 630),
  square: even(1080, 1080),
  portrait: even(1080, 1350),
  // Stories cover the top and bottom with the account name and the reply box.
  story: { width: 1080, height: 1920, safe: [250, 90, 340, 90] },
  x: even(1600, 900),
  youtube: even(1280, 720),
  // A YouTube banner shows only its middle 1546 × 423 on every device.
  banner: { width: 2560, height: 1440, safe: [509, 507, 508, 507] },
  linkedin: even(1584, 396),
  pinterest: even(1000, 1500),
};

export interface Line {
  text: string;
  x: number;
  y: number;
  size: number;
  bold: boolean;
  color: "text" | "accent";
  anchor: "start" | "middle";
}
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: "accent";
}
export type Measure = (text: string, size: number, bold: boolean) => number;

/** A guess at the width of sans-serif text, for when nothing can measure it. */
export const guess: Measure = (text, size, bold) =>
  [...text].reduce(
    (sum, c) =>
      sum +
      (/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/.test(c)
        ? 1
        : /[ilI.,:;'|!]/.test(c)
          ? 0.3
          : /[MW@]/.test(c)
            ? 0.9
            : /[A-Z]/.test(c)
              ? 0.68
              : c === " "
                ? 0.28
                : 0.55),
    0,
  ) *
  size *
  (bold ? 1.06 : 1);

/** Lines no wider than `width`. Words longer than a line are cut. */
function wrap(text: string, width: number, fits: (t: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (fits(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    while (fits(word) > width && [...word].length > 1) {
      const chars = [...word];
      let cut = chars.length - 1;
      while (cut > 1 && fits(chars.slice(0, cut).join("")) > width) cut--;
      lines.push(chars.slice(0, cut).join(""));
      word = chars.slice(cut).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

export interface Words {
  title: string;
  subtitle: string;
  footer: string;
}

export function compose(platform: Platform, template: string, words: Words, measure: Measure) {
  const { width, height, safe } = platform;
  const [top, right, bottom, left] = safe;
  const rects: Rect[] = [];
  const unit = Math.min(width, height);
  let x0 = left;
  if (template === "bar") {
    rects.push({ x: left, y: top, width: Math.round(unit * 0.018), height: height - top - bottom, color: "accent" });
    x0 += Math.round(unit * 0.06);
  }
  const room = { width: width - right - x0, height: height - top - bottom };
  if (template === "band") {
    const band = Math.round(unit * 0.03);
    rects.push({ x: 0, y: height - band, width, height: band, color: "accent" });
  }
  const centered = template === "center";
  const footerSize = Math.round(unit * 0.038);

  let size = unit * 0.115;
  let blocks: { lines: string[]; size: number; bold: boolean }[] = [];
  let tall = 0;
  // The type shrinks until everything fits in the safe area.
  for (; ; size *= 0.93) {
    blocks = [
      { lines: wrap(words.title, room.width, (t) => measure(t, size, true)), size, bold: true },
      { lines: wrap(words.subtitle, room.width, (t) => measure(t, size * 0.48, false)), size: size * 0.48, bold: false },
    ].filter((b) => b.lines.length);
    tall = blocks.reduce((sum, b) => sum + b.lines.length * b.size * 1.18, 0) + (blocks.length - 1) * size * 0.4;
    if (tall <= room.height - (words.footer ? footerSize * 2.2 : 0) || size < 12) break;
  }
  const x = centered ? x0 + room.width / 2 : x0;
  const anchor = centered ? ("middle" as const) : ("start" as const);
  let y = top + (room.height - (words.footer ? footerSize * 2.2 : 0) - tall) / 2;
  if (template === "bottom" || template === "band") y = height - bottom - tall - (words.footer ? footerSize * 2.2 : 0);
  const lines: Line[] = [];
  blocks.forEach((block, i) => {
    if (i) y += size * 0.4;
    for (const text of block.lines) {
      lines.push({ text, x, y: y + block.size * 0.92, size: block.size, bold: block.bold, color: "text", anchor });
      y += block.size * 1.18;
    }
  });
  if (words.footer) {
    const fitted = Math.min(footerSize, (footerSize * room.width) / Math.max(1, measure(words.footer, footerSize, true)));
    lines.push({ text: words.footer, x, y: height - bottom - fitted * 0.25, size: fitted, bold: true, color: "accent", anchor });
  }
  return { lines, rects };
}
