import type { Sample } from "../../core/contract";

const csv = { files: [{ name: "parts.csv", blob: new Blob(["part,length\nLeg,720\n"]) }] };

const samples: Sample[] = [
  {
    name: "tells the format by its name",
    inputs: csv,
    options: { to: "json" },
    expect: async (output) => {
      if (output.kind !== "file" || !(await output.file.blob.text()).includes('"length": 720')) throw new Error("No JSON");
    },
  },
  { name: "refuses a route that does not exist", inputs: csv, options: { to: "png" }, error: "unsupported_format" },
];
export default samples;
