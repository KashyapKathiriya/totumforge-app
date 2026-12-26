/** Finds where words stand on a page, as fractions of the page as it is shown, measured from its top left. */
export interface Area {
  /** From 1. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Run {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
export interface View {
  width: number;
  height: number;
  convertToViewportPoint: (x: number, y: number) => number[];
}

/** Case, spacing and look-alike forms do not matter when searching. */
export const normal = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u00ad\u200b-\u200d]+/g, "");

export function boxOf(points: number[][], view: View, page: number): Area {
  const shown = points.map(([x, y]) => view.convertToViewportPoint(x, y));
  const xs = shown.map((p) => p[0] / view.width);
  const ys = shown.map((p) => p[1] / view.height);
  const [x, y] = [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys))];
  return { page, x, y, w: Math.min(1, Math.max(...xs)) - x, h: Math.min(1, Math.max(...ys)) - y };
}

/** The whole run of text, with room for tall and hanging letters. */
export function runBox({ transform: [a, b, c, d, x, y], width, height }: Run, view: View, page: number): Area {
  const along = Math.hypot(a, b) || 1;
  const up = Math.hypot(c, d) || 1;
  const size = height || up;
  const [ux, uy, vx, vy] = [a / along, b / along, c / up, d / up];
  const at = (s: number, t: number) => [x + ux * s + vx * t, y + uy * s + vy * t];
  const edge = size * 0.2;
  return boxOf([at(-edge, -size * 0.35), at(width + edge, -size * 0.35), at(width + edge, size * 1.05), at(-edge, size * 1.05)], view, page);
}

/**
 * Which runs of text hold one of the words. Exact places inside a run are not known well enough to trust,
 * so the whole run is covered. Both the order in the file and the order on the page are searched.
 */
export function matchRuns(runs: Run[], terms: string[]): { hit: Set<number>; found: Set<string> } {
  const hit = new Set<number>();
  const found = new Set<string>();
  const stored = runs.map((_, i) => i);
  const shown = [...stored].sort((i, j) => {
    const [a, b] = [runs[i].transform, runs[j].transform];
    return Math.abs(a[5] - b[5]) > 2 ? b[5] - a[5] : a[4] - b[4];
  });
  // The last way reads "Qu-" at the end of a line and "ill" below it as one word.
  for (const [order, joined] of [stored, shown].flatMap((order) => [[order, false] as const, [order, true] as const])) {
    let text = "";
    const owner: number[] = [];
    order.forEach((i, n) => {
      let part = normal(runs[i].str);
      const next = runs[order[n + 1]];
      if (joined && next && Math.abs(next.transform[5] - runs[i].transform[5]) > 2) part = part.replace(/[-\u2010\u2011]$/, "");
      text += part;
      for (let at = 0; at < part.length; at++) owner.push(i);
    });
    for (const term of terms) {
      const wanted = normal(term);
      if (!wanted) continue;
      for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + 1)) {
        found.add(term);
        for (let n = at; n < at + wanted.length; n++) hit.add(owner[n]);
      }
    }
  }
  return { hit, found };
}
