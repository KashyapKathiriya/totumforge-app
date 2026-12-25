import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count } from "../../core/text";
import { TASKS, type Task } from "./data";

// Words that say nothing about the task.
const FILLER = new Set("a an and can do from git how i in is it my of on please the to want with".split(" "));
const SHOWN = 12;

const stem = (word: string) => (word.length > 4 ? word.replace(/(ing|es|ed|s|e)$/, "") : word);
const split = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}-]+/gu) ?? [];

function score({ task, words, commands }: Task, wanted: string[]): number {
  const title = split(task);
  const extra = split(words);
  const code = split(commands);
  return wanted.reduce((sum, word) => {
    const root = stem(word);
    const has = (list: string[]) => list.some((w) => w === word || (root.length > 2 && w.startsWith(root)));
    return sum + (has(title) ? 4 : has(extra) ? 2 : has(code) ? 1 : 0);
  }, 0);
}

export const run: RunTool = (inputs) => {
  const query = String(inputs.task ?? "").trim();
  const fix = "Describe the task, such as “undo last commit” or “delete branch”.";
  if (!query) throw new ToolError("invalid_input", "There is nothing to search for.", { fix });
  if (query.length > 200) throw new ToolError("too_large", "This search is too long.", { fix: "Use a few words." });
  const all = split(query);
  const wanted = all.filter((word) => !FILLER.has(word));
  const scored = TASKS.map((entry) => ({ entry, points: score(entry, wanted.length ? wanted : all) })).filter((m) => m.points > 0);
  if (!scored.length) throw new ToolError("invalid_input", "No task matches those words.", { fix });
  // Keeps out entries that only share one weak word.
  const best = Math.max(...scored.map((m) => m.points));
  const found = scored
    .filter((m) => m.points >= best / 2)
    .sort(
      (a, b) =>
        b.points - a.points || Number(Boolean(a.entry.warning)) - Number(Boolean(b.entry.warning)) || a.entry.task.length - b.entry.task.length,
    );

  const rows: RecordRow[] = found.slice(0, SHOWN).map(({ entry }) => ({
    label: entry.task,
    value: entry.warning ? `${entry.commands}\n# Warning: ${entry.warning}` : entry.commands,
    note: entry.warning ? "Destructive" : undefined,
    tone: entry.warning ? "bad" : undefined,
  }));
  const risky = rows.filter((row) => row.tone === "bad").length;
  const facts = [count(rows.length, "task")];
  if (risky) facts.push(`${risky} destructive: read the warning`);
  return { kind: "record", rows, facts };
};
