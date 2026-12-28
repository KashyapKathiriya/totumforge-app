import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "form-photo",
  ref: "IMG-37",
  name: "Form photo and signature maker",
  description: "Crop a photo or signature to the exact pixels and KB a form asks for",
  category: "images",
  aliases: ["passport photo", "visa photo", "resize signature", "signature for exam form", "photo for online form", "resize image to kb", "photo in kb"],
  layout: "files",
  network: "none",
  limits: "Check the form's own rules: the background is not changed",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Photo or signature",
      hint: "A photo, or a picture of your signature on white paper",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/heic", "image/bmp"],
      run: "each",
    },
  ],
  options: [
    {
      id: "preset",
      type: "choice",
      label: "Make",
      default: "35x45",
      choices: [
        { value: "35x45", label: "Photo 35 × 45 mm" },
        { value: "us-visa", label: "US visa photo" },
        { value: "signature", label: "Signature" },
        { value: "custom", label: "Own size" },
      ],
    },
    { id: "width", type: "range", label: "Width", default: 300, min: 20, max: 4000, unit: "px", typed: true, when: { option: "preset", is: ["custom", "signature"] } },
    { id: "height", type: "range", label: "Height", default: 100, min: 20, max: 4000, unit: "px", typed: true, when: { option: "preset", is: ["custom", "signature"] } },
    { id: "most", type: "range", label: "At most", default: 50, min: 5, max: 5000, unit: "KB", typed: true },
    { id: "least", type: "range", label: "At least", default: 0, min: 0, max: 2000, unit: "KB", typed: true },
    { id: "zoom", type: "range", label: "Zoom", default: 100, min: 100, max: 400, unit: "%" },
    { id: "across", type: "range", label: "Move left or right", default: 0, min: -50, max: 50 },
    { id: "down", type: "range", label: "Move up or down", default: 0, min: -50, max: 50 },
    { id: "clean", type: "switch", label: "Whiten the paper behind a signature", default: true, when: { option: "preset", is: ["signature"] } },
  ],
});
