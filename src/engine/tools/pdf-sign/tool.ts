import { defineTool } from "../../core/contract";
import { PLACE_CHOICES } from "../../core/pdf-choices";

export default defineTool({
  slug: "pdf-sign",
  ref: "PDF-13",
  name: "Sign PDF",
  description: "Add a visual signature. Not a digital one",
  category: "pdf",
  aliases: ["signature", "sign document", "esign", "autograph", "edit pdf"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF file",
      hint: "One PDF. Add a PNG or JPEG of your signature, or type your name",
      accept: ["application/pdf", "image/png", "image/jpeg"],
      run: "together",
      fields: [{ id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" }],
    },
  ],
  options: [
    { id: "name", type: "text", label: "Your name", default: "Your Name", hint: "Written in italics when there is no picture" },
    { id: "note", type: "text", label: "Line below", default: "", placeholder: "Name, date or role" },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "Last page, or 1, 3" },
    { id: "position", type: "choice", label: "Position", default: "bottom-right", choices: PLACE_CHOICES },
    { id: "width", type: "range", label: "Width", default: 55, min: 15, max: 150, unit: "mm" },
    { id: "margin", type: "range", label: "Distance from edge", default: 20, min: 0, max: 100, unit: "mm" },
    { id: "color", type: "color", label: "Ink", default: "#14246b" },
  ],
});
