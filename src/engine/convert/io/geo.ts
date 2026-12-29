/** Places, paths and areas. */
import { XMLParser } from "fast-xml-parser";
import { ToolError, type EngineFile } from "../../core/contract";
import { XML_HEAD, xmlText } from "../../core/xml-text";
import type { Feature, Position } from "../hubs";

const many = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
type Node = Record<string, unknown>;

const unreadable = (file: string, what: string) => new ToolError("invalid_input", `${file} is not readable ${what}.`, { fix: "Export it again from the app it came from." });

const textProperties = (values: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(values).flatMap(([key, value]) => (value === null || value === undefined ? [] : [[key, typeof value === "object" ? JSON.stringify(value) : String(value)]])));

interface Geometry {
  type?: string;
  coordinates?: unknown;
  geometries?: Geometry[];
}

function fromGeometry(geometry: Geometry | undefined, properties: Record<string, string>): Feature[] {
  if (!geometry) return [];
  const make = (kind: Feature["kind"], path: unknown): Feature[] => (Array.isArray(path) && path.length ? [{ kind, path: path as Position[], properties }] : []);
  const c = geometry.coordinates as never[];
  switch (geometry.type) {
    case "Point":
      return make("point", [c]);
    case "MultiPoint":
      return c.flatMap((point) => make("point", [point]));
    case "LineString":
      return make("line", c);
    case "MultiLineString":
      return c.flatMap((line) => make("line", line));
    case "Polygon":
      return make("polygon", c?.[0]);
    case "MultiPolygon":
      return (c as never[][]).flatMap((polygon) => make("polygon", polygon[0]));
    case "GeometryCollection":
      return (geometry.geometries ?? []).flatMap((one) => fromGeometry(one, properties));
    default:
      return [];
  }
}

