import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-metadata-viewer",
  ref: "IMG-04",
  name: "Image metadata viewer",
  description: "See the camera, date and location inside a photo",
  category: "images",
  aliases: ["exif viewer", "view metadata", "gps of photo", "xmp", "iptc", "icc profile", "photo info"],
  layout: "files",
  network: "none",
  limits: "Files up to 100 MB",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "JPEG, PNG, WebP, HEIC, AVIF, GIF or TIFF",
      accept: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/avif", "image/gif", "application/octet-stream"],
      run: "each",
    },
  ],
  options: [],
});
