import { defineTool } from "../../core/contract";
import { PLACE_CHOICES } from "../../core/pdf-choices";

export default defineTool({
  slug: "pdf-bates",
  ref: "PDF-31",
  name: "Bates numbering",
  description: "Number every page across a set of PDFs",
  category: "pdf",
  aliases: ["bates stamp", "legal numbering", "exhibit numbers", "discovery"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "PDF files, numbered in the order of the list",
      accept: ["application/pdf"],
      run: "together",
      fields: [{ id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" }],
    },
  ],
  options: [
    { id: "prefix", type: "text", label: "Prefix", default: "", placeholder: "ABC-" },
    { id: "digits", type: "range", label: "Digits", default: 6, min: 3, max: 12 },
    { id: "start", type: "range", label: "Start number", default: 1, min: 0, max: 1000000000, typed: true },
    { id: "suffix", type: "text", label: "Suffix", default: "" },
    { id: "position", type: "choice", label: "Position", default: "bottom-right", choices: PLACE_CHOICES },
    { id: "size", type: "range", label: "Text size", default: 10, min: 6, max: 24, unit: "pt", advanced: true },
    { id: "margin", type: "range", label: "Distance from edge", default: 8, min: 2, max: 50, unit: "mm", advanced: true },
  ],
});
