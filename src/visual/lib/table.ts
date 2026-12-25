/** Filtering, sorting and paging for tables that are too long to show at once. */
export const PAGE_SIZE = 100;

export interface Sort {
  column: number;
  down: boolean;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const compare = (a: string, b: string) => {
  const [x, y] = [Number(a), Number(b)];
  return a.trim() && b.trim() && !Number.isNaN(x) && !Number.isNaN(y) ? x - y : collator.compare(a, b);
};

/** Keeps the rows that hold the text, then sorts them. Empty cells always come last. */
export function viewRows(rows: string[][], filter: string, sort: Sort | null): string[][] {
  const needle = filter.trim().toLowerCase();
  const kept = needle ? rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(needle))) : rows;
  if (!sort) return kept;
  const { column, down } = sort;
  return kept.toSorted((a, b) => {
    const [x, y] = [a[column], b[column]];
    if (!x || !y) return Number(!x) - Number(!y);
    return down ? compare(y, x) : compare(x, y);
  });
}

/** The rows of one page. A page past the end becomes the last one. */
export function pageOf<T>(rows: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(0, page), pages - 1);
  return { at, pages, first: at * size, shown: rows.slice(at * size, (at + 1) * size) };
}
