import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "markdown-to-word",
  ref: "PDF-38",
  name: "Text to Word",
  description: "Turn pasted Markdown, HTML or plain text into a .docx",
  category: "pdf",
  aliases: ["markdown to word", "md to docx", "text to docx", "make word file", "chat answer to word"],
  layout: "transform",
  network: "none",
  manual: true,
  inputs: [
    {
      id: "text",
      kind: "text",
      label: "Markdown or HTML",
      placeholder: "# Title",
      sample: "# Workshop notes\n\nWe **glued** the frame and left it *overnight*.\n\n1. Sand the top\n2. Oil both sides\n\n| Part | Wood |\n|---|---|\n| Leg | Oak |",
      format: "code",
      acceptsFile: true,
    },
  ],
  options: [
    {
      id: "size",
      type: "choice",
      label: "Paper",
      default: "a4",
      choices: [
        { value: "a4", label: "A4" },
        { value: "letter", label: "Letter" },
        { value: "legal", label: "Legal" },
      ],
    },
  ],
});
