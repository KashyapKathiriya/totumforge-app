import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "base64-converter",
  ref: "DEV-02",
  name: "Base64 converter",
  description: "Encode and decode text, files and data URLs",
  category: "developer",
  aliases: ["base64", "b64", "atob", "btoa", "data url", "data uri"],
  layout: "transform",
  network: "none",
  limits: "Files up to 50 MB",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste text or Base64, or open any file",
      sample: "Measure twice, cut once.",
      acceptsFile: true,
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
      id: "alphabet",
      type: "choice",
      label: "Write as",
      default: "standard",
      choices: [
        { value: "standard", label: "Standard" },
        { value: "url", label: "URL-safe" },
        { value: "data", label: "Data URL" },
      ],
      when: { option: "mode", is: ["encode"] },
    },
    { id: "wrap", type: "switch", label: "Break lines at 76", default: false, advanced: true, when: { option: "mode", is: ["encode"] } },
  ],
  commands: [
    { name: "b64", options: { mode: "encode" } },
    { name: "unb64", options: { mode: "decode" } },
  ],
});
