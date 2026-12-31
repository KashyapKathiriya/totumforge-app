"use client";
import { Download, ImageDown, Trash2 } from "lucide-react";
import { useState } from "react";
import { lastRow, widthOf, type Grid } from "@/bridge/sheet";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { downloadText } from "@/visual/lib/output";
import { Dialog } from "@/visual/shell/Dialog";
import { savePng } from "./chart-png";
import { drawChart, mostSeries } from "./chart-svg";
import { kindsOf } from "./csv-grid";

export type SheetChartType = "bar" | "line" | "area" | "scatter";
/** A chart of a block of cells. The first row of the block names the series, the first column goes along the bottom. */
export interface SheetChart {
  id: string;
  sheet: number;
  top: number;
  left: number;
  bottom: number;
  right: number;
  type: SheetChartType;
  title: string;
}

const TYPES: [SheetChartType, string][] = [
  ["bar", "Bar"],
  ["line", "Line"],
  ["area", "Area"],
  ["scatter", "Scatter"],
];
const MOST_COLUMNS = 40;
export const MOST_CHARTS = 12;

/** Saved charts that can still be drawn. */
export const cleanCharts = (value: unknown): SheetChart[] =>
  (Array.isArray(value) ? (value as Partial<SheetChart>[]) : [])
    .filter(
      (c) =>
        c &&
        typeof c.id === "string" &&
        typeof c.title === "string" &&
        TYPES.some(([type]) => type === c.type) &&
        [c.sheet, c.top, c.left, c.bottom, c.right].every((n) => Number.isInteger(n) && n! >= 0) &&
        c.bottom! > c.top! &&
        c.right! >= c.left!,
    )
    .slice(0, MOST_CHARTS) as SheetChart[];

const letters = (column: number): string => (column > 26 ? letters(Math.floor((column - 1) / 26)) : "") + String.fromCharCode(65 + ((column - 1) % 26));
const rangeName = (c: Pick<SheetChart, "top" | "left" | "bottom" | "right">) => `${letters(c.left)}${c.top}:${letters(c.right)}${c.bottom}`;
function readRange(text: string) {
  const found = /^\s*([A-Z]{1,2})(\d{1,6})\s*:\s*([A-Z]{1,2})(\d{1,6})\s*$/i.exec(text);
  if (!found) return null;
  const column = (name: string) => [...name.toUpperCase()].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0);
  const [a, b] = [column(found[1]!), column(found[3]!)];
  const [c, d] = [Number(found[2]), Number(found[4])];
  return { left: Math.min(a, b), right: Math.min(Math.max(a, b), Math.min(a, b) + MOST_COLUMNS - 1), top: Math.max(1, Math.min(c, d)), bottom: Math.min(Math.max(c, d), Math.min(c, d) + 2000) };
}

function draw(grid: Grid, chart: SheetChart) {
  const rows: string[][] = [];
  for (let row = chart.top; row <= chart.bottom; row++)
    rows.push(Array.from({ length: chart.right - chart.left + 1 }, (_, i) => grid.getFormattedCellValue(chart.sheet, row, chart.left + i)));
  const [header = [], ...body] = rows;
  // Empty rows at the end of the block are not points.
  while (body.length && body.at(-1)!.every((cell) => cell === "")) body.pop();
  const data = { header, rows: body };
  const numbers = kindsOf(data).flatMap((kind, i) => (kind === "number" ? [i] : []));
  const y = numbers.filter((i) => i !== 0).slice(0, mostSeries(chart.type));
  return drawChart(data, { type: chart.type, x: 0, y: y.length ? y : numbers, title: chart.title, bins: 0 });
}

/** What the dialog starts with: the selected block, or the whole table without a line of totals. */
function suggested(grid: Grid, sheet: number) {
  const [top, left, bottom, right] = Array.from(grid.getSelectedView().range) as [number, number, number, number];
  if (bottom > top) return { top, left, bottom, right };
  let last = lastRow(grid, sheet);
  if (last > 2 && /^(grand )?total/i.test(grid.getFormattedCellValue(sheet, last, 1).trim())) last--;
  return { top: 1, left: 1, bottom: Math.max(2, last), right: Math.max(2, widthOf(grid, sheet, 1, Math.min(last, 50))) };
}

export function AddChart({ grid, sheet, add, close }: { grid: Grid; sheet: number; add: (chart: SheetChart) => void; close: () => void }) {
  const [range, setRange] = useState(() => rangeName(suggested(grid, sheet)));
  const [type, setType] = useState<SheetChartType>("bar");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog className="collab-dialog ss-sort" aria-labelledby="chart-title" onClose={close}>
      <h2 id="chart-title">Add a chart</h2>
      <form
        className="ss-sort"
        onSubmit={(event) => {
          event.preventDefault();
          const block = readRange(range);
          if (!block || block.bottom === block.top) return setError("Write the cells as two corners, such as A1:C5, with a row of headings on top.");
          const chart = { id: crypto.randomUUID(), sheet, ...block, type, title: title.trim() };
          try {
            draw(grid, chart);
          } catch (problem) {
            return setError(problem instanceof Error ? problem.message : "That chart could not be drawn.");
          }
          add(chart);
          close();
        }}
      >
        <label>
          Cells
          <Input value={range} onChange={(event) => setRange(event.target.value)} />
        </label>
        <Select aria-label="Kind of chart" value={type} onChange={(event) => setType(event.target.value as SheetChartType)}>
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <label>
          Title
          <Input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <Button onClick={close}>Cancel</Button>
          <Button variant="default" type="submit">
            Add chart
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** The charts of the open sheet, drawn from the cells as they are now. */
export function Charts({ grid, charts, remove }: { grid: Grid; charts: SheetChart[]; remove: (id: string) => void }) {
  return (
    <section className="ss-charts" aria-label="Charts">
      {charts.map((chart) => {
        let svg = "";
        let problem = "";
        try {
          svg = draw(grid, chart).svg;
        } catch (error) {
          problem = error instanceof Error ? error.message : "This chart could not be drawn.";
        }
        const name = chart.title || `Chart of ${rangeName(chart)}`;
        return (
          <figure key={chart.id}>
            {/* The SVG is built here, with every piece of the table escaped. */}
            {svg ? <div className="chart-sheet" dangerouslySetInnerHTML={{ __html: svg }} /> : <p role="status">{problem}</p>}
            <figcaption>
              <span className="caption">{rangeName(chart)}</span>
              <span className="grow" />
              <IconButton label={`Download ${name} as PNG`} icon={ImageDown} disabled={!svg} onClick={() => savePng(svg)} />
              <IconButton label={`Download ${name} as SVG`} icon={Download} disabled={!svg} onClick={() => downloadText(svg, "chart.svg")} />
              <IconButton label={`Remove ${name}`} icon={Trash2} onClick={() => remove(chart.id)} />
            </figcaption>
          </figure>
        );
      })}
    </section>
  );
}
