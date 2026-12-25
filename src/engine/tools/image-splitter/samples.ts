import type { Sample } from "../../core/contract";

// Node has no image decoder or canvas, so only the refusal can be checked here.
const samples: Sample[] = [
  { name: "needs a browser with canvas", inputs: { files: [{ name: "a.png", blob: new Blob(["x"]) }] }, error: "browser_unsupported" },
];
export default samples;
