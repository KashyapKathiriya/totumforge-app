import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "barcode-generator",
  ref: "DAY-03",
  name: "Barcode generator",
  description: "Make EAN, UPC, Code 128 and Data Matrix codes",
  category: "everyday",
  aliases: ["barcode", "ean", "upc", "code 128", "data matrix", "itf", "code 39"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "text", kind: "text", label: "Numbers or text", placeholder: "One barcode per line", sample: "WORKSHOP-0042", format: "plain" }],
  options: [
    {
      id: "type",
      type: "choice",
      label: "Type",
      default: "code128",
      choices: [
        { value: "code128", label: "Code 128" },
        { value: "ean13", label: "EAN-13" },
        { value: "ean8", label: "EAN-8" },
        { value: "upca", label: "UPC-A" },
        { value: "upce", label: "UPC-E" },
        { value: "itf14", label: "ITF-14" },
        { value: "code39", label: "Code 39" },
        { value: "datamatrix", label: "Data Matrix" },
      ],
    },
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "svg",
      choices: [
        { value: "svg", label: "SVG" },
        { value: "png", label: "PNG" },
      ],
    },
    { id: "scale", type: "range", label: "Scale", default: 3, min: 1, max: 10 },
    {
      id: "height",
      type: "range",
      label: "Bar height",
      default: 15,
      min: 5,
      max: 50,
      unit: "mm",
      when: { option: "type", is: ["code128", "ean13", "ean8", "upca", "upce", "itf14", "code39"] },
    },
    {
      id: "label",
      type: "switch",
      label: "Show the text underneath",
      default: true,
      when: { option: "type", is: ["code128", "ean13", "ean8", "upca", "upce", "itf14", "code39"] },
    },
  ],
});
