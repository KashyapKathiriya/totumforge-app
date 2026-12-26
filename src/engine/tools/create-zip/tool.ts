import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "create-zip",
  ref: "FIL-01",
  name: "Create ZIP",
  description: "Pack files into one ZIP, with folders",
  category: "files",
  aliases: ["zip files", "compress files", "make zip", "archive"],
  layout: "files",
  network: "none",
  limits: "Up to 5,000 files and 500 MB together",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Files",
      hint: "Files of any kind",
      accept: ANY_FILE,
      run: "together",
      fields: [{ id: "folder", type: "text", label: "Folder", default: "", placeholder: "None" }],
    },
  ],
  options: [
    { id: "name", type: "text", label: "ZIP name", default: "files" },
    { id: "folder", type: "text", label: "Put all in a folder", default: "", placeholder: "None" },
    { id: "level", type: "range", label: "Compression", default: 6, min: 0, max: 9, hint: "0 stores, 9 is smallest and slowest" },
  ],
});
