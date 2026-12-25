import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

interface Task {
  text: string;
  done: boolean;
  /** Spaces in front of the line, which place it under the line above. */
  indent: number;
  children: Task[];
}
interface Section {
  heading: string;
  tasks: Task[];
}

/** A list mark, a tick box, or both. */
const LINE = /^(?:[-*+•]\s+|\d{1,4}[.)]\s+)?(?:(\[[ xX✓✔]?\]|[☐☑☒✅])\s*)?(.*)$/u;

function parse(text: string): Section[] {
  const sections: Section[] = [{ heading: "", tasks: [] }];
  let open: Task[] = [];
  for (const raw of text.split(/\r\n?|\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (/^#{1,6}\s/.test(trimmed)) {
      sections.push({ heading: trimmed, tasks: [] });
      open = [];
      continue;
    }
    const [, box, words] = LINE.exec(trimmed)!;
    if (!words) continue;
    const task = { text: words, done: Boolean(box) && !/^(\[ ?\]|☐)$/.test(box), indent: raw.replace(/\t/g, "    ").search(/\S/), children: [] };
    while (open.length && open.at(-1)!.indent >= task.indent) open.pop();
    (open.at(-1)?.children ?? sections.at(-1)!.tasks).push(task);
    // Very deep lists stay at one level, so that writing them out stays quick.
    if (open.length < 20) open.push(task);
  }
  return sections.filter((section) => section.heading || section.tasks.length);
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.list ?? "");
  if (source.length > 200_000) throw new ToolError("too_large", "The list is over 200,000 characters.", { fix: "Split it into smaller lists." });
  const sections = parse(source);
  if (!sections.some((section) => section.tasks.length))
    throw new ToolError("invalid_input", "There is nothing to tick off.", { fix: "Write one task on each line." });

  const order = String(options.order);
  const arrange = (tasks: Task[]): Task[] => {
    for (const task of tasks) {
      if (options.ticks === "clear") task.done = false;
      if (options.ticks === "all") task.done = true;
      task.children = arrange(task.children);
    }
    if (order === "open") return [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
    if (order === "done") return [...tasks].sort((a, b) => Number(b.done) - Number(a.done));
    if (order === "az") return [...tasks].sort((a, b) => a.text.localeCompare(b.text, "en", { numeric: true, sensitivity: "base" }));
    if (order === "reverse") return [...tasks].reverse();
    return tasks;
  };

  let total = 0;
  let done = 0;
  const style = String(options.style);
  const write = (tasks: Task[], depth: number): string[] =>
    tasks.flatMap((task, i) => {
      total++;
      if (task.done) done++;
      const mark =
        style === "boxes" ? (task.done ? "☑" : "☐") : style === "numbered" ? `${i + 1}. [${task.done ? "x" : " "}]` : `- [${task.done ? "x" : " "}]`;
      return [`${(style === "numbered" ? "   " : "  ").repeat(depth)}${mark} ${task.text}`, ...write(task.children, depth + 1)];
    });
  const out = sections.map((section) => [section.heading, ...write(arrange(section.tasks), 0)].filter(Boolean).join("\n")).join("\n\n");
  return textOutput(out, [`${done} of ${count(total, "task")} done`]);
};
