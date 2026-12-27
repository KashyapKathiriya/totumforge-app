import { describe, expect, it } from "vitest";
import { lineCount, partBefore, partFrom, tooLongToEdit, tooLongToWrap, type Part } from "@/visual/lib/bigText";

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

describe("parts of a long text", () => {
  const texts = ["a\n".repeat(5000), "a".repeat(200_000) + "\n\nend", ("word ".repeat(100) + "\n").repeat(500), "one", "", "\n".repeat(4001)];
  it("follow each other and leave nothing out, forwards and back", () => {
    for (const text of texts) {
      const forward: Part[] = [partFrom(text, 0)];
      while (forward.at(-1)!.end < text.length) forward.push(partFrom(text, forward.at(-1)!.end + 1));
      expect(forward.map(({ start, end }) => text.slice(start, end)).join("\n")).toBe(text);
      let at = forward.at(-1)!;
      let seen = text.slice(at.start, at.end);
      while (at.start > 0) {
        at = partBefore(text, at.start);
        seen = `${text.slice(at.start, at.end)}\n${seen}`;
      }
      expect(seen).toBe(text);
    }
  });
});
