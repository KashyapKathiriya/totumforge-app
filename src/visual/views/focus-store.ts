import { toast } from "@/visual/lib/ui";
import { chime, setTitle, showTime } from "./clock";
import { isRecord, savedStore } from "./saved";

export type Phase = "focus" | "short" | "long";
export const PHASES: Record<Phase, string> = { focus: "Focus", short: "Short break", long: "Long break" };

export interface Focus {
  /** Lengths in minutes. */
  minutes: Record<Phase, number>;
  /** A long break comes after this many focus sessions. */
  every: number;
  auto: boolean;
  sound: boolean;
  phase: Phase;
  endsAt: number | null;
  /** Time left while paused. Null means the whole phase. */
  left: number | null;
  /** Focus sessions finished since the last long break. */
  round: number;
  /** Finished focus sessions and minutes, by local date. */
  days: Record<string, { count: number; minutes: number }>;
}

export const today = (now = new Date()) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
export const within = (value: unknown, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value as number))) : fallback;

export const focus = savedStore("totumforge.focus", (value): Focus => {
  const given = isRecord(value) ? value : {};
  const minutes = isRecord(given.minutes) ? given.minutes : {};
  const days = isRecord(given.days) ? given.days : {};
  return {
    minutes: { focus: within(minutes.focus, 1, 180, 25), short: within(minutes.short, 1, 60, 5), long: within(minutes.long, 1, 90, 15) },
    every: within(given.every, 2, 12, 4),
    auto: given.auto === true,
    sound: given.sound !== false,
    phase: given.phase === "short" || given.phase === "long" ? given.phase : "focus",
    endsAt: Number.isFinite(given.endsAt) ? (given.endsAt as number) : null,
    left: Number.isFinite(given.left) ? (given.left as number) : null,
    round: within(given.round, 0, 100, 0),
    days: Object.fromEntries(
      Object.entries(days).flatMap(([day, d]) =>
        isRecord(d) && Number.isFinite(d.count) && Number.isFinite(d.minutes) ? [[day, { count: Number(d.count), minutes: Number(d.minutes) }]] : [],
      ),
    ),
  };
});

export const leftAt = (state: Focus, now: number) =>
  state.endsAt !== null ? Math.max(0, state.endsAt - now) : (state.left ?? state.minutes[state.phase] * 60_000);

/** Goes to the next phase. Only a focus session that ran to its end counts. */
export function advance(counted: boolean) {
  focus.set((state) => {
    const worked = state.phase === "focus";
    const round = worked ? state.round + (counted ? 1 : 0) : state.phase === "long" ? 0 : state.round;
    const phase: Phase = !worked ? "focus" : counted && round % state.every === 0 ? "long" : "short";
    let { days } = state;
    if (worked && counted) {
      const day = today(new Date(state.endsAt ?? Date.now()));
      const done = days[day] ?? { count: 0, minutes: 0 };
      // Two weeks are enough to keep.
      days = Object.fromEntries(
        Object.entries({ ...days, [day]: { count: done.count + 1, minutes: done.minutes + state.minutes.focus } }).slice(-14),
      );
    }
    const running = state.endsAt !== null && (!counted || state.auto);
    return { ...state, phase, round, days, left: null, endsAt: running ? Date.now() + state.minutes[phase] * 60_000 : null };
  });
}

// Kept outside the screen, so a session still ends after moving to another page of the site.
let alarm: ReturnType<typeof setTimeout>;
let ticker: ReturnType<typeof setInterval> | undefined;

function finish() {
  const state = focus.get();
  if (state.endsAt === null || state.endsAt > Date.now()) return schedule();
  const late = Date.now() - state.endsAt > 60_000;
  advance(true);
  // After a long absence the next phase waits, so sessions are not counted while nobody was there.
  if (late) focus.set((s) => ({ ...s, endsAt: null }));
  else if (state.sound) chime();
  toast(`${PHASES[state.phase]} finished. Next: ${PHASES[focus.get().phase].toLowerCase()}.`);
}
function title() {
  const state = focus.get();
  setTitle("focus", state.endsAt === null ? null : `${showTime(leftAt(state, Date.now()))} ${PHASES[state.phase]}`);
}
function schedule() {
  const { endsAt } = focus.get();
  clearTimeout(alarm);
  clearInterval(ticker);
  if (endsAt !== null) alarm = setTimeout(finish, Math.max(0, endsAt - Date.now()));
  ticker = endsAt === null ? undefined : setInterval(title, 500);
  title();
}
if (typeof window !== "undefined") {
  focus.subscribe(schedule);
  setTimeout(finish, 500);
}
