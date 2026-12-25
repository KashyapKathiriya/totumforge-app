import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "base-encoder",
  ref: "DEV-19",
  name: "Base-N encoder",
  description: "Write text as hex, binary, Base32, Base58 and more",
  category: "developer",
  aliases: ["base32", "base58", "base62", "base85", "ascii85", "text to hex", "text to binary"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "text", kind: "text", label: "Input", placeholder: "Paste text", sample: "Measure twice \ud83d\udccf", format: "wrap" }],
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
      id: "base",
      type: "choice",
      label: "Base",
      default: "hex",
      choices: [
        { value: "hex", label: "Hex" },
        { value: "binary", label: "Binary" },
        { value: "base32", label: "Base32" },
        { value: "base58", label: "Base58" },
        { value: "base62", label: "Base62" },
        { value: "base85", label: "Ascii85" },
      ],
    },
  ],
});
