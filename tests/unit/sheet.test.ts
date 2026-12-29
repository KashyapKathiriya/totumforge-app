import { describe, expect, it } from "vitest";
import { readRows, writeCsv } from "@/engine/sheet/rows";

describe("spreadsheet tables", () => {
  it("reads commas and tabs, and drops the empty end", () => {
    expect(readRows('\uFEFFa,"b, c"\n1,2\n\n', "x.csv")).toEqual([["a", "b, c"], ["1", "2"]]);
    expect(readRows("a,b\tc", "x.tsv")).toEqual([["a,b", "c"]]);
  });
  it("does not let a value become a formula in another program", () => {
    expect(writeCsv([["=1+1", "@x", "-5", "-1,200.50", "-cmd"]])).toBe("'=1+1,'@x,-5,\"-1,200.50\",'-cmd\r\n");
  });
});
