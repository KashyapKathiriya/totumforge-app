import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "hex-viewer",
  ref: "FIL-07",
  name: "Hex viewer",
  description: "Look at the bytes of any file and search them",
  category: "files",
  aliases: ["hex dump", "hex editor", "binary viewer", "bytes", "xxd"],
  layout: "view",
  network: "none",
  limits: "Files up to 2 GB",
  inputs: [],
  options: [
    { id: "search", type: "text", label: "Search for", default: "" },
    {
      id: "as",
      type: "choice",
      label: "Search as",
      default: "text",
      choices: [
        { value: "text", label: "Text" },
        { value: "hex", label: "Hex bytes" },
      ],
    },
    { id: "nocase", type: "switch", label: "Ignore case", default: false },
  ],
});
