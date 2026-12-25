"use client";
import type { ReactNode } from "react";
import type { DiffOutput, DiffRow, DiffSide } from "@/bridge";
import { cn } from "@/visual/lib/cn";
import { plural } from "@/visual/lib/plural";

/** Every line costs a few elements. Copy and download always give the whole patch. */
const MAX_ROWS = 3000;

const Side = ({ side, kind }: { side?: DiffSide; kind?: "gone" | "come" }) => (
  <>
    <td className="n">{side?.line}</td>
    <td className={side ? kind : "none"}>
      {side && kind && <span className="sr-only">{kind === "gone" ? "Removed: " : "Added: "}</span>}
      {side?.parts.map((part, i) => (part.changed ? <mark key={i}>{part.text}</mark> : part.text))}
    </td>
  </>
);
const Skipped = ({ count, columns }: { count: number; columns: number }) => (
  <tr className="skipped">
    <td colSpan={columns}>{plural(count, "equal line")}</td>
  </tr>
);

const Split = ({ rows }: { rows: DiffRow[] }) =>
  rows.map((row, i) =>
    row.type === "skipped" ? (
      <Skipped key={i} count={row.count} columns={4} />
    ) : (
      <tr key={i}>
        <Side side={row.left} kind={row.type === "changed" ? "gone" : undefined} />
        <Side side={row.right} kind={row.type === "changed" ? "come" : undefined} />
      </tr>
    ),
  );

/** One column. In each block of changes, what went comes before what came. */
function Unified({ rows }: { rows: DiffRow[] }) {
  const lines: ReactNode[] = [];
  const line = (side: DiffSide, kind?: "gone" | "come") => (
    <tr key={lines.length}>
      <Side side={side} kind={kind} />
    </tr>
  );
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.type === "skipped") lines.push(<Skipped key={lines.length} count={row.count} columns={2} />);
    else if (row.type === "same") lines.push(line(row.right!));
    else {
      const block = [row];
      for (let next = rows[i + 1]; next?.type === "changed"; next = rows[++i + 1]) block.push(next);
      for (const { left } of block) if (left) lines.push(line(left, "gone"));
      for (const { right } of block) if (right) lines.push(line(right, "come"));
    }
  }
  return lines;
}

export function DiffView({ rows, view }: DiffOutput) {
  const shown = rows.slice(0, MAX_ROWS);
  return (
    <>
      <table className={cn("diff", view)}>
        <tbody>{view === "split" ? <Split rows={shown} /> : <Unified rows={shown} />}</tbody>
      </table>
      {rows.length > MAX_ROWS && <p className="caption">Only the start is shown here. Copy and download include every change.</p>}
    </>
  );
}
