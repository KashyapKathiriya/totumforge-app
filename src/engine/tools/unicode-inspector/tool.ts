import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "unicode-inspector",
  ref: "TXT-08",
  name: "Unicode inspector",
  description: "See every character, including the hidden ones",
  category: "text",
  aliases: ["code points", "hidden characters", "invisible characters", "zero width", "look-alike letters", "normalize"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "text", kind: "text", label: "Input", placeholder: "Paste suspicious text", sample: "p\u0430ypal\u200b \u2014 caf\u00e9", format: "wrap" },
  ],
  options: [
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "all",
      choices: [
        { value: "all", label: "Every character" },
        { value: "odd", label: "Only unusual ones" },
        { value: "nfc", label: "Text in NFC" },
        { value: "nfkc", label: "Text in NFKC" },
      ],
    },
  ],
});
