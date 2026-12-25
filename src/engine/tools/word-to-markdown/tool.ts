import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "word-to-markdown",
  ref: "PDF-27",
  name: "Word to Markdown or HTML",
  description: "Turn a .docx file into clean Markdown or HTML",
  category: "pdf",
  aliases: ["docx to markdown", "docx to html", "word to html", "word to md", "convert docx"],
  layout: "files",
  network: "none",
  inputs: [{ id: "files", kind: "files", label: "Word files", hint: "Word .docx files", accept: ["application/zip"], run: "each" }],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Write",
      default: "markdown",
      choices: [
        { value: "markdown", label: "Markdown" },
        { value: "html", label: "HTML" },
      ],
    },
    { id: "images", type: "switch", label: "Put pictures inside the text", default: true },
  ],
});
