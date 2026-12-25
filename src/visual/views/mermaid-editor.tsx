"use client";
import { Copy, Download, ImageDown } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { Button } from "@/visual/components/controls";
import { useFileUrl } from "@/visual/components/FilePicture";
import { copyText, downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { Area, Select } from "./textdev-common";

const EXAMPLES = [
  ["Flowchart", "flowchart LR\n  A[Order] --> B{In stock?}\n  B -- Yes --> C[Ship]\n  B -- No --> D[Make it]\n  D --> C"],
  [
    "Sequence",
    "sequenceDiagram\n  Customer->>Shop: Order a stool\n  Shop->>Workshop: Build it\n  Workshop-->>Shop: Ready\n  Shop-->>Customer: Collect on Friday",
  ],
  ["Classes", "classDiagram\n  class Tool {\n    +String name\n    +sharpen()\n  }\n  Tool <|-- Chisel\n  Tool <|-- Plane"],
  ["States", "stateDiagram-v2\n  [*] --> Rough\n  Rough --> Planed\n  Planed --> Finished\n  Finished --> [*]"],
  ["Gantt", "gantt\n  title Stool\n  dateFormat YYYY-MM-DD\n  section Build\n  Cut :a, 2026-03-02, 2d\n  Glue :after a, 1d"],
  ["Pie", 'pie title Wood used\n  "Oak" : 45\n  "Ash" : 30\n  "Beech" : 25'],
] as const;
const THEMES = [
  ["default", "Default"],
  ["neutral", "Neutral"],
  ["forest", "Forest"],
  ["dark", "Dark"],
  ["base", "Warm"],
] as const;
const START = { source: EXAMPLES[0][1] as string, theme: "default" };
const draft = savedStore("totumforge.mermaid", (value): typeof START =>
  isRecord(value)
    ? {
        source: typeof value.source === "string" ? value.source : START.source,
        theme: THEMES.some(([id]) => id === value.theme) ? String(value.theme) : "default",
      }
    : START,
);

interface Drawing {
  svg: string;
  width: number;
  height: number;
}
// Mermaid keeps shared state, so drawings are made one at a time.
let queue: Promise<unknown> = Promise.resolve();
let turn = 0;

async function draw(source: string, theme: string): Promise<Drawing> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: theme as "default",
    // Plain SVG text, which every viewer can show and which can become a PNG.
    htmlLabels: false,
    flowchart: { htmlLabels: false },
    suppressErrorRendering: true,
  });
  const id = `mermaid-drawing-${++turn}`;
  try {
    const { svg } = await mermaid.render(id, source);
    const root = new DOMParser().parseFromString(svg, "text/html").querySelector("svg")!;
    const [x, y, width, height] = (root.getAttribute("viewBox") ?? "0 0 800 600").split(/[\s,]+/).map(Number);
    // A fixed size in place of "100%", and a background that goes with the theme.
    root.setAttribute("width", String(Math.ceil(width)));
    root.setAttribute("height", String(Math.ceil(height)));
    root.style.maxWidth = "";
    root.style.backgroundColor = "";
    const back = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [name, value] of Object.entries({ x, y, width, height, fill: theme === "dark" ? "#1e1e1e" : "#ffffff" }))
      back.setAttribute(name, String(value));
    root.insertBefore(back, root.firstChild);
    return { svg: new XMLSerializer().serializeToString(root), width: Math.ceil(width), height: Math.ceil(height) };
  } finally {
    document.getElementById(id)?.remove();
    document.getElementById(`d${id}`)?.remove();
  }
}

async function toPng({ svg, width, height }: Drawing): Promise<Blob> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const scale = Math.min(2, Math.sqrt(30_000_000 / (width * height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
}

export default function MermaidEditor() {
  const values = useStore(draft);
  const source = useDeferredValue(values.source);
  const [drawing, setDrawing] = useState<(Drawing & { blob: Blob }) | null>(null);
  const [error, setError] = useState("");
  const url = useFileUrl(drawing?.blob);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      queue = queue.then(async () => {
        if (!current) return;
        if (!source.trim()) {
          setDrawing(null);
          return setError("");
        }
        if (source.length > 50_000) return setError("This diagram is over 50,000 characters.");
        try {
          const made = await draw(source, values.theme);
          if (!current) return;
          setDrawing({ ...made, blob: new Blob([made.svg], { type: "image/svg+xml" }) });
          setError("");
        } catch (failure) {
          if (current) setError(failure instanceof Error ? failure.message : "This diagram could not be drawn.");
        }
      });
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [source, values.theme]);

  const saveSvg = () => drawing && downloadFile({ name: "diagram.svg", blob: drawing.blob });
  const savePng = () =>
    drawing &&
    toPng(drawing).then(
      (blob) => downloadFile({ name: "diagram.png", blob }),
      () => toast("This browser cannot turn this diagram into a PNG. Save the SVG instead."),
    );
  const copy = () => drawing && copyText(drawing.svg, "SVG copied");
  useActiveTool({ slug: "mermaid-editor", copy, download: saveSvg });

  return (
    <div className="view">
      <div className="row wrap">
        <Button variant="primary" icon={Download} disabled={!drawing} onClick={saveSvg}>
          Save SVG
        </Button>
        <Button icon={ImageDown} disabled={!drawing} onClick={savePng}>
          Save PNG
        </Button>
        <Button icon={Copy} disabled={!drawing} onClick={copy}>
          Copy SVG
        </Button>
      </div>
      <div className="td-grid">
        <div>
          <div className="td-fields">
            <Select
              label="Start from"
              value=""
              onChange={(name) => {
                const before = draft.get();
                const example = EXAMPLES.find(([label]) => label === name);
                if (!example) return;
                draft.set({ ...before, source: example[1] });
                toast(`${name} example`, () => draft.set(before));
              }}
              choices={[["", "An example"], ...EXAMPLES.map(([label]) => [label, label] as const)]}
            />
            <Select label="Theme" value={values.theme} onChange={(theme) => draft.set({ ...draft.get(), theme })} choices={[...THEMES]} />
          </div>
          <Area label="Diagram" value={values.source} onChange={(next) => draft.set({ ...draft.get(), source: next })} rows={16} />
        </div>
        <div>
          {error && (
            <p className="td-out" role="alert">
              {error}
            </p>
          )}
          <div className={`td-stage pad${values.theme === "dark" ? " dark" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- A file in memory, which the image service cannot reach. */}
            {url && drawing && <img src={url} alt="The diagram" width={drawing.width} height={drawing.height} />}
          </div>
        </div>
      </div>
    </div>
  );
}
