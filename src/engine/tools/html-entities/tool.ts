import { defineTool } from "../../core/contract";

const only = (...is: string[]) => ({ option: "mode", is });

export default defineTool({
  slug: "html-entities",
  ref: "DEV-17",
  name: "HTML entity converter",
  description: "Escape text for HTML, or turn entities back into characters",
  category: "developer",
  aliases: ["html escape", "html encode", "html decode", "unescape", "amp", "nbsp"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste text or HTML entities",
      sample: '<p class="note">Fish & chips — 3 < 5 © 2026</p>',
      format: "code",
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "encode",
      choices: [
        { value: "encode", label: "Encode" },
        { value: "decode", label: "Decode" },
      ],
    },
    {
      id: "which",
      type: "choice",
      label: "Encode",
      default: "needed",
      choices: [
        { value: "needed", label: "Only < > & \" '" },
        { value: "symbols", label: "Also every non-ASCII character" },
      ],
      when: only("encode"),
    },
    {
      id: "form",
      type: "choice",
      label: "Write as",
      default: "named",
      choices: [
        { value: "named", label: "Names" },
        { value: "decimal", label: "Decimal" },
        { value: "hex", label: "Hex" },
      ],
      when: only("encode"),
    },
  ],
});
