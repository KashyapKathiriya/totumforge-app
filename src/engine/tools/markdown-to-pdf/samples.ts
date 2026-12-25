import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";

const pages = (wanted: number, name?: string) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
  if (pdf.getPageCount() !== wanted) throw new Error(`${pdf.getPageCount()} pages`);
  if (name && output.file.name !== name) throw new Error(output.file.name);
};

const samples: Sample[] = [
  {
    name: "sets Markdown with a table and a list",
    inputs: {
      text: "# Notes\n\nSome **bold** and *slanted* text with a [link](https://example.com).\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```",
    },
    expect: pages(1, "Notes.pdf"),
  },
  {
    name: "reads HTML",
    inputs: { text: "<h1>Hi</h1><p>There &amp; back</p><ol><li>a<ul><li>b</li></ul></li></ol><script>x()</script>" },
    expect: pages(1, "Hi.pdf"),
  },
  { name: "breaks pages on request", inputs: { text: "one\n\n\\newpage\n\ntwo" }, expect: pages(2) },
  {
    name: "flows long text over pages",
    inputs: { text: "A line of words that repeats.\n\n".repeat(120) },
    options: { size: "a5" },
    expect: (o) => {
      if (o.kind !== "file" || !/^[2-9] pages|^1\d pages/.test(o.facts[0])) throw new Error("One page");
    },
  },
  {
    name: "splits a very tall table row",
    inputs: { text: `<table><tr><td>${"word ".repeat(3000)}</td></tr></table>` },
    expect: (o) => {
      if (o.kind !== "file" || o.facts[0] === "1 page") throw new Error("One page");
    },
  },
  { name: "rejects letters the fonts lack", inputs: { text: "Hello 漢" }, error: "invalid_input" },
  { name: "rejects empty text", inputs: { text: "  " }, error: "invalid_input" },
  { name: "rejects text that shows nothing", inputs: { text: "<div></div>" }, options: { read: "html" }, error: "invalid_input" },
];
export default samples;
