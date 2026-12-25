import type { Sample } from "../../core/contract";

// Node has no image decoder. quantize.ts holds the color grouping and can be tested on plain pixels.
const samples: Sample[] = [
  { name: "needs a browser to open pictures", inputs: { files: [{ name: "a.png", blob: new Blob() }] }, error: "browser_unsupported" },
];
export default samples;
