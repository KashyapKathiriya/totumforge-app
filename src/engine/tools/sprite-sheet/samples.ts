import type { Sample } from "../../core/contract";

// Node has no image decoder or canvas, so only the checks made before decoding can be tried here.
const file = (name: string, text: string) => ({ name, blob: new Blob([text]) });
const png = { name: "a.png", blob: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0])]) };
const samples: Sample[] = [
  { name: "needs a browser with canvas", inputs: { files: [png] }, error: "browser_unsupported" },
  { name: "a map alone is not enough", inputs: { files: [file("a.json", "{}")] }, error: "invalid_input" },
  { name: "packing takes no map", inputs: { files: [png, file("a.json", "{}")] }, error: "invalid_input" },
  { name: "rejects a broken map", inputs: { files: [png, file("a.json", "{nope")] }, options: { action: "unpack" }, error: "invalid_input" },
  { name: "rejects a map without frames", inputs: { files: [png, file("a.json", "{}")] }, options: { action: "unpack" }, error: "invalid_input" },
  { name: "unpacks one sheet at a time", inputs: { files: [png, png] }, options: { action: "unpack" }, error: "invalid_input" },
];
export default samples;
