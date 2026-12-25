import { ToolError, type RecordRow, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { decide, parseRule, type Rule } from "./match";
import { TEMPLATES } from "./templates";

const names = new Map(Object.entries(TEMPLATES).flatMap(([id, { title, also }]) => [id, title.toLowerCase(), ...also].map((n) => [n, id] as const)));
const list = `Choose from: ${Object.keys(TEMPLATES).join(", ")}.`;

export const run: RunTool = (inputs, options) => {
  const typed = String(inputs.templates ?? "");
  const own = String(inputs.own ?? "");
  const paths = String(inputs.paths ?? "");
  if (typed.length > 5000 || own.length > 20_000 || paths.length > 20_000)
    throw new ToolError("too_large", "This is too long.", { fix: "Use fewer rules or paths." });

  const chosen = new Set<string>();
  for (const word of typed
    .split(/[\n,]+/)
    .map((w) => w.trim())
    .filter(Boolean)) {
    const id = names.get(word.toLowerCase());
    if (!id) throw new ToolError("invalid_input", `There is no template called “${word.slice(0, 30)}”.`, { fix: list });
    chosen.add(id);
  }

  const seen = new Set<string>();
  let repeats = 0;
  const sections = [...chosen].map((id) => ({ title: TEMPLATES[id].title, lines: TEMPLATES[id].rules.split("\n") }));
  const extra = own.split(/\r?\n/).filter((line) => parseRule(line));
  if (extra.length) sections.push({ title: "Your own rules", lines: extra });
  if (!sections.length) throw new ToolError("invalid_input", "No templates are chosen.", { fix: `Type names such as node, macos. ${list}` });

  const written = sections.flatMap(({ title, lines }) => {
    const fresh = lines.filter((line) => {
      // A repeated "!" rule stays, because it has to come after the rule it undoes.
      if (!line.startsWith("!") && seen.has(line)) return (repeats++, false);
      seen.add(line);
      return true;
    });
    if (!fresh.length) return [];
    return [options.comments ? [`# ${title}`, ...fresh].join("\n") : fresh.join("\n")];
  });
  const file = written.join(options.comments ? "\n\n" : "\n");
  const rules = file
    .split("\n")
    .map(parseRule)
    .filter((rule): rule is Rule => rule !== null);

  if (options.mode !== "test") {
    const facts = [count(rules.length, "rule")];
    if (repeats) facts.push(`${count(repeats, "repeat")} removed`);
    return textOutput(`${file}\n`, facts);
  }

  const tested = paths
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!tested.length)
    throw new ToolError("invalid_input", "There are no paths to test.", { fix: "Write one path on each line, such as src/app.log." });
  if (tested.length > 200 || tested.some((p) => p.length > 500) || rules.length > 1000)
    throw new ToolError("too_large", "This is too much to test at once.", { fix: "Test up to 200 short paths against up to 1,000 rules." });
  let ignored = 0;
  const rows: RecordRow[] = tested.map((path) => {
    const rule = decide(rules, path);
    const out = Boolean(rule && !rule.keep);
    if (out) ignored++;
    return {
      label: path,
      value: out ? `Ignored by ${rule!.text}` : rule ? `Kept by ${rule.text}` : "Kept, no rule matches",
      tone: out ? "bad" : "good",
    };
  });
  return { kind: "record", rows, facts: [count(tested.length, "path"), `${ignored} ignored`] };
};
