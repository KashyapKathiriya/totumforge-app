import { readFile } from "node:fs/promises";
import { setDjvuEngine } from "@/engine/core/djvu";

// In a browser the decoder comes from the app's own /vendor folder. Here it comes from the package.
setDjvuEngine(async () => {
  const decoder = await import("djvu-rs");
  const variant = decoder.wasmSimd128Supported() ? "simd128" : "scalar";
  await decoder.default(await readFile(new URL(`../../node_modules/djvu-rs/${variant}/djvu_rs_bg.wasm`, import.meta.url)));
  return decoder;
});
