"use client";
import { ArrowDownAZ, ArrowUpAZ } from "lucide-react";
import { useState } from "react";
import { filterRows, lastRow, MOST_SORTED, sortRows, valuesIn, widthOf, type Grid } from "@/bridge/sheet";
import { Button } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { Dialog } from "@/visual/shell/Dialog";

const MOST_CHOICES = 500;
/** A column's letters: 1 is A, 27 is AA. */
const letters = (column: number): string => (column > 26 ? letters(Math.floor((column - 1) / 26)) : "") + String.fromCharCode(65 + ((column - 1) % 26));

/** The rows to begin with: the ones selected, or everything under the headings, short of a line of totals. */
function suggested(grid: Grid, sheet: number) {
  const [top, , bottom] = Array.from(grid.getSelectedView().range);
  if (bottom! > top!) return [Math.max(2, top!), bottom!] as const;
  let last = lastRow(grid, sheet);
  if (last > 2 && /^(grand )?total/i.test(grid.getFormattedCellValue(sheet, last, 1).trim())) last--;
  return [2, Math.max(2, last)] as const;
}

/** `changed` saves the workbook and draws the grid afresh. */
export function SortFilter({ grid, sheet, changed, close }: { grid: Grid; sheet: number; changed: (act: () => void) => void; close: () => void }) {
  const [start] = useState(() => suggested(grid, sheet));
  const [from, setFrom] = useState(String(start[0]));
  const [to, setTo] = useState(String(start[1]));
  const [column, setColumn] = useState(() => grid.getSelectedView().column);
  const [error, setError] = useState("");
  // Values left unticked. Kept by column, since each has its own.
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());

  const first = Math.max(1, Math.floor(Number(from)) || 1);
  const last = Math.min(MOST_SORTED + first - 1, Math.floor(Number(to)) || first);
  const usable = last >= first;
  const width = usable ? Math.max(column, widthOf(grid, sheet, 1, Math.min(last, first + 50))) : column;
  const values = usable ? valuesIn(grid, sheet, first, last, column) : [];

  const run = (act: () => void) => {
    try {
      changed(act);
      close();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That could not be done.");
    }
  };

  return (
    <Dialog className="collab-dialog ss-sort" aria-labelledby="sort-title" onClose={close}>
      <h2 id="sort-title">Sort and filter</h2>
      <div className="row">
        <label>
          From row
          <Input type="number" min={1} value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          To row
          <Input type="number" min={1} value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>
      <Select
        aria-label="Column"
        value={String(column)}
        onChange={(event) => {
          setColumn(Number(event.target.value));
          setOff(new Set());
        }}
      >
        {Array.from({ length: width }, (_, i) => i + 1).map((at) => {
          const heading = first > 1 ? grid.getFormattedCellValue(sheet, first - 1, at) : "";
          return (
            <option key={at} value={String(at)}>
              {heading ? `${letters(at)}: ${heading}` : `Column ${letters(at)}`}
            </option>
          );
        })}
      </Select>
      <div className="row">
        <Button icon={ArrowDownAZ} disabled={!usable} onClick={() => run(() => sortRows(grid, sheet, first, last, column))}>
          Sort A to Z
        </Button>
        <Button icon={ArrowUpAZ} disabled={!usable} onClick={() => run(() => sortRows(grid, sheet, first, last, column, true))}>
          Sort Z to A
        </Button>
      </div>
      <fieldset>
        <legend>Show only rows with</legend>
        {values.length > MOST_CHOICES ? (
          <p className="caption">This column has over {MOST_CHOICES} different values, which is too many to list.</p>
        ) : (
          <div className="ss-values">
            {values.map((value) => (
              <label key={value}>
                <Checkbox
                  checked={!off.has(value)}
                  onCheckedChange={(on) => {
                    const next = new Set(off);
                    if (on) next.delete(value);
                    else next.add(value);
                    setOff(next);
                  }}
                />
                {value || "(empty)"}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <Button
          onClick={() =>
            run(() => {
              const end = Math.max(last, lastRow(grid, sheet));
              grid.setRowsHidden(sheet, 1, end, false);
            })
          }
        >
          Show all rows
        </Button>
        <Button onClick={close}>Cancel</Button>
        <Button variant="default" disabled={!usable || !off.size || off.size === values.length} onClick={() => run(() => filterRows(grid, sheet, first, last, column, new Set(values.filter((value) => !off.has(value)))))}>
          Apply filter
        </Button>
      </div>
    </Dialog>
  );
}
