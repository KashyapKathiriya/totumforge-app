export interface Box {
  name: string;
  size: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * The squarified treemap of Bruls, Huizing and van Wijk: rows are filled while that keeps the boxes
 * close to square. Items must be sorted from large to small.
 */
export function squarify(items: { name: string; size: number }[], width: number, height: number): Box[] {
  const total = items.reduce((sum, item) => sum + item.size, 0);
  const out: Box[] = [];
  if (!total) return out;
  const scale = (width * height) / total;
  let [x, y, w, h] = [0, 0, width, height];
  let row: { name: string; size: number }[] = [];
  const worst = (list: typeof row, side: number) => {
    const sum = list.reduce((s, i) => s + i.size * scale, 0);
    return Math.max((side * side * list[0].size * scale) / (sum * sum), (sum * sum) / (side * side * list[list.length - 1].size * scale));
  };
  const place = () => {
    const sum = row.reduce((s, i) => s + i.size * scale, 0);
    const across = w >= h;
    const thick = sum / (across ? h : w);
    let at = across ? y : x;
    for (const item of row) {
      const long = (item.size * scale) / thick;
      out.push({ ...item, x: across ? x : at, y: across ? at : y, w: across ? thick : long, h: across ? long : thick });
      at += long;
    }
    if (across) [x, w] = [x + thick, w - thick];
    else [y, h] = [y + thick, h - thick];
    row = [];
  };
  for (const item of items) {
    if (item.size <= 0) continue;
    const side = Math.min(w, h);
    if (row.length && worst([...row, item], side) > worst(row, side)) place();
    row.push(item);
  }
  if (row.length) place();
  return out;
}
