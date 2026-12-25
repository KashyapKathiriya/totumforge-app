import { ToolError } from "../../core/contract";

export interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Sheet {
  width: number;
  height: number;
  /** In the order given. */
  boxes: Box[];
}

/** Puts pictures in rows, tallest first, and tries several row widths to find the smallest sheet. */
export function packBoxes(sizes: { name: string; width: number; height: number }[], padding: number, layout: string): Sheet {
  const widest = Math.max(...sizes.map((s) => s.width));
  const attempt = (limit: number): Sheet => {
    const order = sizes.map((_, i) => i);
    if (layout === "compact") order.sort((a, b) => sizes[b].height - sizes[a].height || sizes[b].width - sizes[a].width || a - b);
    const boxes: Box[] = [];
    let x = 0;
    let y = 0;
    let row = 0;
    let width = 0;
    for (const i of order) {
      const size = sizes[i];
      if (x && x + size.width > limit) {
        y += row + padding;
        x = row = 0;
      }
      boxes[i] = { ...size, x, y };
      width = Math.max(width, x + size.width);
      x += size.width + padding;
      row = Math.max(row, size.height);
    }
    return { width, height: y + row, boxes };
  };
  const across = sizes.reduce((sum, s) => sum + s.width + padding, -padding);
  if (layout === "row") return attempt(Infinity);
  if (layout === "column") return attempt(0);
  const area = sizes.reduce((sum, s) => sum + (s.width + padding) * (s.height + padding), 0);
  let best: Sheet | null = null;
  const score = (s: Sheet) => s.width * s.height * (1 + Math.abs(Math.log(s.width / s.height)) * 0.05);
  for (let i = 0; i <= 40; i++) {
    const limit = Math.min(across, Math.max(widest, Math.round(Math.sqrt(area) * (0.7 + i * 0.05))));
    const sheet = attempt(limit);
    if (!best || score(sheet) < score(best)) best = sheet;
  }
  return best!;
}

/** File names as CSS class names, each used once. */
export function spriteNames(files: string[]): string[] {
  const used = new Set<string>();
  return files.map((file) => {
    let base =
      file
        .replace(/\.[^.]+$/, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_-]+/gu, "-")
        .replace(/^-+|-+$/g, "") || "sprite";
    if (/^\d/.test(base)) base = `n${base}`;
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}-${n}`;
    used.add(name);
    return name;
  });
}

export function sheetCss(sheet: Sheet, image: string): string {
  const rules = sheet.boxes.map(
    (b) =>
      `.sprite-${b.name} {\n  width: ${b.width}px;\n  height: ${b.height}px;\n  background-position: ${b.x ? `-${b.x}px` : "0"} ${b.y ? `-${b.y}px` : "0"};\n}`,
  );
  return `.sprite {\n  display: inline-block;\n  background-image: url("${image}");\n  background-repeat: no-repeat;\n}\n\n${rules.join("\n\n")}\n`;
}

/** The "hash" layout that many game engines read. */
export function sheetJson(sheet: Sheet, image: string): string {
  const frames = Object.fromEntries(sheet.boxes.map((b) => [b.name, { frame: { x: b.x, y: b.y, w: b.width, h: b.height } }]));
  return JSON.stringify({ frames, meta: { image, size: { w: sheet.width, h: sheet.height } } }, null, 2) + "\n";
}

const badMap = (why: string) =>
  new ToolError("invalid_input", `The JSON map cannot be used: ${why}.`, { fix: 'It needs "frames" with x, y, w and h for each sprite.' });

/** Reads frames given as an object by name, or as a list with "filename". */
export function readMap(text: string): Box[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw badMap("it is not valid JSON");
  }
  const frames = (data as { frames?: unknown } | null)?.frames;
  if (!frames || typeof frames !== "object") throw badMap('there is no "frames"');
  const entries: [string, unknown][] = Array.isArray(frames)
    ? frames.map((f, i) => [String((f as { filename?: unknown })?.filename ?? `sprite-${i + 1}`), f])
    : Object.entries(frames);
  if (!entries.length) throw badMap("it lists no sprites");
  return entries.map(([name, value]) => {
    const f = (value as { frame?: Record<string, unknown> })?.frame;
    const [x, y, width, height] = [f?.x, f?.y, f?.w, f?.h].map(Number);
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width < 1 || height < 1) throw badMap(`"${name}" has no usable frame`);
    return { name, x, y, width, height };
  });
}

/** Splits a sheet into equal cells, left to right and top to bottom. */
export function gridBoxes(width: number, height: number, cellWidth: number, cellHeight: number, padding: number): Box[] {
  const across = Math.floor((width + padding) / (cellWidth + padding));
  const down = Math.floor((height + padding) / (cellHeight + padding));
  if (!across || !down)
    throw new ToolError("invalid_input", `A ${cellWidth} × ${cellHeight} cell does not fit in the sheet.`, {
      fix: `The sheet is ${width} × ${height} pixels.`,
    });
  if (across * down > 2000) throw new ToolError("too_large", `${across * down} cells are too many.`, { fix: "Use larger cells, up to 2000 in all." });
  return Array.from({ length: across * down }, (_, i) => ({
    name: `sprite-${i + 1}`,
    x: (i % across) * (cellWidth + padding),
    y: Math.floor(i / across) * (cellHeight + padding),
    width: cellWidth,
    height: cellHeight,
  }));
}

/** The boxes around each group of touching pixels that are not see-through, in reading order. */
export function findSprites(data: ArrayLike<number>, width: number, height: number): Box[] {
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const found: { x: number; y: number; right: number; bottom: number }[] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4 + 3] < 8) continue;
    let [left, top, right, bottom] = [width, height, 0, 0];
    let size = 1;
    stack[0] = start;
    seen[start] = 1;
    while (size) {
      const i = stack[--size];
      const x = i % width;
      const y = (i - x) / width;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
          const next = i + dy * width + dx;
          if (!seen[next] && data[next * 4 + 3] >= 8) {
            seen[next] = 1;
            stack[size++] = next;
          }
        }
    }
    found.push({ x: left, y: top, right: right + 1, bottom: bottom + 1 });
    if (found.length > 2000) throw new ToolError("too_large", "There are over 2000 separate shapes.", { fix: "Cut the sheet by cell size instead." });
  }
  // Parts whose boxes overlap belong to one sprite.
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < found.length; i++)
      for (let j = found.length - 1; j > i; j--) {
        const [a, b] = [found[i], found[j]];
        if (a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom) {
          found[i] = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) };
          found.splice(j, 1);
          merged = true;
        }
      }
  }
  // Sprites that share some height count as one row.
  found.sort((a, b) => a.y - b.y);
  const rows: (typeof found)[] = [];
  let end = -1;
  for (const box of found) {
    if (box.y >= end) rows.push([]);
    rows[rows.length - 1].push(box);
    end = Math.max(end, box.bottom);
  }
  return rows
    .flatMap((row) => row.sort((a, b) => a.x - b.x))
    .map((b, i) => ({ name: `sprite-${i + 1}`, x: b.x, y: b.y, width: b.right - b.x, height: b.bottom - b.y }));
}
