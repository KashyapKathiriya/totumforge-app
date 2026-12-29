"use client";
import { Copy, Download } from "lucide-react";
import { Button } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { copyText, downloadFile } from "@/visual/lib/output";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { Area, engineText, Field, useEngine } from "./textdev-common";

const PRESETS = [
  ["Allow all", "User-agent: *\nAllow: /\n"],
  ["Block all", "User-agent: *\nDisallow: /\n"],
  ["Keep folders private", "User-agent: *\nDisallow: /admin/\nDisallow: /cart/\n\nSitemap: https://example.com/sitemap.xml\n"],
  [
    "Block some AI crawlers",
    "User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nUser-agent: Google-Extended\nDisallow: /\n\nUser-agent: *\nAllow: /\n",
  ],
] as const;
const START = {
  tab: "robots",
  robots: PRESETS[2][1] as string,
  urls: "https://example.com/ 2026-01-15\nhttps://example.com/tools\nhttps://example.com/contact",
  path: "/admin/users",
  agent: "Googlebot",
};
const draft = savedStore("totumforge.robots-sitemap", (value): typeof START =>
  isRecord(value)
    ? (Object.fromEntries(Object.entries(START).map(([k, v]) => [k, typeof value[k] === "string" ? value[k] : v])) as typeof START)
    : START,
);

export default function RobotsSitemap() {
  const values = useStore(draft);
  const set = (key: keyof typeof START) => (value: string) => draft.set({ ...draft.get(), [key]: value });
  const sitemap = values.tab === "sitemap";
  const check = useEngine("robots-sitemap", sitemap ? null : { mode: "check", robots: values.robots });
  const test = useEngine("robots-sitemap", sitemap ? null : { mode: "test", robots: values.robots, path: values.path, agent: values.agent });
  const map = useEngine("robots-sitemap", sitemap ? { mode: "sitemap", urls: values.urls } : null);
  const result = sitemap ? engineText(map.output) : values.robots;
  const name = sitemap ? "sitemap.xml" : "robots.txt";
  const copy = () => result && copyText(result, `${name} copied`);
  const download = () => result && downloadFile({ name, blob: new Blob([result], { type: sitemap ? "application/xml" : "text/plain" }) });
  useActiveTool({ slug: "robots-sitemap", copy, download });
  const remarks = engineText(check.output);

  return (
    <div className="view">
      <div className="segmented" role="radiogroup" aria-label="File">
        {[
          ["robots", "robots.txt"],
          ["sitemap", "Sitemap"],
        ].map(([id, label]) => (
          <label key={id}>
            <input type="radio" name="robots-tab" checked={values.tab === id} onChange={() => set("tab")(id)} />
            {label}
          </label>
        ))}
      </div>
      {sitemap ? (
        <>
          <Area label="Addresses, one on each line, with an optional date" value={values.urls} onChange={set("urls")} rows={8} />
          {map.error && <ErrorBox error={map.error} />}
          {map.output?.kind === "text" && (
            <p className="caption" role="status">
              {map.output.facts.join(" · ")}
            </p>
          )}
          <pre className="td-out">{result}</pre>
        </>
      ) : (
        <div className="td-grid">
          <div>
            <div className="row wrap">
              {PRESETS.map(([label, text]) => (
                <Button key={label} onClick={() => set("robots")(text)}>
                  {label}
                </Button>
              ))}
            </div>
            <Area label="robots.txt" value={values.robots} onChange={set("robots")} rows={12} />
            {check.error && <ErrorBox error={check.error} />}
            {check.output && (
              <p className="caption" role="status" style={{ whiteSpace: "pre-line" }}>
                {remarks || "No problems found."}
              </p>
            )}
          </div>
          <div>
            <Field label="Crawler" value={values.agent} onChange={set("agent")} />
            <Field label="Path to test" value={values.path} onChange={set("path")} />
            {test.error && <ErrorBox error={test.error} />}
            {test.output?.kind === "text" && (
              <p role="status">
                <strong>{test.output.value}</strong>
                <br />
                <span className="caption">{test.output.facts.join(" · ")}</span>
              </p>
            )}
          </div>
        </div>
      )}
      <div className="row wrap">
        <Button variant="default" icon={Download} disabled={!result} onClick={download}>
          Download {name}
        </Button>
        <Button icon={Copy} disabled={!result} onClick={copy}>
          Copy
        </Button>
      </div>
    </div>
  );
}
