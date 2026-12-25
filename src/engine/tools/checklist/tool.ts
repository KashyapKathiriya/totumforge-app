import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "checklist",
  ref: "DAY-08",
  name: "Checklist",
  description: "Turn lines into a tick list, sort it and reuse it",
  category: "everyday",
  aliases: ["to do list", "todo", "task list", "markdown checklist", "tick list"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "list",
      kind: "text",
      label: "Tasks",
      placeholder: "One task on each line",
      sample:
        "## Before the glue-up\n- [x] Dry fit every joint\n- [ ] Lay out clamps\n  - [ ] Check the pads\n- [x] Sand inside faces\n- [ ] Mix glue",
      format: "code",
    },
  ],
  options: [
    {
      id: "order",
      type: "choice",
      label: "Order",
      default: "keep",
      choices: [
        { value: "keep", label: "As written" },
        { value: "open", label: "Open first" },
        { value: "done", label: "Done first" },
        { value: "az", label: "A to Z" },
        { value: "reverse", label: "Reversed" },
      ],
    },
    {
      id: "ticks",
      type: "choice",
      label: "Ticks",
      default: "keep",
      choices: [
        { value: "keep", label: "Keep" },
        { value: "clear", label: "Clear, to use again" },
        { value: "all", label: "Tick all" },
      ],
    },
    {
      id: "style",
      type: "choice",
      label: "Write as",
      default: "markdown",
      choices: [
        { value: "markdown", label: "Markdown" },
        { value: "numbered", label: "Numbered" },
        { value: "boxes", label: "Plain boxes" },
      ],
    },
  ],
});
