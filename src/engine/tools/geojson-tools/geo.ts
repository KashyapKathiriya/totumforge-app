/** GeoJSON (RFC 7946) checking, and conversion to and from GPX 1.1 and KML 2.2. */
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { ToolError } from "../../core/contract";

export type Position = number[];
export interface Geometry {
  type: string;
  coordinates?: unknown;
  geometries?: Geometry[];
}
export interface Feature {
  type: "Feature";
  geometry: Geometry | null;
  properties: Record<string, unknown> | null;
  id?: string | number;
}
export interface Collection {
  type: "FeatureCollection";
  features: Feature[];
}

const MOST_POINTS = 500_000;
const bad = (message: string, fix = "Correct it and load the file again.") => new ToolError("invalid_input", message, { fix });

/** Checks a whole document and returns it as a collection of features, with advice that does not stop it. */
export function readGeoJson(value: unknown): { data: Collection; warnings: string[]; points: number } {
  const warnings = new Set<string>();
  let points = 0;
  const position = (p: unknown, at: string): Position => {
    if (!Array.isArray(p) || p.length < 2 || !p.every((n) => typeof n === "number" && Number.isFinite(n)))
      throw bad(`${at} has a position that is not [longitude, latitude].`);
    if (Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)
      throw bad(`${at} has the position ${p[0]}, ${p[1]}, which is outside the globe.`, "GeoJSON puts longitude first and uses degrees (WGS 84).");
    if (++points > MOST_POINTS) throw new ToolError("too_large", "The file has more than 500,000 points.", { fix: "Simplify it or split it first." });
    return p as Position;
  };
  const list = (v: unknown, at: string, least: number, what: string): unknown[] => {
    if (!Array.isArray(v) || v.length < least) throw bad(`${at} needs ${what}.`);
    return v;
  };
  const line = (v: unknown, at: string) => list(v, at, 2, "at least two positions for a line").map((p) => position(p, at));
  const area = (ring: Position[]) => ring.reduce((sum, p, i) => (i ? sum + (ring[i - 1][0] * p[1] - p[0] * ring[i - 1][1]) : 0), 0) / 2;
  const polygon = (v: unknown, at: string) =>
    list(v, at, 1, "at least one ring").forEach((ring, i) => {
      const found = list(ring, at, 4, "rings of at least four positions").map((p) => position(p, at));
      const [first, last] = [found[0], found[found.length - 1]];
      if (first[0] !== last[0] || first[1] !== last[1]) throw bad(`${at} has a ring that does not end where it starts.`);
      if (area(found) > 0 !== (i === 0)) warnings.add("Some rings turn the wrong way (outer rings should be counterclockwise)");
    });
  const geometry = (g: unknown, at: string, depth: number): void => {
    const { type, coordinates, geometries } = (g ?? {}) as Geometry;
    if (type === "Point") position(coordinates, at);
    else if (type === "MultiPoint") list(coordinates, at, 0, "a list of positions").forEach((p) => position(p, at));
    else if (type === "LineString") line(coordinates, at);
    else if (type === "MultiLineString") list(coordinates, at, 0, "a list of lines").forEach((l) => line(l, at));
    else if (type === "Polygon") polygon(coordinates, at);
    else if (type === "MultiPolygon") list(coordinates, at, 0, "a list of polygons").forEach((p) => polygon(p, at));
    else if (type === "GeometryCollection") {
      if (depth > 10) throw bad(`${at} nests geometry collections too deeply.`);
      list(geometries, at, 0, "a list of geometries").forEach((inner) => geometry(inner, at, depth + 1));
    } else throw bad(`${at} has the unknown geometry type “${String(type)}”.`);
  };

  const root = value as { type?: string; features?: unknown; crs?: unknown };
  if (!root || typeof root !== "object" || typeof root.type !== "string") throw bad("This is JSON but not GeoJSON: it has no type.");
  if (root.crs) warnings.add("The crs member is not part of GeoJSON any more; positions are read as WGS 84");
  let features: Feature[];
  if (root.type === "FeatureCollection") features = list(root.features, "The collection", 0, "a features list") as Feature[];
  else if (root.type === "Feature") features = [root as Feature];
  else features = [{ type: "Feature", geometry: root as Geometry, properties: {} }];
  features.forEach((f, i) => {
    const at = `Feature ${i + 1}`;
    if (f?.type !== "Feature") throw bad(`${at} is not of type Feature.`);
    if (!("geometry" in f)) throw bad(`${at} has no geometry member.`);
    if (!("properties" in f)) warnings.add("Some features have no properties member");
    if (f.geometry !== null) geometry(f.geometry, at, 0);
  });
  return { data: { type: "FeatureCollection", features }, warnings: [...warnings], points };
}

