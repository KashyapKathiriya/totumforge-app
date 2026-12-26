import { ANY_FILE } from "../../core/any-file";
import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "compress-file",
  ref: "FIL-12",
  name: "Compress and decompress",
  description: "Gzip, Deflate and Brotli, with sizes compared",
  category: "files",
  aliases: ["gzip", "gunzip", "brotli", "deflate", "zlib", "decompress file"],
  layout: "files",
  network: "none",
  limits: "Files up to 500 MB",
  inputs: [{ id: "files", kind: "files", label: "Files", hint: "Files of any kind", accept: ANY_FILE, run: "each" }],
  options: [
    {
      id: "action",
      type: "choice",
      label: "Do",
      default: "auto",
      choices: [
        { value: "auto", label: "Decide from the file" },
        { value: "pack", label: "Compress" },
        { value: "unpack", label: "Decompress" },
        { value: "compare", label: "Compare sizes" },
      ],
    },
    {
      id: "format",
      type: "choice",
      label: "Format",
      default: "gzip",
      choices: [
        { value: "gzip", label: "Gzip" },
        { value: "deflate", label: "Deflate (zlib)" },
        { value: "deflate-raw", label: "Raw Deflate" },
        { value: "brotli", label: "Brotli" },
      ],
      hint: "When decompressing, it is read from the file where possible",
    },
  ],
});
