/** A schedule of tasks over days: what a Gantt chart and a roadmap both draw. Dates are YYYY-MM-DD, counted in UTC days. */
import Papa from "papaparse";
import { xmlText } from "../core/xml-text";

export const MOST_TASKS = 500;
const MOST_DAYS = 3660;

export const TINTS = ["#2f6fb5", "#177a5b", "#a66a00", "#b4453c", "#7a55a8", "#0f7f8c"];

export interface Task {
  id: string;
  title: string;
  /** The earliest day it may start. */
  start: string;
  /** Days it takes, both ends counted. 0 is a milestone. */
  days: number;
  done: number;
  lane: string;
  /** The task that must finish first. */
  after?: string;
}
export interface Schedule {
  name: string;
  tasks: Task[];
}

export const newTask = (part: Partial<Task> = {}): Task => ({ id: `t${Math.random().toString(36).slice(2, 9)}`, title: "", start: today(), days: 5, done: 0, lane: "", ...part });

const DAY = 86_400_000;
export const toDay = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY);
export const toDate = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
export const today = () => toDate(Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / DAY));
export const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(toDay(value)) && toDate(toDay(value)) === value && value > "1970" && value < "2200";

/** Checks data from outside, such as a saved file. Null when it is no schedule. */
export function cleanSchedule(value: unknown): Schedule | null {
  const from = value as Partial<Schedule> | null;
  if (!from || !Array.isArray(from.tasks)) return null;
  const ids = new Set<string>();
  const words = (text: unknown) => (typeof text === "string" ? text.slice(0, 200) : "");
  const whole = (n: unknown, most: number, fallback: number) => (Number.isFinite(Number(n)) && n !== "" && n !== null ? Math.max(0, Math.min(most, Math.round(Number(n)))) : fallback);
  const tasks = from.tasks.slice(0, MOST_TASKS).map((task) => {
    const clean = newTask({
      title: words(task?.title),
      start: isDate(task?.start) ? task.start : today(),
      days: whole(task?.days, MOST_DAYS, 1),
      done: whole(task?.done, 100, 0),
      lane: words(task?.lane),
    });
    if (typeof task?.id === "string" && !ids.has(task.id)) clean.id = task.id;
    ids.add(clean.id);
    if (typeof task?.after === "string") clean.after = task.after;
    return clean;
  });
  for (const task of tasks) if (task.after && (task.after === task.id || !ids.has(task.after))) delete task.after;
  return { name: words(from.name) || "Plan", tasks };
}

/** Whether making `task` wait for `after` would have tasks waiting on each other. */
export function wouldLoop(tasks: Task[], task: string, after: string): boolean {
  const byId = new Map(tasks.map((one) => [one.id, one]));
  for (let at: string | undefined = after, seen = 0; at && seen <= tasks.length; at = byId.get(at)?.after, seen++) if (at === task) return true;
  return false;
}

export interface Placed extends Task {
  /** The first day it really runs, and the day after its last. */
  from: number;
  to: number;
}

/** Each task no earlier than it may start, and no earlier than the end of the one it waits for. A loop is ignored. */
export function place(tasks: Task[]): Placed[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const done = new Map<string, Placed>();
  const visit = (task: Task, open: Set<string>): Placed => {
    const known = done.get(task.id);
    if (known) return known;
    open.add(task.id);
    const before = task.after ? byId.get(task.after) : undefined;
    const from = Math.max(toDay(task.start), before && !open.has(before.id) ? visit(before, open).to : 0);
    const placed = { ...task, from, to: from + task.days };
    done.set(task.id, placed);
    return placed;
  };
  return tasks.map((task) => visit(task, new Set()));
}

/** The tasks that cannot slip a day without the whole plan ending later. */
export function critical(tasks: Task[]): Set<string> {
  const placed = place(tasks);
  const end = Math.max(...placed.map((task) => task.to));
  const next = new Map<string, Placed[]>();
  for (const task of placed) if (task.after) (next.get(task.after) ?? next.set(task.after, []).get(task.after)!).push(task);
  const latest = new Map<string, number>();
  /** The latest day after its last that a task may finish. */
  const finish = (task: Placed, open: Set<string>): number => {
    const known = latest.get(task.id);
    if (known !== undefined) return known;
    open.add(task.id);
    const out = Math.min(end, ...(next.get(task.id) ?? []).filter((one) => !open.has(one.id)).map((one) => finish(one, open) - one.days));
    open.delete(task.id);
    latest.set(task.id, out);
    return out;
  };
  return new Set(placed.filter((task) => finish(task, new Set()) <= task.to).map((task) => task.id));
}

export type Scale = "day" | "week" | "month" | "quarter";
export const DAY_WIDTH: Record<Scale, number> = { day: 32, week: 12, month: 4, quarter: 1.5 };

