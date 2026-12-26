"use client";
import { Copy } from "lucide-react";
import { useMemo, type CSSProperties, type ReactNode } from "react";
import type { Output, RecordOutput, TextOutput } from "@/bridge";
import { IconButton } from "./controls";
import { copyText } from "@/visual/lib/output";
import { DiffView } from "./DiffView";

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

/** Each highlight costs an element, so only the first ones are drawn. */
const MAX_MARKS = 3000;
function highlight(value: string, marks: NonNullable<TextOutput["marks"]>): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const { start, end } of marks.slice(0, MAX_MARKS)) {
    if (end > MAX_SHOWN) break;
    parts.push(value.slice(last, start), <mark key={start}>{value.slice(start, end)}</mark>);
    last = end;
  }
  parts.push(value.slice(last, MAX_SHOWN));
  return parts;
}

export function TextView({ value, json, marks, wrap }: { value: string; json?: boolean; marks?: TextOutput["marks"]; wrap?: boolean }) {
  const content = useMemo(() => {
    if (marks?.length) return highlight(value, marks);
    return json && value.length <= MAX_COLORED ? colorJson(value) : value.slice(0, MAX_SHOWN);
  }, [value, json, marks]);
  return (
    <>
      <pre className={wrap ? "wrap" : undefined}>{content}</pre>
      {value.length > MAX_SHOWN && <p className="caption">Only the start is shown here. Copy and download include everything.</p>}
    </>
  );
}

export const Swatch = ({ color }: { color: string }) => <div className="swatch" style={{ "--swatch": color } as CSSProperties} />;

/** Past this a value gets the full width in a narrow pane, under its label. */
const LONG_VALUE = 12;

const RecordView = ({ rows, swatch }: RecordOutput) => (
  <ul className="records">
    {swatch && (
      <li className="swatch-row">
        <Swatch color={swatch} />
      </li>
    )}
    {rows.map(({ label, value, note, tone }, i) => (
      <li key={`${i}-${label}`} data-tone={tone} data-long={value.length > LONG_VALUE || value.includes("\n") || undefined}>
        <span>
          {label}
          {note && <small>{note}</small>}
        </span>
        <code className="num">{value}</code>
        <IconButton
          icon={Copy}
          label={`Copy ${label.toLowerCase()}`}
          onClick={() => copyText(value, value.length > 60 ? "Copied" : `Copied ${value}`)}
        />
      </li>
    ))}
  </ul>
);

export function OutputView({ output }: { output: Output }) {
  if (output.kind === "text") return <TextView value={output.value} json={output.format === "json"} marks={output.marks} wrap={output.wrap} />;
  if (output.kind === "record") return <RecordView {...output} />;
  if (output.kind === "diff") return <DiffView {...output} />;
  return null;
}
