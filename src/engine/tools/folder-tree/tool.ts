import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "folder-tree",
  ref: "FIL-13",
  name: "Folder tree",
  description: "Draw a folder tree from paths or an archive",
  category: "files",
  aliases: ["directory tree", "file tree", "tree command", "project structure"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "paths",
      kind: "text",
      label: "Paths or archive",
      placeholder: "One path on each line, or open a ZIP or TAR",
      sample: "src/app/page.tsx\nsrc/app/layout.tsx\nsrc/engine/run.ts\npublic/icon.svg\nnode_modules/react/index.js\npackage.json\nREADME.md",
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [
    {
      id: "style",
      type: "choice",
      label: "Style",
      default: "lines",
      choices: [
        { value: "lines", label: "Lines" },
        { value: "ascii", label: "Plain ASCII" },
        { value: "markdown", label: "Markdown list" },
      ],
    },
    { id: "depth", type: "range", label: "Depth", default: 0, min: 0, max: 30, hint: "0 shows all" },
    { id: "ignore", type: "text", label: "Ignore", default: "node_modules/, .git/, .DS_Store", mono: true },
    { id: "foldersOnly", type: "switch", label: "Folders only", default: false },
  ],
});
