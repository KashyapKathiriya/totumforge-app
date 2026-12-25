/** Picks a small set of colors for a picture (median cut) and finds the nearest one for each pixel. */
export type Rgb = [number, number, number];

interface Entry {
  color: Rgb;
  count: number;
}

/** `frames` hold RGBA pixels. Pixels that are more than half see-through are not counted. */
export function buildPalette(frames: ArrayLike<number>[], max: number): Rgb[] {
  const total = frames.reduce((sum, data) => sum + data.length / 4, 0);
  // A sample of very large input is enough to choose from.
  const step = Math.max(1, Math.floor(total / 2_000_000)) * 4;
  const exact = new Map<number, number>();
  for (const data of frames)
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      exact.set(key, (exact.get(key) ?? 0) + 1);
      if (exact.size > max) break;
    }
  // Few enough colors are kept exactly as they are.
  if (exact.size <= max) return [...exact.keys()].map((key) => [key >> 16, (key >> 8) & 255, key & 255]);

  const bins = new Map<number, { r: number; g: number; b: number; count: number }>();
  for (const data of frames)
    for (let i = 0; i < data.length; i += step) {
      if (data[i + 3] < 128) continue;
      const key = ((data[i] >> 2) << 12) | ((data[i + 1] >> 2) << 6) | (data[i + 2] >> 2);
      let bin = bins.get(key);
      if (!bin) bins.set(key, (bin = { r: 0, g: 0, b: 0, count: 0 }));
      bin.r += data[i];
      bin.g += data[i + 1];
      bin.b += data[i + 2];
      bin.count++;
    }
  const entries: Entry[] = [...bins.values()].map((b) => ({ color: [b.r / b.count, b.g / b.count, b.b / b.count], count: b.count }));

  const measure = (list: Entry[]) => {
    let channel = 0;
    let range = -1;
    for (let c = 0; c < 3; c++) {
      let low = 255;
      let high = 0;
      for (const { color } of list) {
        if (color[c] < low) low = color[c];
        if (color[c] > high) high = color[c];
      }
      if (high - low > range) [channel, range] = [c, high - low];
    }
    const count = list.reduce((sum, e) => sum + e.count, 0);
    return { list, channel, count, score: list.length > 1 ? range * Math.sqrt(count) : -1 };
  };
  const boxes = [measure(entries)];
  while (boxes.length < max) {
    let pick = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[pick].score) pick = i;
    const box = boxes[pick];
    if (box.score <= 0) break;
    const sorted = box.list.sort((a, b) => a.color[box.channel] - b.color[box.channel]);
    let half = 0;
    let at = 0;
    while (at < sorted.length - 1 && half + sorted[at].count <= box.count / 2) half += sorted[at++].count;
    at = Math.max(1, at);
    boxes.splice(pick, 1, measure(sorted.slice(0, at)), measure(sorted.slice(at)));
  }
  return boxes.map(({ list, count }) => {
    const sum = [0, 0, 0];
    for (const e of list) for (let c = 0; c < 3; c++) sum[c] += e.color[c] * e.count;
    return sum.map((v) => Math.round(v / count)) as Rgb;
  });
}

/** Gives the index of the closest palette color. Answers are remembered. */
export function nearestColor(palette: Rgb[]): (r: number, g: number, b: number) => number {
  const known = new Map<number, number>();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let found = known.get(key);
    if (found === undefined) {
      let best = Infinity;
      found = 0;
      for (let i = 0; i < palette.length; i++) {
        const [pr, pg, pb] = palette[i];
        // Eyes notice green most and blue least.
        const distance = 3 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 2 * (b - pb) ** 2;
        if (distance < best) [best, found] = [distance, i];
      }
      known.set(key, found);
    }
    return found;
  };
}