export interface Tick {
  x: number;
  label: string;
}
export interface Bar {
  task: Placed;
  x: number;
  y: number;
  width: number;
  color: string;
}
export interface Lane {
  name: string;
  y: number;
  height: number;
}
export interface Chart {
  width: number;
  height: number;
  /** The day at x = 0. */
  first: number;
  ticks: Tick[];
  bars: Bar[];
  lanes: Lane[];
  links: string[];
  today: number | null;
}

export const HEAD = 32;
export const ROW = 36;
export const BAR = 22;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ticks(first: number, last: number, scale: Scale): Tick[] {
  const out: Tick[] = [];
  for (let day = first; day < last; day++) {
    const [year, month, date] = toDate(day).split("-").map(Number);
    const x = (day - first) * DAY_WIDTH[scale];
    if (scale === "day") out.push({ x, label: date === 1 ? `1 ${MONTHS[month - 1]}` : String(date) });
    // Mondays. Day 0 of 1970 was a Thursday.
    else if (scale === "week" && (day + 3) % 7 === 0) out.push({ x, label: `${date} ${MONTHS[month - 1]}` });
    else if (scale === "month" && date === 1) out.push({ x, label: month === 1 ? `${MONTHS[0]} ${year}` : MONTHS[month - 1] });
    else if (scale === "quarter" && date === 1 && month % 3 === 1) out.push({ x, label: `Q${(month + 2) / 3} ${year}` });
  }
  return out;
}

/**
 * Where everything goes. "rows" gives each task its own row, as a Gantt chart does.
 * "lanes" groups tasks by lane and shares a row between those that do not overlap, as a roadmap does.
 * `narrowest` is the least width to fill.
 */
export function chart(tasks: Task[], scale: Scale, mode: "rows" | "lanes", now = today(), narrowest = 0): Chart {
  const placed = place(tasks);
  const size = DAY_WIDTH[scale];
  const first = (placed.length ? Math.min(...placed.map((task) => task.from)) : toDay(now)) - (scale === "day" ? 2 : 7);
  const end = (placed.length ? Math.max(...placed.map((task) => task.to)) : toDay(now)) + (scale === "day" ? 5 : 21);
  // Very long plans are cut off, so that a stray year cannot make a picture too big to draw.
  const last = Math.min(Math.max(end, first + Math.ceil(narrowest / size)), first + MOST_DAYS * 2);
  const bars: Bar[] = [];
  const lanes: Lane[] = [];
  const bar = (task: Placed, row: number, top: number, color: string) => bars.push({ task, x: (task.from - first) * size, y: top + row * ROW + (ROW - BAR) / 2, width: task.days * size, color });
  let height = HEAD;
  const names = [...new Set(placed.map((task) => task.lane))];
  if (mode === "rows") {
    placed.forEach((task, i) => bar(task, i, HEAD, TINTS[names.indexOf(task.lane) % TINTS.length]));
    height += placed.length * ROW;
  } else {
    names.forEach((name, n) => {
      const ends: number[] = [];
      for (const task of placed.filter((one) => one.lane === name).sort((a, b) => a.from - b.from)) {
        // Room for a milestone's mark, and a gap between neighbours.
        const taken = Math.max(task.to, task.from + Math.ceil(16 / size));
        let row = ends.findIndex((free) => free <= task.from);
        if (row < 0) row = ends.length;
        ends[row] = taken;
        bar(task, row, height, TINTS[n % TINTS.length]);
      }
      const tall = Math.max(1, ends.length) * ROW + 8;
      lanes.push({ name, y: height, height: tall });
      height += tall;
    });
  }
  const at = new Map(bars.map((one) => [one.task.id, one]));
  const links = bars.flatMap((to) => {
    const from = to.task.after ? at.get(to.task.after) : undefined;
    if (!from) return [];
    const [x1, y1, x2, y2] = [from.x + from.width, from.y + BAR / 2, to.x, to.y + BAR / 2];
    return [`M${x1} ${y1}H${x1 + 8}V${y2 > y1 ? y2 - ROW / 2 : y2 + ROW / 2}H${x2 - 8}V${y2}H${x2}`];
  });
  const day = toDay(now);
  return { width: (last - first) * size, height: Math.max(height, HEAD + ROW), first, ticks: ticks(first, last, scale), bars, lanes, links, today: day >= first && day < last ? (day - first + 0.5) * size : null };
}

