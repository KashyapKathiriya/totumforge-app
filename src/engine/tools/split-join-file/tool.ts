import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "split-join-file",
  ref: "FIL-08",
  name: "Split and join file",
  description: "Cut any file into parts and put them back",
  category: "files",
  aliases: ["file splitter", "file joiner", "split file", "join parts", "merge parts"],
  layout: "files",
  network: "none",
  limits: "Up to 500 MB, in at most 999 parts",
  inputs: [
    { id: "files", kind: "files", label: "Files", hint: "One file to split, or its numbered parts to join", accept: ANY_FILE, run: "together" },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "auto",
      choices: [
        { value: "auto", label: "Join parts, else split" },
        { value: "split", label: "Split" },
        { value: "join", label: "Join" },
      ],
    },
    { id: "size", type: "range", label: "Part size", default: 10, min: 1, max: 4096, typed: true },
    {
      id: "unit",
      type: "choice",
      label: "Unit",
      default: "mb",
      choices: [
        { value: "kb", label: "KB" },
        { value: "mb", label: "MB" },
      ],
    },
  ],
});
