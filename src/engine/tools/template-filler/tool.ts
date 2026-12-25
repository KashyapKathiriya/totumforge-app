import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "template-filler",
  ref: "TXT-24",
  name: "Text template filler",
  description: "Fill one template once for every table row",
  category: "text",
  aliases: ["mail merge", "variables", "placeholders", "bulk text", "csv to text"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "template",
      kind: "text",
      label: "Template",
      placeholder: "Dear {{name}},",
      sample: "Hi {{name|title}},\nyour {{item}} is ready to collect on {{day}}.",
      format: "wrap",
    },
    {
      id: "table",
      kind: "text",
      label: "Table",
      placeholder: "name,item,day (CSV, TSV or a JSON list)",
      sample: "name,item,day\nana,oak stool,Friday\nbo,chisel set,Monday",
      format: "code",
    },
  ],
  options: [
    {
      id: "between",
      type: "choice",
      label: "Between results",
      default: "blank",
      choices: [
        { value: "blank", label: "Blank line" },
        { value: "line", label: "New line" },
        { value: "rule", label: "Divider" },
      ],
    },
    {
      id: "missing",
      type: "choice",
      label: "Unknown slots",
      default: "stop",
      choices: [
        { value: "stop", label: "Stop" },
        { value: "keep", label: "Keep" },
        { value: "blank", label: "Blank" },
      ],
    },
  ],
});