type Xml = Record<string, unknown>;
const many = (v: unknown): Xml[] => (v === undefined || v === "" ? [] : Array.isArray(v) ? (v as Xml[]) : [v as Xml]);
const str = (v: unknown) => (typeof v === "object" && v ? String((v as Xml)["#text"] ?? "") : String(v ?? "")).trim();

function parse(text: string) {
  if (text.includes("<!DOCTYPE") || XMLValidator.validate(text) !== true) throw bad("The XML in this file is broken.", "Export the file again.");
  return new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@",
    removeNSPrefix: true,
    parseTagValue: false,
    parseAttributeValue: false,
    htmlEntities: true,
  }).parse(text) as Xml;
}
const feature = (geometry: Geometry, properties: Record<string, unknown>): Feature => ({
  type: "Feature",
  geometry,
  properties: Object.fromEntries(Object.entries(properties).filter(([, v]) => v !== "" && v !== undefined)),
});

export function fromGpx(root: Xml): Collection {
  const gpx = root.gpx as Xml;
  const at = (p: Xml): Position => {
    const out = [Number(p["@lon"]), Number(p["@lat"])];
    if (p.ele !== undefined && str(p.ele)) out.push(Number(str(p.ele)));
    return out;
  };
  const about = (x: Xml) => ({ name: str(x.name), description: str(x.desc), time: str(x.time) });
  const features: Feature[] = many(gpx.wpt).map((p) => feature({ type: "Point", coordinates: at(p) }, about(p)));
  for (const route of many(gpx.rte)) {
    const line = many(route.rtept).map(at);
    if (line.length > 1) features.push(feature({ type: "LineString", coordinates: line }, about(route)));
  }
  for (const track of many(gpx.trk)) {
    const lines = many(track.trkseg)
      .map((segment) => many(segment.trkpt).map(at))
      .filter((line) => line.length > 1);
    if (lines.length)
      features.push(
        feature(lines.length === 1 ? { type: "LineString", coordinates: lines[0] } : { type: "MultiLineString", coordinates: lines }, about(track)),
      );
  }
  return { type: "FeatureCollection", features };
}

const coords = (v: unknown): Position[] =>
  str(v)
    .split(/\s+/)
    .filter(Boolean)
    .map((tuple) => tuple.split(",").map(Number));

export function fromKml(root: Xml): Collection {
  const features: Feature[] = [];
  const shapes = (node: Xml): Geometry[] => [
    ...many(node.Point).map((p) => ({ type: "Point", coordinates: coords(p.coordinates)[0] })),
    ...many(node.LineString).map((l) => ({ type: "LineString", coordinates: coords(l.coordinates) })),
    ...many(node.Polygon).map((p) => ({
      type: "Polygon",
      coordinates: [p.outerBoundaryIs, ...many(p.innerBoundaryIs)].flatMap((b) => many((b as Xml)?.LinearRing).map((r) => coords(r.coordinates))),
    })),
    ...many(node.MultiGeometry).flatMap(shapes),
  ];
  const walk = (node: Xml, depth: number) => {
    if (depth > 30) return;
    for (const mark of many(node.Placemark)) {
      const found = shapes(mark);
      const data = Object.fromEntries(many((mark.ExtendedData as Xml)?.Data).map((d) => [str(d["@name"]), str(d.value)]));
      if (found.length)
        features.push(
          feature(found.length === 1 ? found[0] : { type: "GeometryCollection", geometries: found }, {
            ...data,
            name: str(mark.name),
            description: str(mark.description),
          }),
        );
    }
    for (const key of ["Document", "Folder"]) for (const inner of many(node[key])) walk(inner, depth + 1);
  };
  walk(root.kml as Xml, 0);
  return { type: "FeatureCollection", features };
}

