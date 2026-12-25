import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "number-base",
  ref: "CAL-03",
  name: "Number base converter",
  description: "Binary, octal, decimal, hex or any base",
  category: "calculate",
  aliases: ["binary", "hexadecimal", "hex to decimal", "octal", "radix", "two's complement"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "number", kind: "text", label: "Number", placeholder: "255, 0xff, 0b1010 or -42", sample: "0xC0FFEE", field: "text" }],
  options: [
    {
      id: "from",
      type: "choice",
      label: "Read as",
      default: "auto",
      choices: [
        { value: "auto", label: "By its prefix" },
        { value: "2", label: "Binary" },
        { value: "8", label: "Octal" },
        { value: "10", label: "Decimal" },
        { value: "16", label: "Hex" },
        { value: "36", label: "Base 36" },
      ],
    },
    { id: "other", type: "range", label: "Also show base", default: 36, min: 2, max: 36 },
  ],
});
