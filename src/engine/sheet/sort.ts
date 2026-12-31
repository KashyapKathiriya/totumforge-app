/** Sorting and filtering rows of a workbook. The workbook is reached only through `Grid`, which IronCalc's model fits. */
export interface Grid {
  getSelectedView(): { row: number; column: number; range: ArrayLike<number> };
  setSelectedCell(row: number, column: number): void;
  setSelectedRange(startRow: number, startColumn: number, endRow: number, endColumn: number): void;
  copyToClipboard(): unknown;
  pasteFromClipboard(sheet: number, range: never, data: never, cut: boolean): void;
  getFormattedCellValue(sheet: number, row: number, column: number): string;
  getLastNonEmptyInRowBeforeColumn(sheet: number, row: number, column: number): number | undefined;
  getMergedCells(sheet: number): unknown[];
  getRowHeight(sheet: number, row: number): number;
  setRowsHidden(sheet: number, start: number, end: number, hidden: boolean): void;
  deleteRows(sheet: number, row: number, count: number): void;
  evaluate(): void;
}

/** Sorting this many rows stays quick. */
export const MOST_SORTED = 5_000;

const asNumber = (text: string) => {
  const plain = text.replace(/[,%$€£₹\s]/g, "");
  return plain !== "" && Number.isFinite(Number(plain)) ? Number(plain) : null;
};

/** Where each row comes from, in its new order: numbers, then words, and empty cells last either way. */
export function sortOrder(values: string[], descending = false): number[] {
  const rank = (value: string) => (value.trim() === "" ? 2 : asNumber(value) === null ? 1 : 0);
  return values
    .map((_, index) => index)
    .sort((a, b) => {
      const [x, y] = [values[a]!, values[b]!];
      const [p, q] = [rank(x), rank(y)];
      if (p === 2 || q === 2) return p - q;
      const by = p !== q ? p - q : p === 0 ? asNumber(x)! - asNumber(y)! : x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" });
      return descending ? -by : by;
    });
}

/** The last row with something in it, looking no further than what can be sorted. */
export function lastRow(grid: Grid, sheet: number): number {
  let last = 1;
  for (let row = 1; row <= MOST_SORTED + 1; row++) if (grid.getLastNonEmptyInRowBeforeColumn(sheet, row, 16_385)) last = row;
  return last;
}

export function widthOf(grid: Grid, sheet: number, from: number, to: number): number {
  let width = 1;
  for (let row = from; row <= to; row++) width = Math.max(width, grid.getLastNonEmptyInRowBeforeColumn(sheet, row, 16_385) ?? 0);
  return width;
}

/**
 * Sorts whole rows `from` to `to` of the open sheet by one column. Rows are copied as the grid copies them, so
 * formulas keep pointing at their own row and styles travel along, while ranges that cover the rows stay as they are.
 * The rows are first set aside below everything else, then brought back in order.
 */
export function sortRows(grid: Grid, sheet: number, from: number, to: number, column: number, descending = false) {
  if (to <= from) return;
  if (to - from + 1 > MOST_SORTED) throw new Error(`Sorting works on up to ${MOST_SORTED.toLocaleString("en")} rows at a time.`);
  if (grid.getMergedCells(sheet).length) throw new Error("This sheet has merged cells. Unmerge them before sorting.");
  const rows = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (rows.some((row) => grid.getRowHeight(sheet, row) === 0)) throw new Error("Show all rows before sorting.");

  const order = sortOrder(
    rows.map((row) => grid.getFormattedCellValue(sheet, row, column)),
    descending,
  );
  if (order.every((source, i) => source === i)) return;

  const view = grid.getSelectedView();
  const width = widthOf(grid, sheet, from, to);
  const aside = Math.max(lastRow(grid, sheet), to) + 2;
  const copy = (source: number, target: number) => {
    grid.setSelectedCell(source, 1);
    grid.setSelectedRange(source, 1, source, width);
    const clip = grid.copyToClipboard() as { range: never; data: never };
    grid.setSelectedCell(target, 1);
    grid.pasteFromClipboard(sheet, clip.range, clip.data, false);
  };
  rows.forEach((row, i) => copy(row, aside + i));
  order.forEach((source, i) => copy(aside + source, from + i));
  grid.deleteRows(sheet, aside, rows.length);
  grid.setSelectedCell(view.row, view.column);
  grid.evaluate();
}

/** The different values in a column, as they show, for choosing which rows to see. */
export function valuesIn(grid: Grid, sheet: number, from: number, to: number, column: number): string[] {
  const found = new Set<string>();
  for (let row = from; row <= to; row++) found.add(grid.getFormattedCellValue(sheet, row, column));
  const list = [...found];
  return sortOrder(list).map((i) => list[i]!);
}

/** Shows the rows whose value is wanted and hides the rest. */
export function filterRows(grid: Grid, sheet: number, from: number, to: number, column: number, wanted: ReadonlySet<string>) {
  for (let row = from; row <= to; row++) grid.setRowsHidden(sheet, row, row, !wanted.has(grid.getFormattedCellValue(sheet, row, column)));
}
