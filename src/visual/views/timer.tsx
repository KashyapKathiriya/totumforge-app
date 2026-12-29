"use client";
import { Input } from "@/visual/components/ui/input";
import { Flag, Pause, Play, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { showTime, unlockSound, useNow } from "./clock";
import { newId } from "./saved";
import { changeTimer, elapsedAt, timers, type Timer } from "./timer-store";

const start = (timer: Timer) => {
  unlockSound();
  changeTimer(timer.id, (t) => ({ startedAt: Date.now(), elapsed: t.done ? 0 : t.elapsed, done: false }));
};
const pause = (timer: Timer) => changeTimer(timer.id, (t) => ({ elapsed: elapsedAt(t, Date.now()), startedAt: null }));

function Card({ timer, now }: { timer: Timer; now: number }) {
  const elapsed = elapsedAt(timer, now);
  const running = timer.startedAt !== null;
  const countdown = timer.kind === "countdown";
  const shown = countdown ? showTime(timer.duration - elapsed) : showTime(elapsed, { tenths: true });
  const remove = () => {
    const before = timers.get();
    timers.set(before.filter((t) => t.id !== timer.id));
    toast(`${timer.name} removed`, () => timers.set(before));
  };
  return (
    <li className="view-card" data-done={timer.done || undefined}>
      <div className="row">
        <b className="clip grow">{timer.name}</b>
        <span className="caption">{timer.done ? "Done" : running ? "Running" : elapsed ? "Paused" : "Ready"}</span>
        <IconButton icon={Trash2} label={`Remove ${timer.name}`} onClick={remove} />
      </div>
      <p className="view-big num" role="timer" aria-label={timer.name}>
        {shown}
      </p>
      <div className="row wrap">
        <Button variant="default" icon={running ? Pause : Play} onClick={() => (running ? pause(timer) : start(timer))}>
          {running ? "Pause" : timer.done ? "Start again" : elapsed ? "Resume" : "Start"}
        </Button>
        {!countdown && (
          <Button icon={Flag} disabled={!running} onClick={() => changeTimer(timer.id, (t) => ({ laps: [...t.laps, elapsedAt(t, Date.now())] }))}>
            Lap
          </Button>
        )}
        <Button
          icon={RotateCcw}
          disabled={!elapsed}
          onClick={() => changeTimer(timer.id, () => ({ elapsed: 0, startedAt: null, laps: [], done: false }))}
        >
          Reset
        </Button>
      </div>
      {timer.laps.length > 0 && (
        <ol className="view-list num" aria-label={`Laps of ${timer.name}`} tabIndex={0}>
          {timer.laps
            .map((at, i) => (
              <li key={i}>
                <span>Lap {i + 1}</span>
                <b>{showTime(at - (timer.laps[i - 1] ?? 0), { tenths: true })}</b>
                <span className="muted">{showTime(at, { tenths: true })}</span>
              </li>
            ))
            .reverse()}
        </ol>
      )}
    </li>
  );
}

export default function TimerView() {
  const list = useStore(timers);
  const now = useNow(
    100,
    list.some((t) => t.startedAt !== null),
  );
  const [name, setName] = useState("");
  const [time, setTime] = useState({ hours: "0", minutes: "5", seconds: "0" });
  const duration = (Number(time.hours) * 3600 + Number(time.minutes) * 60 + Number(time.seconds)) * 1000;

  const add = (kind: Timer["kind"]) => {
    const n = list.filter((t) => t.kind === kind).length + 1;
    const fallback = `${kind === "countdown" ? "Timer" : "Stopwatch"} ${n}`;
    const timer: Timer = { id: newId(), kind, name: name.trim() || fallback, duration, elapsed: 0, startedAt: null, laps: [], done: false };
    timers.set((all) => [...all, timer]);
    setName("");
    start(timer);
  };

  return (
    <div className="view">
      <form
        className="view-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (duration > 0) add("countdown");
        }}
      >
        <label className="field wide">
          <span className="field-label">Name</span>
          <Input value={name} maxLength={40} placeholder="Optional" onChange={(event) => setName(event.target.value)} />
        </label>
        {(["hours", "minutes", "seconds"] as const).map((part) => (
          <label className="field narrow" key={part}>
            <span className="field-label">{part[0].toUpperCase() + part.slice(1)}</span>
            <Input
              className="num"
              type="number"
              inputMode="numeric"
              min={0}
              max={part === "hours" ? 99 : 59}
              value={time[part]}
              onChange={(event) => setTime({ ...time, [part]: event.target.value })}
            />
          </label>
        ))}
        <Button type="submit" variant="default" disabled={!(duration > 0)}>
          <Play aria-hidden />
          Start timer
        </Button>
        <Button icon={Plus} onClick={() => add("stopwatch")}>
          Stopwatch
        </Button>
      </form>
      {list.length ? (
        <ul className="view-cards">
          {list.map((timer) => (
            <Card key={timer.id} timer={timer} now={now} />
          ))}
        </ul>
      ) : (
        <p className="muted">No timers yet. Sound plays while the site stays open in a tab.</p>
      )}
    </div>
  );
}
