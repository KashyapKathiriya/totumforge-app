"use client";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { copyText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";

interface LogPage {
  rows: { line: number; level: string; time: number | null; text: string }[];
  matched: number;
  total: number;
  counts: Record<string, number>;
  first: number | null;
  last: number | null;
}
const PAGE = 500;
const LEVELS = [
  ["error", "Error"],
  ["warn", "Warning"],
  ["info", "Info"],
  ["debug", "Debug"],
  ["other", "Other"],
];
// A syslog line gives no year, so the year 2000 stands in for it and is left out.
const stamp = (time: number) =>
  new Date(time)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ")
    .replace(/^2000-/, "");
const START = { search: "", regex: false, levels: "", from: "", to: "", page: 0 };

export default function LogViewer({ onBench }: ViewProps) {
  const job = useJob("log-viewer");
  const [file, setFile] = useState<Picked | null>(null);
  const [filter, setFilter] = useState(START);
  const [data, setData] = useState<LogPage | null>(null);

  const show = async (target: Picked, next: typeof START) => {
    setFilter(next);
    const found = read<LogPage>(await job.go([target], next));
    if (found) setData(found);
  };
  const open = ([next]: Picked[]) => {
    setFile(next);
    setData(null);
    void show(next, START);
  };
  useDrops("log-viewer", onBench, open);
  const wanted = new Set(filter.levels.split(",").filter(Boolean));
  const set = (part: Partial<typeof START>) => setFilter({ ...filter, ...part });

  return (
    <div className="view">
      {!file ? (
        <Picker slug="log-viewer" title="Open a log" hint="Plain text up to 1 GB, read in pieces on this device." onFiles={open} />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null), setData(null))} />
          <form
            className="pf-controls"
            onSubmit={(event) => {
              event.preventDefault();
              void show(file, { ...filter, page: 0 });
            }}
          >
            <label>
              Search
              <Input value={filter.search} onChange={(e) => set({ search: e.target.value })} />
            </label>
            <label className="check">
              <Checkbox checked={filter.regex} onCheckedChange={(checked) => set({ regex: checked })} /> Regular expression
            </label>
            <label>
              From
              <Input placeholder="2026-03-14 09:00" value={filter.from} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label>
              To
              <Input placeholder="2026-03-14 10:00" value={filter.to} onChange={(e) => set({ to: e.target.value })} />
            </label>
            <Button type="submit" variant="default">
              Filter
            </Button>
          </form>
          {data && (
            <div className="row pf-controls" role="group" aria-label="Levels">
              {LEVELS.map(([value, label]) => (
                <label key={value} className="check">
                  <Checkbox
                    checked={wanted.has(value)}
                    onCheckedChange={() => {
                      const next = new Set(wanted);
                      if (!next.delete(value)) next.add(value);
                      void show(file, { ...filter, levels: [...next].join(), page: 0 });
                    }}
                  />{" "}
                  {label} <span className="num">{data.counts[value].toLocaleString("en")}</span>
                </label>
              ))}
            </div>
          )}
          <Status job={job} />
          {data && (
            <>
              <p className="caption num" role="status">
                {data.matched.toLocaleString("en")} of {data.total.toLocaleString("en")} lines
                {data.first !== null && data.last !== null && ` · ${stamp(data.first)} to ${stamp(data.last)} (UTC if the log names a zone)`}
              </p>
              <ol className="pf-log pf-scroll" tabIndex={0} aria-label="Log lines">
                {data.rows.map((row) => (
                  <li key={row.line} data-level={row.level}>
                    <span>{row.line}</span>
                    <span>{row.level === "other" ? "" : row.level}</span>
                    <span>{row.text}</span>
                  </li>
                ))}
              </ol>
              <div className="row">
                <Button icon={ChevronLeft} disabled={!filter.page} onClick={() => show(file, { ...filter, page: filter.page - 1 })}>
                  Earlier
                </Button>
                <span className="caption num">
                  Page {filter.page + 1} of {Math.max(1, Math.ceil(data.matched / PAGE))}
                </span>
                <Button
                  icon={ChevronRight}
                  disabled={(filter.page + 1) * PAGE >= data.matched}
                  onClick={() => show(file, { ...filter, page: filter.page + 1 })}
                >
                  Later
                </Button>
                <Button icon={Copy} onClick={() => copyText(data.rows.map((r) => r.text).join("\n"))}>
                  Copy this page
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
