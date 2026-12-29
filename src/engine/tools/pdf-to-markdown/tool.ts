import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "pdf-to-markdown",
  ref: "PDF-35",
  name: "PDF to Markdown or HTML",
  description: "Turn a PDF into a web page or Markdown",
  category: "pdf",
  aliases: ["pdf to md", "pdf to html", "convert pdf to web page"],
  layout: "files",
  network: "none",
  limits: "The layout is worked out from where things stand, so check complex pages. Scans need OCR first",
  manual: true,
  inputs: [{ id: "files", kind: "files", label: "PDF files", hint: "PDF files", accept: ["application/pdf"], run: "each" }],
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
    { id: "pictures", type: "switch", label: "Put pictures inside the text", default: true },
    { id: "password", type: "text", label: "Password", default: "", secret: true, advanced: true, hint: "For locked files" },
  ],
});
