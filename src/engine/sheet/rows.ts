/** Moving plain tables in and out of a workbook. The workbook itself is IronCalc's, which the screen holds. */
import Papa from "papaparse";

export const MOST_CELLS = 200_000;

/** Null when there are more cells than the screen stays quick with. */
export function readRows(text: string, name: string): string[][] | null {
  const { data } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { delimiter: /\.tsv$/i.test(name) ? "\t" : "", skipEmptyLines: false });
  while (data.length && data.at(-1)!.every((cell) => cell === "")) data.pop();
  return data.reduce((sum, row) => sum + row.length, 0) > MOST_CELLS ? null : data;
}

/** A spreadsheet program runs a cell that starts like a formula. A value from the sheet must stay a value. */
const harmless = (cell: string) => (/^[=+@\t\r]/.test(cell) || (cell.startsWith("-") && Number.isNaN(Number(cell.replace(/[,%$€£₹\s]/g, "")))) ? `'${cell}` : cell);

export function writeCsv(rows: string[][]): string {
  return `${Papa.unparse(rows.map((row) => row.map(harmless)))}\r\n`;
}
