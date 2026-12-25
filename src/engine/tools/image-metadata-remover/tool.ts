import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "image-metadata-remover",
  ref: "IMG-03",
  name: "Remove image metadata",
  description: "Take the location, camera and author details out of photos",
  category: "images",
  aliases: ["remove exif", "strip metadata", "remove gps", "remove location", "photo privacy", "xmp", "iptc"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Images",
      hint: "JPEG, PNG or WebP",
      accept: ["image/jpeg", "image/png", "image/webp"],
      run: "each",
    },
  ],
  options: [{ id: "color", type: "switch", label: "Keep the color profile", default: true, hint: "Without it some photos look paler" }],
});
