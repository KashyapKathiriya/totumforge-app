import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { filterRows, sortOrder, sortRows, valuesIn } from "@/engine/sheet/sort";

const dir = join(dirname(createRequire(import.meta.url).resolve("@ironcalc/wasm/package.json")));
let wasm: typeof import("@ironcalc/wasm");
beforeAll(async () => {
  wasm = await import("@ironcalc/wasm");
  wasm.initSync({ module: readFileSync(join(dir, "wasm_bg.wasm")) });
});

function budget() {
  const model = new wasm.Model("t", "en", "UTC", "en");
  [
    ["Item", "Planned", "Spent", "Left"],
    ["Rent", "1200", "1200", "=B2-C2"],
    ["Food", "400", "352.5", "=B3-C3"],
    ["Travel", "150", "186", "=B4-C4"],
    ["Total", "=SUM(B2:B4)", "=SUM(C2:C4)", "=SUM(D2:D4)"],
  ].forEach((row, r) => row.forEach((cell, c) => model.setUserInput(0, r + 1, c + 1, cell)));
  return model;
}
const column = (model: ReturnType<typeof budget>, at: number) => [1, 2, 3, 4, 5, 6].map((row) => model.getCellContent(0, row, at));

describe("sorting and filtering a sheet", () => {
  it("puts numbers first, then words, with empty cells last both ways", () => {
    const values = ["pear", "", "10", "Apple", "9"];
    expect(sortOrder(values).map((i) => values[i])).toEqual(["9", "10", "Apple", "pear", ""]);
    expect(sortOrder(values, true).map((i) => values[i])).toEqual(["pear", "Apple", "10", "9", ""]);
  });
  it("moves whole rows, keeping each formula on its row and totals over the same rows", () => {
    const model = budget();
    sortRows(model, 0, 2, 4, 2);
    expect(column(model, 1)).toEqual(["Item", "Travel", "Food", "Rent", "Total", ""]);
    expect(column(model, 4)).toEqual(["Left", "=B2-C2", "=B3-C3", "=B4-C4", "=SUM(D2:D4)", ""]);
    expect(column(model, 2)[4]).toBe("=SUM(B2:B4)");
    expect(model.getFormattedCellValue(0, 2, 4)).toBe("-36");
  });
  it("hides the rows that were not asked for", () => {
    const model = budget();
    expect(valuesIn(model, 0, 2, 4, 1)).toEqual(["Food", "Rent", "Travel"]);
    filterRows(model, 0, 2, 4, 1, new Set(["Food"]));
    expect([2, 3, 4].map((row) => model.getRowHeight(0, row) === 0)).toEqual([true, false, true]);
    expect(() => sortRows(model, 0, 2, 4, 2)).toThrow("Show all rows");
  });
});
