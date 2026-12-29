"use client";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Copy, Download, FileUp, ImageDown } from "lucide-react";
import { useId, useMemo } from "react";
import { useLongText } from "@/visual/components/useLongText";
import { Button } from "@/visual/components/controls";
import { chooseFiles, copyText, downloadFile, downloadText } from "@/visual/lib/output";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { EngineFile } from "@/bridge";
import { drawChart, HEIGHT, mostSeries, WIDTH, type ChartType } from "./chart-svg";
import { kindsOf, MAX_TEXT, readGrid } from "./csv-grid";
import "./data-views.css";
import { Select } from "@/visual/components/Select";

const TYPES: [ChartType, string][] = [
  ["bar", "Bar"],
  ["line", "Line"],
  ["area", "Area"],
  ["scatter", "Scatter"],
  ["histogram", "Histogram"],
];

interface State {
  text: string;
  type: ChartType;
  title: string;
  bins: number;
  /** null lets the table decide. */
  x: number | null;
  y: number[] | null;
}
// Kept while the app is open, so that a look at another tool loses nothing.
const store = createStore<State>({
  text: "month,online,shop\nJan,120,90\nFeb,135,82\nMar,170,95\nApr,160,110\nMay,210,104",
  type: "bar",
  title: "Orders by month",
  bins: 0,
  x: null,
  y: null,
});
const set = (part: Partial<State>) => store.set((now) => ({ ...now, ...part }));
const setText = (text: string) => set({ text, x: null, y: null });

function addFiles([file]: EngineFile[]) {
  if (!file) return false;
  if (file.blob.size > MAX_TEXT) toast(`${file.name} is over 5 MB, too large to chart here.`);
  else
    void file.blob.text().then((text) => {
      if (text.includes("\0") || text.includes("\uFFFD")) toast(`${file.name} is not a UTF-8 text file.`);
      else setText(text);
    });
  return true;
}

/** Draws the SVG on a canvas at twice its size. */
function savePng(svg: string) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image();
  const failed = () => toast("This browser could not make a PNG. Download the SVG instead.");
  image.onload = () => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [WIDTH * 2, HEIGHT * 2];
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => (blob ? downloadFile({ name: "chart.png", blob }) : failed()), "image/png");
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    failed();
  };
  image.src = url;
}

export default function ChartMaker() {
  const id = useId();
  const state = useStore(store);
  const { text, type, title, bins } = state;
  const long = useLongText(text, setText);

  const table = useMemo(() => {
    try {
      const data = readGrid(text);
      return { data, kinds: kindsOf(data), error: "" };
    } catch (error) {
      return { data: null, kinds: [], error: error instanceof Error ? error.message : "That could not be read." };
    }
  }, [text]);

  const numbers = table.kinds.flatMap((kind, i) => (kind === "number" ? [i] : []));
  // The first text column goes along the bottom. A scatter chart needs numbers there.
  const words = table.kinds.findIndex((kind) => kind !== "number");
  const x = state.x ?? (type === "scatter" ? (numbers[0] ?? 0) : Math.max(0, words));
  const usable = numbers.filter((i) => type === "histogram" || i !== x);
  const y = state.y ?? usable.slice(0, mostSeries(type));

  let chart: { svg: string; notes: string[] } | null = null;
  let error = table.error;
  if (table.data)
    try {
      chart = drawChart(table.data, { type, x, y, title, bins });
    } catch (problem) {
      error = problem instanceof Error ? problem.message : "The chart could not be drawn.";
    }

  const copy = () => chart && copyText(chart.svg, "SVG copied");
  const download = () => chart && downloadText(chart.svg, "chart.svg");
  useActiveTool({ slug: "chart-maker", copy, download, addFiles, setText });

  return (
    <div className="view">
      <div className="field">
        <label className="field-label" htmlFor={`${id}-in`}>
          Table, as CSV or cells from a spreadsheet
        </label>
        {long.pager}
        <Textarea className="view-area short mono" id={`${id}-in`} {...long.box} wrap="off" />
        <div className="row">
          <Button icon={FileUp} onClick={() => chooseFiles({ accept: ".csv,.tsv,.txt,text/csv,text/plain" }, addFiles)}>
            Open a file
          </Button>
        </div>
      </div>
      <div className="view-form">
        <label className="field narrow">
          <span className="field-label">Chart</span>
          <Select className="input" value={type} onChange={(event) => set({ type: event.target.value as ChartType, x: null, y: null })}>
            {TYPES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        {type === "histogram" ? (
          <>
            <label className="field wide">
              <span className="field-label">Numbers</span>
              <Select className="input" value={y[0] ?? ""} onChange={(event) => set({ y: [Number(event.target.value)] })}>
                {numbers.map((i) => (
                  <option key={i} value={i}>
                    {table.data?.header[i]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="field narrow">
              <span className="field-label">Bins</span>
              <Input
                type="number"
                min={1}
                max={100}
                placeholder="Auto"
                value={bins || ""}
                onChange={(event) => set({ bins: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })}
              />
            </label>
          </>
        ) : (
          <label className="field wide">
            <span className="field-label">Along the bottom</span>
            <Select className="input" value={x} onChange={(event) => set({ x: Number(event.target.value), y: null })}>
              {table.data?.header.map((name, i) => (
                <option key={i} value={i}>
                  {name || `Column ${i + 1}`}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="field wide">
          <span className="field-label">Title</span>
          <Input value={title} maxLength={80} onChange={(event) => set({ title: event.target.value })} />
        </label>
      </div>
      {type !== "histogram" && (
        <fieldset className="chart-series">
          <legend className="caption">Draw, up to {mostSeries(type)}</legend>
          {usable.map((i) => (
            <label key={i}>
              <Checkbox
                checked={y.includes(i)}
                disabled={!y.includes(i) && y.length >= mostSeries(type)}
                onCheckedChange={(checked) => set({ y: checked ? [...y, i].sort((a, b) => a - b) : y.filter((other) => other !== i) })}
              />
              {table.data?.header[i] || `Column ${i + 1}`}
            </label>
          ))}
        </fieldset>
      )}
      {chart ? (
        // The SVG is built here, with every piece of the table escaped.
        <div className="chart-sheet" dangerouslySetInnerHTML={{ __html: chart.svg }} />
      ) : (
        <p role="status">{error}</p>
      )}
      {chart?.notes.map((note) => (
        <p className="caption" key={note}>
          {note}
        </p>
      ))}
      <div className="row wrap">
        <Button variant="default" icon={Download} disabled={!chart} onClick={download}>
          Download SVG
        </Button>
        <Button icon={ImageDown} disabled={!chart} onClick={() => chart && savePng(chart.svg)}>
          Download PNG
        </Button>
        <Button icon={Copy} disabled={!chart} onClick={copy}>
          Copy SVG
        </Button>
      </div>
    </div>
  );
}
