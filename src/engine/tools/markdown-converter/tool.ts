import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "markdown-converter",
  ref: "TXT-16",
  name: "Markdown converter",
  description: "Turn Markdown into HTML or text, and back",
  category: "text",
  aliases: ["markdown to html", "html to markdown", "markdown to text", "md to html", "strip markdown", "strip html"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Markdown or HTML",
      placeholder: "Paste Markdown, or HTML to turn back",
      sample: "# Shop notes\n\nSharpen the **chisels** and oil the [plane](https://example.com/plane).\n\n- 800 grit\n- 4000 grit",
      format: "code",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Make",
      default: "html",
      choices: [
        { value: "html", label: "HTML" },
        { value: "markdown", label: "Markdown" },
        { value: "text", label: "Plain text" },
      ],
    },
    {
      id: "breaks",
      type: "switch",
      label: "Keep line breaks",
      default: false,
      hint: "A single new line in Markdown becomes a break",
      when: { option: "to", is: ["html", "text"] },
    },
    { id: "links", type: "switch", label: "Keep link addresses", default: true, when: { option: "to", is: ["text"] } },
  ],
});
