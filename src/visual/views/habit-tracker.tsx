"use client";
import { Check, Download, Flame, Plus, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { best, dayKey, daysBefore, isHabit, MOST_HABITS, streak, toCsv, toggle, type Habit } from "@/bridge/habits";
import { Button, IconButton } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, newId, savedStore } from "./saved";
import "./habit-tracker.css";

const store = savedStore("totumforge.habits", (value): { list: Habit[] } => ({
  list: isRecord(value) && Array.isArray(value.list) ? value.list.filter(isHabit).slice(0, MOST_HABITS) : [],
}));
const NONE: { list: Habit[] } = { list: [] };
const SHOWN = 14;

const never = () => () => {};

export default function HabitTracker() {
  const { list } = useStore(store, NONE);
  const [name, setName] = useState("");
  const today = useSyncExternalStore(never, () => dayKey(new Date()), () => "2000-01-01");
  const days = Array.from({ length: SHOWN }, (_, i) => daysBefore(today, SHOWN - 1 - i));

  const change = (id: string, next: (habit: Habit) => Habit) => store.set((all) => ({ list: all.list.map((h) => (h.id === id ? next(h) : h)) }));
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    if (list.length >= MOST_HABITS) return toast(`You can track up to ${MOST_HABITS} habits.`);
    store.set((all) => ({ list: [...all.list, { id: newId(), name: name.trim().slice(0, 100), done: [] }] }));
    setName("");
  };
  const remove = (habit: Habit) => {
    const before = store.get();
    store.set((all) => ({ list: all.list.filter((h) => h.id !== habit.id) }));
    toast(`Removed “${habit.name}”`, () => store.set(before));
  };
  const save = () => downloadText(toCsv(list), "habits.csv");
  useActiveTool({ slug: "habit-tracker", copy: () => toCsv(list), download: save });
  const label = (day: string) => new Date(`${day}T12:00:00`);

  return (
    <div className="view hb">
      <form className="hb-add" onSubmit={add}>
        <Input aria-label="New habit" placeholder="Read for 20 minutes" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" variant="default" icon={Plus} disabled={!name.trim()}>
          Add habit
        </Button>
        <span className="grow" />
        <Button icon={Download} disabled={!list.length} onClick={save}>
          CSV
        </Button>
      </form>
      {!list.length ? (
        <p className="caption">Add something you want to do every day. Tick it each day you do it.</p>
      ) : (
        <ul className="hb-list">
          {list.map((habit) => {
            const run = streak(habit, today);
            return (
              <li key={habit.id}>
                <div className="hb-head">
                  <strong>{habit.name}</strong>
                  <span className="hb-run num" data-on={run > 0 || undefined}>
                    <Flame aria-hidden />
                    {run} {run === 1 ? "day" : "days"}
                  </span>
                  <span className="caption num">Best {best(habit)}</span>
                  <span className="grow" />
                  <IconButton label={`Remove ${habit.name}`} icon={Trash2} onClick={() => remove(habit)} />
                </div>
                <div className="hb-days" role="group" aria-label={`Days for ${habit.name}`}>
                  {days.map((day) => {
                    const done = habit.done.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={done}
                        aria-label={`${day === today ? "Today, " : ""}${label(day).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`}
                        data-today={day === today || undefined}
                        onClick={() => change(habit.id, (h) => toggle(h, day))}
                      >
                        <span aria-hidden>{label(day).toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                        <span aria-hidden className="num">
                          {done ? <Check /> : label(day).getDate()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
