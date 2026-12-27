import type { Sample } from "../../core/contract";

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2, 255]);

const samples: Sample[] = [
  { name: "encodes", inputs: { text: "Measure twice, cut once." }, expect: "TWVhc3VyZSB0d2ljZSwgY3V0IG9uY2Uu" },
  { name: "encodes Unicode", inputs: { text: "Åsa 🛠" }, expect: "w4VzYSDwn5ug" },
  { name: "decodes Unicode", inputs: { text: "w4VzYSDwn5ug" }, options: { mode: "decode" }, expect: "Åsa 🛠" },
  { name: "writes URL-safe characters", inputs: { text: "??>>~~" }, options: { alphabet: "url" }, expect: "Pz8-Pn5-" },
  { name: "reads URL-safe characters", inputs: { text: "Pz8-Pn5-" }, options: { mode: "decode" }, expect: "??>>~~" },
  { name: "writes a data URL", inputs: { text: "hi" }, options: { alphabet: "data" }, expect: "data:text/plain;charset=utf-8;base64,aGk=" },
  { name: "reads a data URL", inputs: { text: "data:text/plain;base64,aGk=" }, options: { mode: "decode" }, expect: "hi" },
  {
    name: "encodes a file",
    inputs: { text: { name: "a.png", blob: new Blob([png]) } },
    options: { alphabet: "data" },
    expect: "data:image/png;base64,iVBORw0KGgoAAQL/",
  },
  {
    name: "decodes to a file",
    inputs: { text: "iVBORw0KGgoAAQL/" },
    options: { mode: "decode" },
    expect: async (output) => {
      if (output.kind !== "file" || output.file.name !== "decoded.png") throw new Error("Expected decoded.png");
      const bytes = new Uint8Array(await output.file.blob.arrayBuffer());
      if (bytes.join() !== png.join()) throw new Error("The bytes changed");
    },
  },
  { name: "encodes a large text", inputs: { text: "a".repeat(300_000) }, expect: "YWFh".repeat(100_000) },
  { name: "rejects text that is not Base64", inputs: { text: "not base64!" }, options: { mode: "decode" }, error: "invalid_input" },
  { name: "stray percent sign in a data URL", inputs: { text: "data:,50%" }, options: { mode: "decode" }, error: "invalid_input" },
];
export default samples;
