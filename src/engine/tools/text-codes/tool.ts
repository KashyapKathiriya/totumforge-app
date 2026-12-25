import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-codes",
  ref: "TXT-20",
  name: "Morse, NATO and ciphers",
  description: "Morse, NATO alphabet, ROT13 and more",
  category: "text",
  aliases: ["morse code", "nato alphabet", "phonetic", "rot13", "caesar cipher", "atbash", "upside down", "reverse text"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "text", kind: "text", label: "Input", placeholder: "Type a message", sample: "Meet at the bench", format: "wrap" }],
  options: [
    {
      id: "code",
      type: "choice",
      label: "Code",
      default: "morse",
      choices: [
        { value: "morse", label: "Morse" },
        { value: "nato", label: "NATO alphabet" },
        { value: "caesar", label: "Caesar shift" },
        { value: "atbash", label: "Atbash" },
        { value: "flip", label: "Upside down" },
        { value: "reverse", label: "Backwards" },
      ],
    },
    {
      id: "mode",
      type: "choice",
      label: "Direction",
      default: "encode",
      choices: [
        { value: "encode", label: "Encode" },
        { value: "decode", label: "Decode" },
      ],
      when: { option: "code", is: ["morse", "nato", "caesar"] },
    },
    { id: "shift", type: "range", label: "Shift", default: 13, min: 1, max: 25, when: { option: "code", is: ["caesar"] }, hint: "13 is ROT13" },
  ],
});
