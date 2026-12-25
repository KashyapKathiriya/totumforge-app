import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-diff",
  ref: "DEV-06",
  name: "Text diff",
  description: "Compare two texts and see every change",
  category: "developer",
  aliases: ["compare", "difference", "diff checker", "patch", "what changed"],
  layout: "transform",
  network: "none",
  timeout: 20_000,
  inputs: [
    {
      id: "before",
      kind: "text",
      label: "Original",
      placeholder: "Paste the first version",
      sample: "name: totumforge\nport: 3000\ntheme: light\nlogs: true\n\ntools:\n  - json\n  - merge pdf\n",
      format: "code",
    },
    {
      id: "after",
      kind: "text",
      label: "Changed",
      placeholder: "Paste the second version",
      sample: "name: totumforge\nport: 4000\ntheme: silk light\n\ntools:\n  - json\n  - merge pdf\n  - text diff\n",
      format: "code",
    },
  ],
  options: [
    {
      id: "view",
      type: "choice",
      label: "View",
      default: "split",
      choices: [
        { value: "split", label: "Split" },
        { value: "unified", label: "Unified" },
      ],
    },
    { id: "whitespace", type: "switch", label: "Ignore spaces", default: false },
    { id: "case", type: "switch", label: "Ignore case", default: false },
    { id: "changes", type: "switch", label: "Only changes", default: false, hint: "Hides equal lines far from a change" },
  ],
});
