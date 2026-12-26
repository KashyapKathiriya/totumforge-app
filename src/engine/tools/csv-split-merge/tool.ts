import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "csv-split-merge",
  ref: "DAT-04",
  name: "CSV splitter and merger",
  description: "Cut CSV files into parts, or join them up",
  category: "data",
  aliases: ["split csv", "merge csv", "combine csv", "append files", "csv chunks"],
  layout: "files",
  network: "none",
  limits: "Up to 50 MB together when merging",
  inputs: [{ id: "files", kind: "files", label: "CSV files", hint: "CSV or TSV files", accept: ["text/plain", ".csv", ".tsv"], run: "together" }],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "split",
      choices: [
        { value: "split", label: "Split" },
        { value: "merge", label: "Merge" },
      ],
    },
    {
      id: "by",
      type: "choice",
      label: "Split by",
      default: "rows",
      choices: [
        { value: "rows", label: "Number of rows" },
        { value: "size", label: "File size" },
        { value: "column", label: "Column value" },
      ],
      when: { option: "mode", is: ["split"] },
    },
    { id: "rows", type: "range", label: "Rows in each part", default: 1000, min: 1, max: 1000000, typed: true, when: { option: "by", is: ["rows"] } },
    {
      id: "size",
      type: "range",
      label: "Largest part",
      default: 1024,
      min: 1,
      max: 51200,
      unit: "KB",
      typed: true,
      when: { option: "by", is: ["size"] },
    },
    { id: "column", type: "text", label: "Column", default: "", placeholder: "Heading or number", when: { option: "by", is: ["column"] } },
    {
      id: "match",
      type: "choice",
      label: "Match columns by",
      default: "name",
      choices: [
        { value: "name", label: "Heading" },
        { value: "position", label: "Position" },
      ],
      when: { option: "mode", is: ["merge"] },
    },
    { id: "source", type: "switch", label: "Add a file name column", default: false, when: { option: "mode", is: ["merge"] } },
    { id: "header", type: "switch", label: "First row is a heading", default: true },
  ],
});