export function readAny(text: string): { data: Collection; format: string } {
  const source = text.replace(/^\ufeff/, "").trim();
  if (!source) throw bad("The file is empty.", "Add a GeoJSON, GPX or KML file.");
  if (source.startsWith("<")) {
    const root = parse(source);
    if (root.gpx !== undefined) return { data: fromGpx(root), format: "GPX" };
    if (root.kml !== undefined) return { data: fromKml(root), format: "KML" };
    throw new ToolError("unsupported_format", "This XML is neither GPX nor KML.", { fix: "Add a GeoJSON, GPX or KML file." });
  }
  try {
    return { data: JSON.parse(source) as Collection, format: "GeoJSON" };
  } catch (error) {
    throw new ToolError("invalid_input", "This is not valid JSON.", {
      fix: "Check for a missing comma, quote or bracket.",
      details: error instanceof Error ? error.message : undefined,
    });
  }
}

const escape = (v: unknown) => String(v).replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
const flat = (g: Geometry | null): Geometry[] => (!g ? [] : g.type === "GeometryCollection" ? (g.geometries ?? []).flatMap(flat) : [g]);
/** Multi shapes as a list of single ones. */
const singles = (g: Geometry) =>
  g.type.startsWith("Multi") ? (g.coordinates as unknown[]).map((c) => ({ type: g.type.slice(5), coordinates: c })) : [g];
const label = (p: Feature["properties"]) => {
  const name = p?.name ?? p?.title;
  const description = p?.description;
  return (name !== undefined ? `<name>${escape(name)}</name>` : "") + (description !== undefined ? `<desc>${escape(description)}</desc>` : "");
};

export function toGpx({ features }: Collection) {
  const waypoints: string[] = [];
  const tracks: string[] = [];
  let lost = 0;
  const point = (tag: string, [lon, lat, ele]: Position, inner = "") =>
    `<${tag} lat="${lat}" lon="${lon}">${ele !== undefined ? `<ele>${ele}</ele>` : ""}${inner}</${tag}>`;
  for (const f of features)
    for (const g of flat(f.geometry)) {
      const segments: Position[][] = [];
      for (const s of singles(g)) {
        if (s.type === "Point") waypoints.push(point("wpt", s.coordinates as Position, label(f.properties)));
        else if (s.type === "LineString") segments.push(s.coordinates as Position[]);
        else {
          // GPX has no areas, so their outlines are written as tracks.
          segments.push(...(s.coordinates as Position[][]));
          lost++;
        }
      }
      if (segments.length)
        tracks.push(
          `<trk>${label(f.properties)}${segments.map((s) => `<trkseg>${s.map((p) => point("trkpt", p)).join("")}</trkseg>`).join("")}</trk>`,
        );
    }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="TotumForge" xmlns="http://www.topografix.com/GPX/1/1">\n${[...waypoints, ...tracks].join("\n")}\n</gpx>\n`;
  return { xml, notes: lost ? [`${lost} ${lost === 1 ? "area" : "areas"} written as outlines`] : [] };
}

export function toKml({ features }: Collection) {
  const join = (list: Position[]) => `<coordinates>${list.map((p) => p.slice(0, 3).join(",")).join(" ")}</coordinates>`;
  const shape = (s: Geometry) => {
    if (s.type === "Point") return `<Point>${join([s.coordinates as Position])}</Point>`;
    if (s.type === "LineString") return `<LineString>${join(s.coordinates as Position[])}</LineString>`;
    const rings = (s.coordinates as Position[][]).map((r, i) => {
      const side = i ? "innerBoundaryIs" : "outerBoundaryIs";
      return `<${side}><LinearRing>${join(r)}</LinearRing></${side}>`;
    });
    return `<Polygon>${rings.join("")}</Polygon>`;
  };
  const marks = features.map((f) => {
    const parts = flat(f.geometry).flatMap(singles).map(shape);
    const extra = Object.entries(f.properties ?? {}).filter(([k]) => !["name", "title", "description"].includes(k));
    const data = extra.length
      ? `<ExtendedData>${extra.map(([k, v]) => `<Data name="${escape(k)}"><value>${escape(typeof v === "object" ? JSON.stringify(v) : v)}</value></Data>`).join("")}</ExtendedData>`
      : "";
    const body = parts.length > 1 ? `<MultiGeometry>${parts.join("")}</MultiGeometry>` : (parts[0] ?? "");
    return `<Placemark>${label(f.properties).replace(/desc>/g, "description>")}${data}${body}</Placemark>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n${marks.join("\n")}\n</Document>\n</kml>\n`;
}
