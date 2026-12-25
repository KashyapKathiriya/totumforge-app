import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";
import { run } from "./run";

const context = { signal: new AbortController().signal, progress: () => {} };
const file = (text: string) => ({ files: [{ name: "a.json", blob: new Blob([text]) }] });
const has =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const text = `${output.facts.join("; ")}\n${await output.file.blob.text()}`;
    for (const part of wanted) if (!text.includes(part)) throw new Error(`Missing ${part}: ${text}`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  const as = async (to: string) => {
    const out = await run(files, { to }, context);
    if (out.kind !== "file") throw new Error("Expected a file");
    return { files: [out.file] };
  };
  return [
    { name: "validates GeoJSON", inputs: files, expect: has("Valid GeoJSON; 4 features; 11 points") },
    {
      name: "writes GPX",
      inputs: files,
      options: { to: "gpx" },
      expect: has('<wpt lat="52.4021" lon="13.0012"><name>Boat house</name></wpt>', "1 areas written"),
    },
    { name: "writes KML", inputs: files, options: { to: "kml" }, expect: has("<coordinates>13.0012,52.4021</coordinates>", "<outerBoundaryIs>") },
    { name: "reads GPX back", inputs: await as("gpx"), expect: has("Valid GPX; 4 features", '"Boat house"', "LineString") },
    { name: "reads KML back", inputs: await as("kml"), expect: has("Valid KML; 4 features; 11 points", "Polygon") },
    {
      name: "warns about ring direction",
      inputs: file('{"type":"Polygon","coordinates":[[[0,0],[0,1],[1,1],[0,0]]]}'),
      expect: has("turn the wrong way"),
    },
    { name: "rejects swapped or projected positions", inputs: file('{"type":"Point","coordinates":[500000,4000000]}'), error: "invalid_input" },
    { name: "rejects an open ring", inputs: file('{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1],[0,1]]]}'), error: "invalid_input" },
    { name: "rejects broken JSON", inputs: file("{"), error: "invalid_input" },
    { name: "rejects other XML", inputs: file("<a/>"), error: "unsupported_format" },
    { name: "rejects an empty file", inputs: file(""), error: "invalid_input" },
  ];
};
export default samples;
