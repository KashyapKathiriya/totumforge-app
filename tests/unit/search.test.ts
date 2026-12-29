import { describe, expect, test } from "vitest";
import { searchTools } from "@/visual/lib/ui";

/** What people type, and the tool that should come first. */
const WANTED: [string, string][] = [
  ["png to jpg", "png-to-jpg"],
  ["jpeg to png", "jpg-to-png"],
  ["docx to pdf", "word-to-pdf"],
  ["word to pdf", "word-to-pdf"],
  ["pdf to word", "pdf-to-word"],
  ["excel to json", "excel-to-json"],
  ["xlsx to csv", "excel-to-csv"],
  ["csv to excel", "csv-to-excel"],
  ["heic to jpg", "heic-converter"],
  ["srt to vtt", "srt-to-vtt"],
  ["md to html", "markdown-to-html"],
  ["convert anything", "convert-anything"],
  ["merge pdf", "pdf-merge"],
  ["merge pfd", "pdf-merge"],
  ["emi calculator", "loan-calculator"],
  ["compress image to 20kb", "image-compressor"],
  ["json formatter", "json-formatter"],
  ["file converter", "convert-anything"],
];

describe("search with every conversion in the catalogue", () => {
  test.each(WANTED)("%s", (query, slug) => {
    expect(searchTools(query).slice(0, 3).map((tool) => tool.slug)).toContain(slug);
  });
  test("is quick enough to run on every key", () => {
    const started = performance.now();
    for (const [query] of WANTED) searchTools(query);
    expect((performance.now() - started) / WANTED.length).toBeLessThan(50);
  });
});
