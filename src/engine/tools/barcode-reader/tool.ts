import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "barcode-reader",
  ref: "DAY-02",
  name: "QR code reader",
  description: "Read a QR code from a picture before opening it",
  category: "everyday",
  aliases: ["qr scanner", "scan qr", "read qr code", "decode qr", "barcode reader"],
  layout: "files",
  network: "none",
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Pictures",
      hint: "A photo or screenshot with a QR code. Line barcodes cannot be read",
      accept: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp", "image/heic"],
      run: "each",
    },
  ],
  options: [],
  sensitive: true,
});
