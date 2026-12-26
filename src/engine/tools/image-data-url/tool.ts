import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-data-url",
  ref: "IMG-26",
  name: "Image to data URL",
  description: "Turn a picture into text for CSS or HTML",
  category: "images",
  aliases: ["data uri", "image to base64", "inline image", "css background", "base64 image"],
  layout: "files",
  network: "none",
  limits: "Files up to 5 MB",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "PNG, JPEG, WebP, GIF, SVG or ICO up to 5 MB",
      accept: [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "image/avif",
        "image/bmp",
        "image/svg+xml",
        "text/plain",
        "application/octet-stream",
      ],
      run: "each",
    },
  ],
  options: [
    {
      id: "as",
      type: "choice",
      label: "Write as",
      default: "url",
      choices: [
        { value: "url", label: "Data URL" },
        { value: "css", label: "CSS" },
        { value: "html", label: "HTML" },
        { value: "markdown", label: "Markdown" },
        { value: "base64", label: "Base64 only" },
      ],
    },
    {
      id: "encode",
      type: "choice",
      label: "SVG encoding",
      default: "shortest",
      choices: [
        { value: "shortest", label: "Shortest" },
        { value: "base64", label: "Base64" },
      ],
      advanced: true,
    },
  ],
});
