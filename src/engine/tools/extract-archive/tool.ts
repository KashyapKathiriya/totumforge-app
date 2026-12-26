import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "extract-archive",
  ref: "FIL-02",
  name: "Extract archive",
  description: "Open ZIP, TAR and GZ files and pick from them",
  category: "files",
  aliases: ["unzip", "untar", "gunzip", "open zip", "tar.gz", "decompress"],
  layout: "files",
  network: "none",
  limits: "Archives up to 500 MB, unpacking to at most 500 MB and 5,000 files",
  inputs: [{ id: "files", kind: "files", label: "Archives", hint: "ZIP, TAR, TAR.GZ or GZ", accept: ANY_FILE, run: "each" }],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "extract",
      choices: [
        { value: "extract", label: "Unpack" },
        { value: "list", label: "Only list" },
      ],
    },
    { id: "only", type: "text", label: "Only these files", default: "", mono: true, placeholder: "*.pdf, docs/**" },
  ],
});
