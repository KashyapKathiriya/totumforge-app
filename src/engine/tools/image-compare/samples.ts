import type { Sample } from "../../core/contract";

const file = { name: "a.png", blob: new Blob(["x"]) };

// Node has no image decoder or canvas, so only the refusals can be checked here.
const samples: Sample[] = [
  { name: "needs two files", inputs: { files: [file] }, error: "invalid_input" },
  { name: "needs a browser with canvas", inputs: { files: [file, file] }, error: "browser_unsupported" },
];
export default samples;