/** The chart as a standalone picture, on white paper, with names down the left side. */
export function scheduleSvg(schedule: Schedule, scale: Scale, mode: "rows" | "lanes"): string {
  const c = chart(schedule.tasks, scale, mode);
  const left = 200;
  const clip = (text: string, most: number) => xmlText(text.length > most ? `${text.slice(0, most - 1)}…` : text);
  const names =
    mode === "rows"
      ? c.bars.map((b) => `<text x="12" y="${b.y + 15}">${clip(b.task.title, 26)}</text>`)
      : c.lanes.map((lane) => `<text x="12" y="${lane.y + 24}" font-weight="600">${clip(lane.name || "No lane", 24)}</text><path d="M0 ${lane.y + lane.height}H${left + c.width}" stroke="#dde3e5"/>`);
  const bars = c.bars.map((b) => {
    if (!b.task.days) return `<path d="M${b.x} ${b.y + 1}l10 10-10 10-10-10z" fill="${b.color}"/>${mode === "lanes" ? `<text x="${b.x + 14}" y="${b.y + 15}">${clip(b.task.title, 30)}</text>` : ""}`;
    const words = mode === "lanes" && b.width > 30 ? `<text x="${b.x + 7}" y="${b.y + 15}" fill="#fff">${clip(b.task.title, Math.floor((b.width - 10) / 7))}</text>` : "";
    return `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${BAR}" rx="4" fill="${b.color}" fill-opacity="${b.task.done ? 0.55 : 1}"/>${b.task.done ? `<rect x="${b.x}" y="${b.y}" width="${(b.width * b.task.done) / 100}" height="${BAR}" rx="4" fill="${b.color}"/>` : ""}${words}`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${left + c.width}" height="${c.height}" font-family="system-ui, sans-serif" font-size="12" fill="#14212a">`,
    `<rect width="100%" height="100%" fill="#fff"/>`,
    `<text x="12" y="21" font-weight="700" font-size="14">${clip(schedule.name, 24)}</text>`,
    ...names,
    `<g transform="translate(${left} 0)">`,
    ...c.ticks.map((tick) => `<path d="M${tick.x} ${HEAD - 6}V${c.height}" stroke="#e8ecee"/><text x="${tick.x + 4}" y="20" fill="#5b6b73">${tick.label}</text>`),
    ...c.links.map((path) => `<path d="${path}" fill="none" stroke="#8a979d"/>`),
    ...bars,
    "</g></svg>",
  ].join("");
}

/** A spreadsheet program runs a cell that starts like a formula. */
const harmless = (cell: string) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell);

export function scheduleCsv(schedule: Schedule): string {
  const titles = new Map(schedule.tasks.map((task) => [task.id, task.title]));
  return `${Papa.unparse({
    fields: ["Task", "Lane", "Start", "Days", "Done", "After"],
    data: schedule.tasks.map((task) => [harmless(task.title), harmless(task.lane), task.start, task.days, task.done, harmless(titles.get(task.after ?? "") ?? "")]),
  })}\r\n`;
}

export function scheduleMermaid(schedule: Schedule): string {
  // A colon or a line break would end a task's name.
  const clean = (text: string) => text.replace(/[\s:;#]+/g, " ").trim() || "Task";
  const ids = new Map(schedule.tasks.map((task, i) => [task.id, `t${i + 1}`]));
  const lines = ["gantt", `  title ${clean(schedule.name)}`, "  dateFormat YYYY-MM-DD"];
  const placed = place(schedule.tasks);
  for (const lane of new Set(placed.map((task) => task.lane))) {
    lines.push(`  section ${clean(lane || "Tasks")}`);
    for (const task of placed.filter((one) => one.lane === lane)) lines.push(`  ${clean(task.title)} :${task.days ? (task.done === 100 ? "done, " : task.done ? "active, " : "") : "milestone, "}${ids.get(task.id)}, ${toDate(task.from)}, ${task.days}d`);
  }
  return `${lines.join("\n")}\n`;
}

/** JSON as saved here, or a table with a column of task names and, where it has them, the other columns above. */
export function readSchedule(text: string, name = ""): Schedule | null {
  const body = text.replace(/^\uFEFF/, "").trim();
  if (!body) return null;
  const title = name.replace(/\.[^.]+$/, "") || "Plan";
  if (body.startsWith("{")) {
    try {
      return cleanSchedule(JSON.parse(body));
    } catch {
      return null;
    }
  }
  const { data, meta } = Papa.parse<Record<string, string>>(body, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  const column = (...names: string[]) => names.find((one) => meta.fields?.includes(one));
  const task = column("task", "title", "name", "task name");
  if (!task || !data.length) return null;
  const [lane, start, days, end, done, after] = [column("lane", "group", "team", "section"), column("start", "start date"), column("days", "duration"), column("end", "end date", "due"), column("done", "progress", "% complete"), column("after", "depends on", "predecessor")];
  const rows = data.slice(0, MOST_TASKS);
  const ids = rows.map((_, i) => `t${i + 1}`);
  const tasks = rows.map((row, i) => {
    const from = isDate(row[start ?? ""]) ? row[start!] : today();
    const span = end && isDate(row[end]) ? toDay(row[end]) - toDay(from) + 1 : undefined;
    const waits = after && row[after] ? rows.findIndex((one) => one[task] === row[after]) : -1;
    return { id: ids[i], title: row[task], lane: lane ? row[lane] : "", start: from, days: days && row[days]?.trim() ? parseFloat(row[days]) : (span ?? 1), done: done ? parseFloat(row[done]) || 0 : 0, after: waits >= 0 ? ids[waits] : undefined };
  });
  return cleanSchedule({ name: title, tasks });
}
