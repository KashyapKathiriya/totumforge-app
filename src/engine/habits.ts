/** Habits and the days they were done. Days are written YYYY-MM-DD, in the person's own time. */

export interface Habit {
  id: string;
  name: string;
  done: string[];
}

export const MOST_HABITS = 50;

export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** The day this many days before another. Noon keeps it right across a change of clocks. */
export function daysBefore(day: string, count: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(new Date(y!, m! - 1, d! - count, 12));
}

/** Days in a row up to today. A day not yet done today does not break the run. */
export function streak(habit: Habit, today: string): number {
  const done = new Set(habit.done);
  let day = done.has(today) ? today : daysBefore(today, 1);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = daysBefore(day, 1);
  }
  return count;
}

export function best(habit: Habit): number {
  let most = 0;
  let run = 0;
  let last = "";
  for (const day of [...new Set(habit.done)].sort()) {
    run = last && daysBefore(day, 1) === last ? run + 1 : 1;
    most = Math.max(most, run);
    last = day;
  }
  return most;
}

export const toggle = (habit: Habit, day: string): Habit => ({ ...habit, done: habit.done.includes(day) ? habit.done.filter((d) => d !== day) : [...habit.done, day] });

export const isHabit = (value: unknown): value is Habit => {
  const habit = value as Habit;
  return !!habit && typeof habit.id === "string" && typeof habit.name === "string" && Array.isArray(habit.done) && habit.done.every((d) => typeof d === "string");
};

export const toCsv = (habits: Habit[]) =>
  ["Habit,Day", ...habits.flatMap((h) => [...h.done].sort().map((day) => `"${(/^[=+\-@]/.test(h.name) ? `'${h.name}` : h.name).replaceAll('"', '""')}",${day}`))].join("\n");
