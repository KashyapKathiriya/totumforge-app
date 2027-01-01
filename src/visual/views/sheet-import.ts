import { init, Model } from "@ironcalc/workbook";
import { MOST_CELLS, readRows } from "@/bridge/sheet";

let loading: Promise<unknown> | null = null;
/** Loads the engine once. Loaded twice at the same time, workbooks made by the first could not be used. */
export const ready = () =>
  (loading ??= init().catch((problem: unknown) => {
    loading = null;
    throw problem;
  }));

const MOST_BYTES = 10 * 1024 * 1024;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const blank = (name = "Untitled") => new Model(name, "en", zone(), "en");

export function fill(model: Model, rows: string[][]) {
  // One calculation at the end, not one per cell.
  model.pauseEvaluation();
  rows.forEach((row, r) => row.forEach((cell, c) => cell !== "" && model.setUserInput(0, r + 1, c + 1, cell)));
  model.resumeEvaluation();
  model.evaluate();
}

/** The words in the cells, so that search can find a workbook by them. Only the first rows of each sheet are read. */
export function words(model: Model): string {
  const found: string[] = [];
  model.getWorksheetsProperties().forEach((_, sheet) => {
    for (let row = 1; row <= 500; row++) {
      const last = Math.min(model.getLastNonEmptyInRowBeforeColumn(sheet, row, 16_385) ?? 0, 50);
      for (let column = 1; column <= last; column++) found.push(model.getFormattedCellValue(sheet, row, column));
    }
  });
  return found.filter(Boolean).join(" ").slice(0, 100_000);
}

/** An .xlsx, .csv or .tsv file as the content of a new workbook. Throws a message for the person. */
export async function readWorkbook(file: File) {
  if (file.size > MOST_BYTES) throw new Error("That file is over 10 MB, which is more than this screen handles.");
  await ready();
  const name = file.name.replace(/\.[^.]+$/, "") || "Untitled";
  let model: Model;
  let rows: string[][] | null = [];
  try {
    if (/\.xlsx$/i.test(file.name)) model = Model.fromXlsx(new Uint8Array(await file.arrayBuffer()), name, "en", zone(), "en");
    else {
      rows = readRows(await file.text(), file.name);
      model = blank(name);
      if (rows) fill(model, rows);
    }
  } catch {
    throw new Error("That file could not be read. Try an .xlsx, .csv or .tsv file.");
  }
  if (!rows) throw new Error(`That table has over ${MOST_CELLS.toLocaleString()} cells, which is more than this screen handles.`);
  return { name, content: { name, bytes: model.toBytes(), text: words(model) } };
}
