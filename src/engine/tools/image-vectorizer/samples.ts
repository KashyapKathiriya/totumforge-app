import type { Sample } from "../../core/contract";

// Node has no image decoder or canvas, so only the refusals can be checked here.
const file = (name: string) => ({ name, blob: new Blob(["x"]) });
const samples: Sample[] = [{ name: "needs a browser with canvas", inputs: { files: [file("a.png"), file("b.png")] }, error: "browser_unsupported" }];
export default samples;
