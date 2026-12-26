import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "folder-organizer",
  ref: "FIL-10",
  name: "Folder organizer",
  description: "Sort files into folders and see the plan first",
  category: "files",
  aliases: ["organize files", "sort files", "group by date", "group by type", "tidy folder"],
  layout: "view",
  network: "none",
  limits: "Up to 20,000 files, and 500 MB for a sorted ZIP",
  inputs: [],
  options: [
    {
      id: "by",
      type: "choice",
      label: "Sort by",
      default: "type",
      choices: [
        { value: "type", label: "Type" },
        { value: "extension", label: "Extension" },
        { value: "month", label: "Month changed" },
        { value: "year", label: "Year changed" },
        { value: "type-month", label: "Type, then month" },
      ],
    },
    { id: "keep", type: "switch", label: "Keep existing subfolders", default: false },
    { id: "plan", type: "switch", label: "Only show the plan", default: true },
  ],
});
