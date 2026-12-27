import { createTwoFilesPatch, diffArrays, diffWordsWithSpace } from "diff";
import { ToolError, type DiffRow, type DiffSide, type RunTool } from "../../core/contract";
import { count } from "../../core/text";

/** Equal lines kept around each change when the rest is hidden. */
const CONTEXT = 3;
const LONGEST = 5_000_000;
/** Longer lines are marked as a whole, because comparing their words takes too long. */
const LONGEST_LINE = 5000;
const DIFF_TIME = 8000;

const toLines = (text: string) => {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
};
const tooDifferent = () =>
  new ToolError("too_large", "These texts are too long and too different to compare.", { fix: "Compare a smaller part of each one." });

const whole = (line: number, text: string, changed = false): DiffSide => ({ line, parts: [{ text, changed }] });

/** Marks the words that changed inside a pair of lines. */
function pair(left: DiffSide, right: DiffSide): DiffRow {
  const [a, b] = [left.parts[0].text, right.parts[0].text];
  if (a.length > LONGEST_LINE || b.length > LONGEST_LINE) return { type: "changed", left, right };
  const words = diffWordsWithSpace(a, b);
  // Lines with nothing in common read better without marks all over them.
  if (!words.some((word) => !word.added && !word.removed && word.value.trim())) return { type: "changed", left, right };
  return {
    type: "changed",
    left: { ...left, parts: words.filter((word) => !word.added).map((word) => ({ text: word.value, changed: word.removed })) },
    right: { ...right, parts: words.filter((word) => !word.removed).map((word) => ({ text: word.value, changed: word.added })) },
  };
}

/** Replaces long runs of equal lines with one row that says how many there were. */
function hideEqual(rows: DiffRow[]): DiffRow[] {
  const near = new Set<number>();
  rows.forEach((row, i) => {
    if (row.type === "changed") for (let at = i - CONTEXT; at <= i + CONTEXT; at++) near.add(at);
  });
  const shown: DiffRow[] = [];
  rows.forEach((row, i) => {
    const last = shown.at(-1);
    if (near.has(i)) shown.push(row);
    else if (last?.type === "skipped") last.count++;
    else shown.push({ type: "skipped", count: 1 });
  });
  return shown;
}

export const run: RunTool = (inputs, options) => {
  const [before, after] = [String(inputs.before ?? ""), String(inputs.after ?? "")];
  if (before.length + after.length > LONGEST) throw tooDifferent();
  const [a, b] = [toLines(before), toLines(after)];
  const key = (line: string) => {
    const spaced = options.whitespace ? line.replace(/\s+/g, "") : line;
    return options.case ? spaced.toLowerCase() : spaced;
  };
  const changes = diffArrays(a.map(key), b.map(key), { timeout: DIFF_TIME });
  if (!changes) throw tooDifferent();

  let rows: DiffRow[] = [];
  let [x, y, added, removed] = [0, 0, 0, 0];
  for (let i = 0; i < changes.length; i++) {
    const length = changes[i].value.length;
    if (!changes[i].added && !changes[i].removed) {
      for (let n = 0; n < length; n++, x++, y++) rows.push({ type: "same", left: whole(x + 1, a[x]), right: whole(y + 1, b[y]) });
      continue;
    }
    // A block that was replaced comes as removed lines and added lines, in either order.
    const next = changes[i + 1];
    const replaced = next && (next.added || next.removed);
    const [gone, come] = [changes[i], ...(replaced ? [next] : [])].reduce(
      ([gone, come], part) => (part.removed ? [part.value.length, come] : [gone, part.value.length]),
      [0, 0],
    );
    for (let n = 0; n < Math.max(gone, come); n++) {
      const left = n < gone ? whole(x + n + 1, a[x + n]) : undefined;
      const right = n < come ? whole(y + n + 1, b[y + n]) : undefined;
      rows.push(left && right ? pair(left, right) : { type: "changed", left, right });
    }
    x += gone;
    y += come;
    removed += gone;
    added += come;
    if (replaced) i++;
  }
  const equal = !added && !removed;
  if (options.changes && !equal) rows = hideEqual(rows);

  // The patch always holds the exact changes, so it can be applied even when spaces are ignored on screen.
  const patch = createTwoFilesPatch("original", "changed", before, after, "", "", { context: CONTEXT, timeout: DIFF_TIME });
  if (patch === undefined) throw tooDifferent();
  return {
    kind: "diff",
    rows,
    view: options.view === "unified" ? "unified" : "split",
    patch,
    facts: equal
      ? [
          before === after
            ? "The texts are the same"
            : options.whitespace || options.case
              ? "The same, apart from what you ignore"
              : "The same, apart from line endings",
        ]
      : [`${count(added, "line")} added`, `${removed} removed`],
  };
};
