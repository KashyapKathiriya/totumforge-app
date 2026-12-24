import { describe, expect, test } from "vitest";
import { sniffBytes, sniffFile } from "@/engine/core/files";
import { findJsonError, losesPrecision, parseJson } from "@/engine/core/json";
import { parsePages } from "@/engine/core/ranges";
import { detectText, parseCommand } from "@/engine/detect";

describe("JSON errors", () => {
  test.each([
    ['{\n  "a": 1,\n}', 2, 9],
    ['{"a" 1}', 1, 6],
    ["{'a': 1}", 1, 2],
    ['{"a": undefined}', 1, 7],
    ["[1, 2", 1, 6],
    ['{"a": "x}', 1, 7],
    ["[01]", 1, 2],
    ["[1] x", 1, 5],
    ['["\\q"]', 1, 3],
  ])("%j breaks at line %i, column %i", (source, line, column) => {
    expect(() => parseJson(source)).toThrow(`line ${line}, column ${column}.`);
    expect(findJsonError(source).fix).not.toBe("");
  });

  test("notices ids that are too long to keep", () => {
    expect(losesPrecision('{"id": 12345678901234567890}')).toBe(true);
    expect(losesPrecision('{"id": "12345678901234567890", "n": 1234567890123456}')).toBe(false);
  });
});

test("page ranges", () => {
  expect(parsePages("", 3, "a.pdf")).toEqual([0, 1, 2]);
  expect(parsePages("2-3, 1", 3, "a.pdf")).toEqual([1, 2, 0]);
  expect(parsePages("-2; 3-", 4, "a.pdf")).toEqual([0, 1, 2, 3]);
  expect(parsePages("3–1", 3, "a.pdf")).toEqual([2, 1, 0]);
  for (const bad of ["0", "4", "a", "-", "1--2"]) expect(() => parsePages(bad, 3, "a.pdf")).toThrow("not a page range");
});

test("file types come from the content", async () => {
  const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
  expect(sniffBytes(bytes("RIFF1234WEBPVP8 "))).toBe("image/webp");
  expect(sniffBytes(bytes("\0\0\0\x20ftypavif"))).toBe("image/avif");
  expect(sniffBytes(bytes("\0\0\0\x20ftypheic"))).toBe("image/heic");
  expect(await sniffFile(new Blob(["héllo"]))).toBe("text/plain");
  expect(await sniffFile(new Blob(['<svg xmlns="x"/>']))).toBe("image/svg+xml");
  expect(await sniffFile(new Blob([bytes("\xff\x00\x01")]))).toBe("application/octet-stream");
});

test("suggests the right tool first", () => {
  const first = (text: string) => detectText(text)[0]?.slug;
  expect(first('{"a": 1}')).toBe("json-formatter");
  expect(first('{"a": 1,}')).toBe("json-formatter");
  expect(first("TWVhc3VyZSB0d2ljZQ==")).toBe("base64-converter");
  expect(first("https://example.com/a?b=c")).toBe("url-encoder");
  expect(first("ash\noak\nash")).toBe("text-cleaner");
  expect(first("A plain sentence.")).toBe("word-counter");
  expect(detectText("  ")).toEqual([]);
});

test("reads one-line commands", () => {
  expect(parseCommand("b64 hello there")).toMatchObject({ slug: "base64-converter", inputs: { text: "hello there" }, options: { mode: "encode" } });
  expect(parseCommand("uuid v7")).toMatchObject({ slug: "uuid-generator", options: { version: "7", count: 1 } });
  expect(parseCommand("password 32")).toMatchObject({ slug: "password-generator", options: { length: 32, count: 1 } });
  expect(parseCommand("b64")).toBeNull();
  expect(parseCommand("merge")).toBeNull();
});

test("an extra comma is named as the problem", () => {
  for (const source of ['{"a":1,,"b":2}', "[1,,2]"]) expect(findJsonError(source).fix).toContain("one comma too many");
});
