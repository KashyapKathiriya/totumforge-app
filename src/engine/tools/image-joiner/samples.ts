import type { Sample } from "../../core/contract";

// Node has no image decoder or canvas, so only the refusal can be checked here.
const samples: Sample[] = [
  { name: "needs two pictures", inputs: { files: [{ name: "a.png", blob: new Blob(["x"]) }] }, error: "invalid_input" },
  {
    name: "needs a browser with canvas",
    inputs: { files: ["a.png", "b.png"].map((name) => ({ name, blob: new Blob(["x"]) })) },
    error: "browser_unsupported",
  },
];
export default samples;
