import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { count } from "../../core/text";
import { readAny, readGeoJson, toGpx, toKml } from "./geo";

/** Returns the converted file. The screen asks for GeoJSON to draw the map. */
export const run: RunTool = async (inputs, options) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no file yet.", { fix: "Add a GeoJSON, GPX or KML file." });
  if (file.blob.size > 30 * 1024 ** 2) throw new ToolError("too_large", `${file.name} is over 30 MB.`, { fix: "Split or simplify it first." });
  const read = readAny(await file.blob.text());
  const { data, warnings, points } = readGeoJson(read.data);
  const to = String(options.to);
  const gpx = to === "gpx" ? toGpx(data) : null;
  const text = gpx ? gpx.xml : to === "kml" ? toKml(data) : `${JSON.stringify(data, null, 2)}\n`;
  const type = "text/plain";
  return {
    kind: "file",
    file: { name: `${safeName(baseName(file.name))}.${to}`, blob: new Blob([text], { type }), type },
    facts: [`Valid ${read.format}`, count(data.features.length, "feature"), count(points, "point"), ...warnings, ...(gpx?.notes ?? [])],
  };
};
