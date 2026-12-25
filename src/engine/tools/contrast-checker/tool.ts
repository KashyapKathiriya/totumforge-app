import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "contrast-checker",
  ref: "DSN-02",
  name: "Contrast checker",
  description: "Check two colors against WCAG and APCA",
  category: "design",
  aliases: ["color contrast", "wcag", "apca", "accessibility", "a11y"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "text", kind: "text", label: "Text color", placeholder: "#767676", sample: "#8a8f98", field: "color" },
    { id: "background", kind: "text", label: "Background", placeholder: "#ffffff", sample: "#ffffff", field: "color" },
  ],
  options: [
    {
      id: "target",
      type: "choice",
      label: "Suggest colors that reach",
      default: "4.5",
      choices: [
        { value: "3", label: "3:1, large text" },
        { value: "4.5", label: "4.5:1, AA" },
        { value: "7", label: "7:1, AAA" },
      ],
    },
  ],
});
