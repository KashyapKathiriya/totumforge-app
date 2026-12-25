"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, Status, useDrops, useJob, type Picked } from "./p4files/kit";

type Position = [number, number];
interface Geometry {
  type: string;
  coordinates?: unknown;
  geometries?: Geometry[];
}
interface Map {
  paths: { d: string; open: boolean; name: string }[];
  points: { x: number; y: number; name: string }[];
  box: string;
  unit: number;
}

/** Draws with longitude squeezed by the cosine of the middle latitude, so that shapes keep their form. */
function draw(features: { geometry: Geometry | null; properties: Record<string, unknown> | null }[]): Map {
  const all: Position[] = [];
  const gather = (value: unknown) => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === "number") all.push(value as Position);
    else value.forEach(gather);
  };
  const flat = (g: Geometry | null): Geometry[] => (!g ? [] : g.type === "GeometryCollection" ? (g.geometries ?? []).flatMap(flat) : [g]);
  features.forEach((f) => flat(f.geometry).forEach((g) => gather(g.coordinates)));
  let [west, south, east, north] = [180, 90, -180, -90];
  for (const [x, y] of all) [west, south, east, north] = [Math.min(west, x), Math.min(south, y), Math.max(east, x), Math.max(north, y)];
  if (!all.length) [west, south, east, north] = [-180, -90, 180, 90];
  const squeeze = Math.max(0.1, Math.cos((((north + south) / 2) * Math.PI) / 180));
  const span = Math.max((east - west) * squeeze, north - south, 0.001);
  const scale = 1000 / span;
  const at = ([x, y]: Position) => [(x - west) * squeeze * scale, (north - y) * scale].map((v) => Math.round(v * 10) / 10);
  const line = (list: Position[]) => `M${list.map((p) => at(p).join(" ")).join("L")}`;
  const map: Map = { paths: [], points: [], box: "", unit: 0 };
  for (const f of features) {
    const name = String(f.properties?.name ?? f.properties?.title ?? "");
    for (const g of flat(f.geometry)) {
      const c = g.coordinates as never;
      const points = g.type === "Point" ? [c as Position] : g.type === "MultiPoint" ? (c as Position[]) : [];
      points.forEach((p) => map.points.push({ x: at(p)[0], y: at(p)[1], name }));
      if (g.type === "LineString") map.paths.push({ d: line(c), open: true, name });
      if (g.type === "MultiLineString") map.paths.push({ d: (c as Position[][]).map(line).join(""), open: true, name });
      if (g.type === "Polygon") map.paths.push({ d: (c as Position[][]).map(line).join("Z") + "Z", open: false, name });
      if (g.type === "MultiPolygon") map.paths.push({ d: (c as Position[][][]).map((p) => p.map(line).join("Z") + "Z").join(""), open: false, name });
    }
  }
  const [w, h] = [(east - west) * squeeze * scale, (north - south) * scale];
  const pad = 40;
  map.box = `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`;
  map.unit = Math.max(w, h, 100) / 100;
  return map;
}

export default function GeoJsonTools({ onBench }: ViewProps) {
  const job = useJob("geojson-tools");
  const [file, setFile] = useState<Picked | null>(null);
  const [map, setMap] = useState<Map | null>(null);
  const [facts, setFacts] = useState<string[]>([]);

  const open = async ([next]: Picked[]) => {
    setFile(next);
    setMap(null);
    setFacts([]);
    const output = await job.go([next], { to: "geojson" });
    if (output?.kind !== "file") return;
    setFacts(output.facts);
    setMap(draw(JSON.parse(await output.file.blob.text()).features));
  };
  const save = async (to: string) => {
    const output = await job.go([file!], { to });
    if (output?.kind === "file") downloadFile(output.file);
  };
  useDrops("geojson-tools", onBench, (files) => void open(files));

  return (
    <div className="view">
      {!file ? (
        <Picker
          slug="geojson-tools"
          title="Open a map file"
          hint="GeoJSON, GPX or KML. Nothing is sent anywhere."
          onFiles={open}
          accept=".geojson,.json,.gpx,.kml"
        />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null), setMap(null))}>
            {map &&
              (["geojson", "gpx", "kml"] as const).map((to) => (
                <Button key={to} icon={Download} onClick={() => save(to)}>
                  {to === "geojson" ? "GeoJSON" : to.toUpperCase()}
                </Button>
              ))}
          </FileBar>
          <Status job={job} />
          {map && (
            <>
              <p className="caption">{facts.join(" · ")}</p>
              <svg className="pf-svg pf-map" viewBox={map.box} role="img" aria-label="The shapes on a blank map, north upward">
                {map.paths.map((p, i) => (
                  <path key={i} d={p.d} className={p.open ? "open" : undefined}>
                    <title>{p.name}</title>
                  </path>
                ))}
                {map.points.slice(0, 5000).map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={map.unit * 0.8}>
                    <title>{p.name}</title>
                  </circle>
                ))}
              </svg>
              <p className="caption">North is up. There is no background map, so no location leaves this device.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
