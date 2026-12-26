import { describe, expect, it } from "vitest";
import { lineCount, tooLongToEdit, tooLongToWrap } from "@/visual/lib/bigText";

describe("text too long for a box", () => {
  it("counts lines", () => {
    expect([lineCount(""), lineCount("a"), lineCount("a\nb\n")]).toEqual([1, 1, 3]);
  });
  it("is kept out by its lines or by its length", () => {
    expect(tooLongToEdit("a\n".repeat(9_999))).toBe(false);
    expect(tooLongToEdit("a\n".repeat(10_000))).toBe(true);
    expect(tooLongToEdit("a".repeat(1_000_001))).toBe(true);
    expect(tooLongToWrap("a".repeat(100_001))).toBe(true);
  });
});
