import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "text-wrap",
  ref: "TXT-10",
  name: "Wrap and indent",
  description: "Wrap long lines, join wrapped ones and fix indentation",
  category: "text",
  aliases: ["word wrap", "unwrap", "line width", "tabs to spaces", "spaces to tabs", "indent"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Input",
      placeholder: "Paste text",
      sample: "Sharpen the blade before you begin, because a dull edge asks for more force and takes less care.\n\nThen clamp the work.",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "wrap",
      choices: [
        { value: "wrap", label: "Wrap to a width" },
        { value: "unwrap", label: "Join wrapped lines" },
        { value: "indent", label: "Indent" },
        { value: "outdent", label: "Remove the common indent" },
        { value: "spaces", label: "Tabs to spaces" },
        { value: "tabs", label: "Spaces to tabs" },
      ],
    },
    { id: "width", type: "range", label: "Width", default: 40, min: 10, max: 200, typed: true, when: { option: "action", is: ["wrap"] } },
    { id: "size", type: "range", label: "Spaces", default: 2, min: 1, max: 8, when: { option: "action", is: ["indent", "spaces", "tabs"] } },
  ],
});
