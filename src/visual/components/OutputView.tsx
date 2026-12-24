"use client";
import { Copy } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import type { Output } from "@/bridge";
import { IconButton } from "./controls";
import { copyText } from "@/visual/lib/output";

/** Longer text is shown without colors, because each colored piece costs an element. */
const MAX_COLORED = 60_000;
/** The page stays fast by showing the start. Copy and download always give everything. */
const MAX_SHOWN = 400_000;
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function colorJson(source: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    parts.push(source.slice(last, match.index));
    const [whole, string, colon] = match;
    parts.push(
      <span key={match.index} className={string ? (colon ? "key" : "string") : "literal"}>
        {string && colon ? string : whole}
      </span>,
    );
    if (string && colon) parts.push(colon);
    last = match.index + whole.length;
  }
  parts.push(source.slice(last));
  return parts;
}

export function TextView({ value, json }: { value: string; json?: boolean }) {
  const content = useMemo(() => (json && value.length <= MAX_COLORED ? colorJson(value) : value.slice(0, MAX_SHOWN)), [value, json]);
  return (
    <>
      <pre>{content}</pre>
      {value.length > MAX_SHOWN && <p className="caption">Only the start is shown here. Copy and download include everything.</p>}
    </>
  );
}

const RecordView = ({ rows }: { rows: { label: string; value: string }[] }) => (
  <ul className="records">
    {rows.map(({ label, value }) => (
      <li key={label}>
        <span>{label}</span>
        <code className="num">{value}</code>
        <IconButton icon={Copy} label={`Copy ${label.toLowerCase()}`} onClick={() => copyText(value, `Copied ${value}`)} />
      </li>
    ))}
  </ul>
);

export function OutputView({ output }: { output: Output }) {
  if (output.kind === "text") return <TextView value={output.value} json={output.format === "json"} />;
  if (output.kind === "record") return <RecordView rows={output.rows} />;
  return null;
}