function readGeoJson(text: string, name: string): Feature[] {
  let root: Geometry & { features?: unknown; geometry?: Geometry; properties?: Record<string, unknown> };
  try {
    root = JSON.parse(text);
  } catch {
    throw unreadable(name, "GeoJSON");
  }
  const features = (root.type === "FeatureCollection" ? many(root.features) : [root.type === "Feature" ? root : { geometry: root }]) as (typeof root)[];
  return features.flatMap((feature) => fromGeometry(feature?.geometry, textProperties(feature?.properties ?? {})));
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", removeNSPrefix: true, parseTagValue: false, parseAttributeValue: false, processEntities: true });

/** Every element with this name, however deep. */
function all(node: unknown, name: string, found: Node[] = []): Node[] {
  if (Array.isArray(node)) for (const one of node) all(one, name, found);
  else if (node && typeof node === "object")
    for (const [key, value] of Object.entries(node)) {
      if (key === name) found.push(...(many(value) as Node[]));
      else all(value, name, found);
    }
  return found;
}

const words = (node: Node, ...keys: string[]) => textProperties(Object.fromEntries(keys.flatMap((key) => (node[key] === undefined ? [] : [[key, node[key]]]))));

const coordinates = (text: unknown): Position[] =>
  String(text ?? "")
    .trim()
    .split(/\s+/)
    .map((triple) => triple.split(",").map(Number) as Position)
    .filter((position) => position.length >= 2 && position.every(Number.isFinite));

function readKml(root: unknown): Feature[] {
  return all(root, "Placemark").flatMap((mark) => {
    const properties = words(mark, "name", "description");
    const make = (kind: Feature["kind"], path: Position[]): Feature[] => (path.length ? [{ kind, path, properties }] : []);
    return [
      ...all(mark, "Point").flatMap((point) => make("point", coordinates(point.coordinates))),
      ...all(mark, "LineString").flatMap((line) => make("line", coordinates(line.coordinates))),
      ...all(mark, "Polygon").flatMap((polygon) => make("polygon", coordinates(all(polygon.outerBoundaryIs, "coordinates")[0]))),
    ];
  });
}

function readGpx(root: unknown): Feature[] {
  const position = (point: Node): Position => {
    const at: Position = [Number(point["@lon"]), Number(point["@lat"])];
    return point.ele === undefined ? at : [at[0], at[1], Number(point.ele)];
  };
  const usable = (path: Position[]) => path.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const line = (node: Node, points: Node[]): Feature[] => {
    const path = usable(points.map(position));
    return path.length ? [{ kind: "line", path, properties: words(node, "name", "desc") }] : [];
  };
  return [
    ...all(root, "wpt").flatMap((point): Feature[] => usable([position(point)]).map((at) => ({ kind: "point", path: [at], properties: words(point, "name", "desc", "time") }))),
    ...all(root, "trk").flatMap((track) => line(track, all(track, "trkpt"))),
    ...all(root, "rte").flatMap((route) => line(route, all(route, "rtept"))),
  ];
}

export async function read(file: EngineFile, from: string): Promise<Feature[]> {
  const text = (await file.blob.text()).replace(/^\uFEFF/, "");
  let features: Feature[];
  if (from === "geojson") features = readGeoJson(text, file.name);
  else {
    let root: unknown;
    try {
      root = parser.parse(text.replace(/<!DOCTYPE[^[>]*(\[[\s\S]*?\])?\s*>/i, ""), true);
    } catch {
      throw unreadable(file.name, from.toUpperCase());
    }
    features = from === "kml" ? readKml(root) : readGpx(root);
  }
  if (!features.length) throw new ToolError("invalid_input", `${file.name} has no places or paths.`, { fix: "Add a file with points, lines or areas." });
  return features;
}

export function write(features: Feature[], to: string): string {
  const title = (feature: Feature) => feature.properties.name ?? feature.properties.title ?? "";
  if (to === "geojson")
    return `${JSON.stringify(
      {
        type: "FeatureCollection",
        features: features.map(({ kind, path, properties }) => ({
          type: "Feature",
          properties,
          geometry: kind === "point" ? { type: "Point", coordinates: path[0] } : kind === "line" ? { type: "LineString", coordinates: path } : { type: "Polygon", coordinates: [path] },
        })),
      },
      null,
      2,
    )}\n`;
  if (to === "kml") {
    const list = (path: Position[]) => `<coordinates>${path.map((p) => p.join(",")).join(" ")}</coordinates>`;
    const marks = features.map((feature) => {
      const shape =
        feature.kind === "point" ? `<Point>${list(feature.path)}</Point>` : feature.kind === "line" ? `<LineString>${list(feature.path)}</LineString>` : `<Polygon><outerBoundaryIs><LinearRing>${list(feature.path)}</LinearRing></outerBoundaryIs></Polygon>`;
      const description = feature.properties.description ?? feature.properties.desc;
      return `<Placemark>${title(feature) ? `<name>${xmlText(title(feature))}</name>` : ""}${description ? `<description>${xmlText(description)}</description>` : ""}${shape}</Placemark>`;
    });
    return `${XML_HEAD}<kml xmlns="http://www.opengis.net/kml/2.2"><Document>\n${marks.join("\n")}\n</Document></kml>\n`;
  }
  const at = (p: Position) => `lat="${p[1]}" lon="${p[0]}"`;
  const height = (p: Position) => (p[2] === undefined ? "" : `<ele>${p[2]}</ele>`);
  const name = (feature: Feature) => (title(feature) ? `<name>${xmlText(title(feature))}</name>` : "");
  const points = features.filter((f) => f.kind === "point").map((f) => `<wpt ${at(f.path[0])}>${height(f.path[0])}${name(f)}</wpt>`);
  const tracks = features.filter((f) => f.kind !== "point").map((f) => `<trk>${name(f)}<trkseg>${f.path.map((p) => `<trkpt ${at(p)}>${height(p)}</trkpt>`).join("")}</trkseg></trk>`);
  return `${XML_HEAD}<gpx version="1.1" creator="TotumForge" xmlns="http://www.topografix.com/GPX/1/1">\n${[...points, ...tracks].join("\n")}\n</gpx>\n`;
}
