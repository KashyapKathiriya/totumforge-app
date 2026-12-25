import { toast } from "@/visual/lib/ui";
import { chime, setTitle, showTime } from "./clock";
import { isRecord, savedStore } from "./saved";

export interface Timer {
  id: string;
  kind: "countdown" | "stopwatch";
  name: string;
  /** Length of a countdown, in milliseconds. */
  duration: number;
  /** Time counted before the last start. */
  elapsed: number;
  startedAt: number | null;
  /** Elapsed time at each lap. */
  laps: number[];
  done: boolean;
}

const isTimer = (t: unknown): t is Timer =>
  isRecord(t) &&
  typeof t.id === "string" &&
  (t.kind === "countdown" || t.kind === "stopwatch") &&
  typeof t.name === "string" &&
  Number.isFinite(t.duration) &&
  Number.isFinite(t.elapsed) &&
  (t.startedAt === null || Number.isFinite(t.startedAt)) &&
  Array.isArray(t.laps);
export const timers = savedStore("totumforge.timers", (value) => (Array.isArray(value) ? value.filter(isTimer) : []));

export const elapsedAt = (timer: Timer, now: number) => timer.elapsed + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));

export const changeTimer = (id: string, next: (timer: Timer) => Partial<Timer>) =>
  timers.set((all) => all.map((timer) => (timer.id === id ? { ...timer, ...next(timer) } : timer)));

// The alarm lives here and not in the screen, so it still rings after moving to another page of the site.
let alarm: ReturnType<typeof setTimeout>;
let ticker: ReturnType<typeof setInterval> | undefined;

function finish() {
  const now = Date.now();
  const due = timers.get().filter((t) => t.kind === "countdown" && t.startedAt !== null && elapsedAt(t, now) >= t.duration);
  if (!due.length) return;
  timers.set((all) => all.map((t) => (due.some((d) => d.id === t.id) ? { ...t, elapsed: t.duration, startedAt: null, done: true } : t)));
  chime();
  for (const timer of due) toast(`${timer.name} is done`);
}
function title() {
  const now = Date.now();
  const running = timers.get().filter((t) => t.startedAt !== null);
  const left = running.filter((t) => t.kind === "countdown").map((t) => ({ t, ms: t.duration - elapsedAt(t, now) }));
  const [next] = left.sort((a, b) => a.ms - b.ms);
  const [watch] = running;
  setTitle("timer", next ? `${showTime(next.ms)} ${next.t.name}` : watch ? `${showTime(elapsedAt(watch, now), { up: true })} ${watch.name}` : null);
}
function schedule() {
  const now = Date.now();
  const all = timers.get();
  clearTimeout(alarm);
  const ends = all.filter((t) => t.kind === "countdown" && t.startedAt !== null).map((t) => t.duration - elapsedAt(t, now));
  if (ends.length) alarm = setTimeout(finish, Math.max(0, Math.min(...ends)));
  clearInterval(ticker);
  ticker = all.some((t) => t.startedAt !== null) ? setInterval(title, 500) : undefined;
  title();
}
if (typeof window !== "undefined") {
  timers.subscribe(schedule);
  // Waits a moment, so that a timer that ended while the site was closed can still say so.
  setTimeout(() => {
    finish();
    schedule();
  }, 500);
}
