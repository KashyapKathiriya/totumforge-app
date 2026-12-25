import { createTwoFilesPatch, diffArrays, diffWordsWithSpace } from "diff";
import { ToolError, type DiffOutput, type DiffRow, type DiffSide } from "../../core/contract";
import { count } from "../../core/text";

const CONTEXT = 3;
const whole = (line: number, text: string, changed = false): DiffSide => ({ line, parts: [{ text, changed }] });

function pair(left: DiffSide, right: DiffSide): DiffRow {
  const [a, b] = [left.parts[0].text, right.parts[0].text];
  if (a.length > 2000 || b.length > 2000) return { type: "changed", left, right };
  const words = diffWordsWithSpace(a, b);
  if (!words.some((word) => !word.added && !word.removed && word.value.trim())) return { type: "changed", left, right };
  return {
    type: "changed",
    left: { ...left, parts: words.filter((w) => !w.added).map((w) => ({ text: w.value, changed: w.removed })) },
    right: { ...right, parts: words.filter((w) => !w.removed).map((w) => ({ text: w.value, changed: w.added })) },
  };
}

export function compareLines(a: string[], b: string[], names: [string, string]): DiffOutput {
  const changes = diffArrays(a, b, { timeout: 8000 });
  if (!changes)
    throw new ToolError("too_large", "These documents are too long and too different to compare.", { fix: "Compare a few pages at a time." });
  const rows: DiffRow[] = [];
  let [x, y, added, removed] = [0, 0, 0, 0];
  for (let i = 0; i < changes.length; i++) {
    const part = changes[i];
    if (!part.added && !part.removed) {
      for (let n = 0; n < part.value.length; n++, x++, y++) rows.push({ type: "same", left: whole(x + 1, a[x]), right: whole(y + 1, b[y]) });
      continue;
    }
    const next = changes[i + 1];
    const both = next && (next.added || next.removed) ? [part, next] : [part];
    const gone = both.find((p) => p.removed)?.value.length ?? 0;
    const come = both.find((p) => p.added)?.value.length ?? 0;
    for (let n = 0; n < Math.max(gone, come); n++) {
      const left = n < gone ? whole(x + n + 1, a[x + n], true) : undefined;
      const right = n < come ? whole(y + n + 1, b[y + n], true) : undefined;
      rows.push(left && right ? pair(whole(left.line, a[x + n]), whole(right.line, b[y + n])) : { type: "changed", left, right });
    }
    x += gone;
    y += come;
    removed += gone;
    added += come;
    i += both.length - 1;
  }
  const near = new Set<number>();
  rows.forEach((row, i) => {
    if (row.type === "changed") for (let at = i - CONTEXT; at <= i + CONTEXT; at++) near.add(at);
  });
  const shown: DiffRow[] = [];
  rows.forEach((row, i) => {
    const last = shown.at(-1);
    if (near.has(i) || (!added && !removed)) shown.push(row);
    else if (last?.type === "skipped") last.count++;
    else shown.push({ type: "skipped", count: 1 });
  });
  const patch = createTwoFilesPatch(names[0], names[1], `${a.join("\n")}\n`, `${b.join("\n")}\n`, "", "", { context: CONTEXT }) ?? "";
  return {
    kind: "diff",
    rows: shown,
    view: "split",
    patch,
    facts: added || removed ? [`${count(added, "line")} added`, `${removed} removed`] : ["The text is the same"],
  };
}
