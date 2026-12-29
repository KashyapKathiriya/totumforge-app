"use client";
import { Download, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { Area } from "./textdev-common";

const START = {
  html: '<h1>Hello</h1>\n<button id="count">Clicked 0 times</button>',
  css: "body {\n  font-family: system-ui, sans-serif;\n  padding: 16px;\n}",
  js: 'let clicks = 0;\nconst button = document.getElementById("count");\nbutton.onclick = () => {\n  clicks += 1;\n  button.textContent = `Clicked ${clicks} times`;\n  console.log("clicks", clicks);\n};',
};
const draft = savedStore("totumforge.playground", (value): typeof START =>
  isRecord(value)
    ? (Object.fromEntries(Object.entries(START).map(([k, v]) => [k, typeof value[k] === "string" ? value[k] : v])) as typeof START)
    : START,
);

/** Sends console lines and errors to this page. It runs inside the sandbox, ahead of the user's code. */
const BRIDGE = `<script>(() => {
  const show = (value) => {
    if (typeof value === "string") return value;
    if (value instanceof Error) return value.stack || String(value);
    try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
  };
  let sent = 0;
  const send = (level, values) => {
    if (sent++ < 500) parent.postMessage({ playground: level, text: values.map(show).join(" ").slice(0, 2000) }, "*");
  };
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    const original = console[level];
    console[level] = (...values) => { send(level, values); original.apply(console, values); };
  }
  addEventListener("error", (e) => send("error", [e.message + (e.lineno ? " (line " + e.lineno + " of the page)" : "")]));
  addEventListener("unhandledrejection", (e) => send("error", ["Unhandled rejection: " + show(e.reason)]));
  addEventListener("securitypolicyviolation", (e) => send("warn", ["Blocked: " + e.violatedDirective + " " + e.blockedURI]));
})();</script>`;

// A closing tag inside the code must not end the element that holds it.
const inside = (code: string, tag: string) => code.replace(new RegExp(`</(${tag})`, "gi"), "<\\/$1");
const page = ({ html, css, js }: typeof START, bridge = "") =>
  `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${bridge}<style>\n${inside(css, "style")}\n</style>\n</head>\n<body>\n${html}\n<script>\n${inside(js, "script")}\n</script>\n</body>\n</html>\n`;

interface Line {
  id: number;
  level: string;
  text: string;
}

export default function CodePlayground() {
  const code = useStore(draft);
  const set = (key: keyof typeof START) => (value: string) => draft.set({ ...draft.get(), [key]: value });
  // Nothing runs until asked, so that code with an endless loop cannot run again by itself on the next visit.
  const [running, setRunning] = useState<{ source: string; turn: number } | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let next = 0;
    const receive = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const { playground, text } = (event.data ?? {}) as { playground?: unknown; text?: unknown };
      if (typeof playground !== "string" || typeof text !== "string") return;
      const line = { id: ++next, level: playground, text };
      setLines((all) => [...all.slice(-199), line]);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  const start = () => {
    setLines([]);
    setRunning((last) => ({ source: page(code, BRIDGE), turn: (last?.turn ?? 0) + 1 }));
  };
  const save = () => downloadText(page(code), "page.html");
  useActiveTool({ slug: "code-playground", run: start, download: save });

  return (
    <div
      className="view"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          start();
        }
      }}
    >
      <div className="row wrap">
        <Button variant="default" icon={Play} onClick={start} title="Ctrl or Cmd and Enter">
          Run
        </Button>
        <Button icon={Square} disabled={!running} onClick={() => setRunning(null)}>
          Stop
        </Button>
        <Button icon={Download} onClick={save}>
          Export HTML
        </Button>
        <Button
          onClick={() => {
            const before = draft.get();
            draft.set({ html: "", css: "", js: "" });
            setRunning(null);
            toast("Code cleared", () => draft.set(before));
          }}
        >
          Clear
        </Button>
      </div>
      <div className="td-grid">
        <div>
          <Area label="HTML" value={code.html} onChange={set("html")} />
          <Area label="CSS" value={code.css} onChange={set("css")} />
          <Area label="JavaScript" value={code.js} onChange={set("js")} rows={10} />
        </div>
        <div>
          <span className="field-label">Preview</span>
          <div className="td-stage">
            {running ? (
              // Without allow-same-origin the code gets its own empty origin: no storage, cookies or access to this page.
              <iframe
                key={running.turn}
                ref={frame}
                className="td-frame"
                title="Preview"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={running.source}
              />
            ) : (
              <p className="td-frame" style={{ padding: 16 }}>
                Press Run to see the page.
              </p>
            )}
          </div>
          <span className="field-label">Console</span>
          <div className="td-out td-console" role="log" aria-label="Console">
            {lines.map((line) => (
              <div key={line.id} data-level={line.level}>
                {line.level === "log" ? "" : `${line.level}: `}
                {line.text}
              </div>
            ))}
          </div>
          <p className="caption">
            The code runs in a sealed frame. It cannot load files from other sites, use eval, or save anything. An endless loop can freeze the tab.
          </p>
        </div>
      </div>
    </div>
  );
}
