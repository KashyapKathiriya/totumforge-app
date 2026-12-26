import { defineTool } from "../../core/contract";

const size = (px: number, on: boolean) => ({ id: `s${px}`, type: "switch", label: `${px} × ${px}`, default: on }) as const;

export default defineTool({
  slug: "ico-converter",
  ref: "IMG-33",
  name: "ICO converter",
  description: "Make Windows icons, or take the pictures out",
  category: "images",
  aliases: ["png to ico", "ico to png", "icon maker", "windows icon", "favicon.ico"],
  layout: "files",
  network: "none",
  limits: "Files up to 30 MB",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Picture or icon",
      hint: "PNG, JPEG or WebP to make an icon. ICO to read one",
      accept: ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/avif", "application/octet-stream"],
      run: "each",
    },
  ],
  options: [size(16, true), size(24, false), size(32, true), size(48, true), size(64, false), size(128, false), size(256, true)],
});
