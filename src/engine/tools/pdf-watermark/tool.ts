import { defineTool } from "../../core/contract";
import { PLACE_CHOICES } from "../../core/pdf-choices";

export default defineTool({
  slug: "pdf-watermark",
  ref: "PDF-11",
  name: "Watermark PDF",
  description: "Stamp text or a picture across PDF pages",
  category: "pdf",
  aliases: ["pdf stamp", "add watermark", "draft stamp", "logo on pdf"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "PDF files",
      hint: "PDF files. Add one PNG or JPEG to stamp a picture",
      accept: ["application/pdf", "image/png", "image/jpeg"],
      run: "together",
      fields: [{ id: "password", type: "text", label: "Password", default: "", secret: true, onError: "password_required" }],
    },
  ],
  options: [
    { id: "text", type: "text", label: "Text", default: "DRAFT", hint: "Not used when a picture is added" },
    {
      id: "position",
      type: "choice",
      label: "Position",
      default: "diagonal",
      choices: [{ value: "diagonal", label: "Across the page" }, { value: "tiled", label: "Repeated" }, ...PLACE_CHOICES],
    },
    { id: "size", type: "range", label: "Width", default: 60, min: 5, max: 100, unit: "%" },
    { id: "opacity", type: "range", label: "Opacity", default: 20, min: 5, max: 100, unit: "%" },
    { id: "color", type: "color", label: "Text color", default: "#808080" },
    { id: "pages", type: "text", label: "Pages", default: "", placeholder: "All, or 1-3, 8" },
  ],
});
