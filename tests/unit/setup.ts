import { readFile } from "node:fs/promises";
import { locateDjvuEngine } from "@/engine/core/djvu";

// In a browser the decoder's engine comes from the app's own /vendor folder. Here it comes from the package.
locateDjvuEngine(async (variant) => {
  const bytes = await readFile(new URL(`../../node_modules/djvu-rs/${variant}/djvu_rs_bg.wasm`, import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
});
