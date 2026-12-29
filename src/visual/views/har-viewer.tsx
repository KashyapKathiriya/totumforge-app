"use client";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Download, X } from "lucide-react";
import { useMemo, useState } from "react";
import { run, ToolError, type EngineFile, type ToolErrorInfo } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { engineText, Field, OpenButton, Select, useEngine } from "./textdev-common";

interface Entry {
  method: string;
  url: string;
  status: number;
  type: string;
  size: number;
  start: number;
  time: number;
  timings: [string, number][];
  requestHeaders: [string, string][];
  responseHeaders: [string, string][];
}

const header = (name: string, value: string) => ({ name, value });
const request = (at: number, time: number, method: string, url: string, status: number, mimeType: string, size: number) => ({
  startedDateTime: new Date(Date.UTC(2026, 0, 1) + at).toISOString(),
  time,
  request: { method, url, headers: [header("Accept", "*/*"), header("Cookie", "sid=example")] },
  response: { status, headers: [header("Content-Type", mimeType)], content: { mimeType, size }, _transferSize: size },
  timings: { blocked: time * 0.1, wait: time * 0.6, receive: time * 0.3 },
});
const SAMPLE = JSON.stringify({
  log: {
    version: "1.2",
    entries: [
      request(0, 120, "GET", "https://shop.example.com/", 200, "text/html", 14200),
      request(130, 80, "GET", "https://shop.example.com/app.js", 200, "text/javascript", 88000),
      request(135, 60, "GET", "https://shop.example.com/style.css", 200, "text/css", 9100),
      request(220, 240, "GET", "https://shop.example.com/api/tools?token=example", 200, "application/json", 3100),
      request(230, 90, "GET", "https://shop.example.com/missing.png", 404, "image/png", 300),
    ],
  },
});
const MAX_FILE = 50 * 1024 * 1024;
const COLORS: Record<string, string> = {
  blocked: "#9aa3b2",
  dns: "#0c9be8",
  connect: "#f5b400",
  send: "#7b30c9",
  wait: "#04a47e",
  receive: "#1650ea",
};
const bytes = (n: number) => (n < 1024 ? `${Math.round(n)} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);
const ms = (n: number) => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(2)} s`);

function Row({ entry, total }: { entry: Entry; total: number }) {
  const [open, setOpen] = useState(false);
  const spent = entry.timings.reduce((sum, [, t]) => sum + t, 0);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span className="td-method">{entry.method}</span>
        <span title={entry.url}>{entry.url}</span>
        <span>{entry.status || "failed"}</span>
        <span className="num">{bytes(entry.size)}</span>
        <span className="num">{ms(entry.time)}</span>
        <span className="td-bar" aria-hidden>
          <i style={{ left: `${(entry.start / total) * 100}%`, width: `${(entry.time / total) * 100}%`, background: COLORS.wait }}>
            {entry.timings.map(([name, t]) => (t ? <b key={name} style={{ width: `${(t / spent) * 100}%`, background: COLORS[name] }} /> : null))}
          </i>
        </span>
      </summary>
      {open && (
        <div>
          <code>{entry.url}</code>
          <p>
            Starts at {ms(entry.start)}.{" "}
            {entry.timings
              .filter(([, t]) => t)
              .map(([name, t]) => `${name} ${ms(t)}`)
              .join(", ")}
          </p>
          {(
            [
              ["Request headers", entry.requestHeaders],
              ["Response headers", entry.responseHeaders],
            ] as const
          ).map(([title, list]) => (
            <div key={title}>
              <p className="caption">{title}</p>
              <pre className="td-out">{list.map(([name, value]) => `${name}: ${value}`).join("\n")}</pre>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

export default function HarViewer({ onBench }: ViewProps) {
  // A HAR file holds sign-in cookies, so it is never saved.
  const [source, setSource] = useState<EngineFile | string>("");
  const [filter, setFilter] = useState("");
  const [type, setType] = useState("all");
  const [bodies, setBodies] = useState(false);
  const [cleanError, setCleanError] = useState<ToolErrorInfo | null>(null);
  const { output, error } = useEngine("har-viewer", source ? { har: source } : null);
  const entries = useMemo(() => (output ? (JSON.parse(engineText(output)) as Entry[]) : null), [output]);

  const open = (file: EngineFile) => {
    if (file.blob.size > MAX_FILE) return toast(`${file.name} is larger than 50 MB.`);
    setCleanError(null);
    setSource(file);
  };
  const save = () => {
    if (!source) return;
    run("har-viewer", { har: source, action: "clean", bodies: bodies ? "keep" : "drop" }, {}).then(
      ({ output }) => downloadText(engineText(output), "cleaned.har"),
      (failure: unknown) => setCleanError(failure instanceof ToolError ? failure.info : null),
    );
  };
  useActiveTool({
    slug: "har-viewer",
    download: save,
    addFiles: onBench
      ? undefined
      : ([file]) => {
          if (file) open(file);
          return Boolean(file);
        },
  });

  const wanted = filter.trim().toLowerCase();
  const shown =
    entries?.filter(
      (e) => (type === "all" || (type === "errors" ? !e.status || e.status >= 400 : e.type === type)) && e.url.toLowerCase().includes(wanted),
    ) ?? [];
  const total = Math.max(1, ...shown.map((e) => e.start + e.time));
  const size = shown.reduce((sum, e) => sum + e.size, 0);

  return (
    <div className="view">
      <div className="row wrap">
        <OpenButton accept=".har,.json" onFile={open} label="Open HAR file" />
        <Button onClick={() => setSource(SAMPLE)}>Try a sample</Button>
        <Button icon={X} disabled={!source} onClick={() => setSource("")}>
          Clear
        </Button>
      </div>
      {error && <ErrorBox error={error} />}
      {cleanError && <ErrorBox error={cleanError} />}
      {!source && <p className="caption">Save a HAR file from the Network panel of your browser, then open it here. It stays on this device.</p>}
      {entries && (
        <>
          <div className="td-fields">
            <Field label="Filter by address" value={filter} onChange={setFilter} />
            <Select
              label="Show"
              value={type}
              onChange={setType}
              choices={[
                ["all", "Everything"],
                ["errors", "Errors only"],
                ["page", "Pages"],
                ["data", "Data"],
                ["script", "Scripts"],
                ["style", "Styles"],
                ["image", "Images"],
                ["font", "Fonts"],
                ["other", "Other"],
              ]}
            />
          </div>
          <p className="caption" role="status">
            {shown.length} of {entries.length} requests · {bytes(size)} · {ms(shown.length ? total : 0)}
          </p>
          <div className="td-rows td-har">
            {shown.slice(0, 500).map((entry, i) => (
              <Row key={`${i} ${entry.start} ${entry.url}`} entry={entry} total={total} />
            ))}
          </div>
          {shown.length > 500 && <p className="caption">The first 500 are shown. Filter to find others.</p>}
          <p className="caption">Bars: grey waiting to start, blue DNS, yellow connecting, green waiting for the server, dark blue receiving.</p>
          <label className="switch">
            Keep request and response bodies in the copy
            <Checkbox checked={bodies} onCheckedChange={(checked) => setBodies(checked)} />
          </label>
          <p className="caption">
            The cleaned copy drops cookies and hides credentials it recognizes. Names, emails and unusual secrets can remain, so read it before you
            share it.
          </p>
          <div>
            <Button variant="default" icon={Download} onClick={save}>
              Save cleaned copy
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
