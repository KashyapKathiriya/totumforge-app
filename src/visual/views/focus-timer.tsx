"use client";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useId } from "react";
import { Button } from "@/visual/components/controls";
import { useStore } from "@/visual/lib/useStore";
import { showTime, unlockSound, useNow } from "./clock";
import { advance, focus, leftAt, PHASES, today, within, type Phase } from "./focus-store";

function toggle() {
  unlockSound();
  focus.set((state) =>
    state.endsAt === null
      ? { ...state, endsAt: Date.now() + leftAt(state, Date.now()), left: null }
      : { ...state, endsAt: null, left: leftAt(state, Date.now()) },
  );
}

/** Keeps what is typed until the box is left, then holds it within its limits. */
function NumberBox({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="field narrow">
      <span className="field-label">{label}</span>
      <input
        key={value}
        className="input num"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        defaultValue={value}
        onBlur={(event) => {
          const next = within(event.target.valueAsNumber, min, max, value);
          event.target.value = String(next);
          if (next !== value) onChange(next);
        }}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      />
    </label>
  );
}

export default function FocusTimer() {
  // A hidden copy of this screen must not share the radio group.
  const group = useId();
  const state = useStore(focus);
  const running = state.endsAt !== null;
  // It also ticks slowly while paused, so that the day's count turns over at midnight.
  const now = useNow(running ? 250 : 60_000);
  const left = leftAt(state, now);
  const full = state.minutes[state.phase] * 60_000;
  const done = state.days[today(new Date(now))] ?? { count: 0, minutes: 0 };

  return (
    <div className="view focus">
      <div className="segmented" role="radiogroup" aria-label="Phase">
        {(Object.keys(PHASES) as Phase[]).map((phase) => (
          <label key={phase}>
            <input
              type="radio"
              name={group}
              checked={state.phase === phase}
              onChange={() => focus.set((s) => ({ ...s, phase, endsAt: null, left: null }))}
            />
            {PHASES[phase]}
          </label>
        ))}
      </div>
      <p className="view-big huge num" role="timer" aria-label={`${PHASES[state.phase]} time left`}>
        {showTime(left)}
      </p>
      <span className="progress" aria-hidden>
        <i style={{ transform: `scaleX(${Math.min(1, 1 - left / full)})` }} />
      </span>
      <div className="row wrap center">
        <Button variant="primary" icon={running ? Pause : Play} onClick={toggle}>
          {running ? "Pause" : state.left === null ? "Start" : "Resume"}
        </Button>
        <Button icon={RotateCcw} onClick={() => focus.set((s) => ({ ...s, endsAt: null, left: null }))}>
          Reset
        </Button>
        <Button icon={SkipForward} onClick={() => advance(false)}>
          Skip
        </Button>
      </div>
      <p className="center-text" role="status">
        <b className="num">{done.count}</b> focus {done.count === 1 ? "session" : "sessions"} today
        <span className="muted num"> · {done.minutes} minutes</span>
      </p>
      <details>
        <summary>Settings</summary>
        <div>
          <div className="view-form">
            {(Object.keys(PHASES) as Phase[]).map((phase) => (
              <NumberBox
                key={phase}
                label={`${PHASES[phase]} (min)`}
                value={state.minutes[phase]}
                min={1}
                max={phase === "focus" ? 180 : phase === "short" ? 60 : 90}
                onChange={(n) => focus.set((s) => ({ ...s, minutes: { ...s.minutes, [phase]: n }, left: s.phase === phase ? null : s.left }))}
              />
            ))}
            <NumberBox label="Long break every" value={state.every} min={2} max={12} onChange={(every) => focus.set((s) => ({ ...s, every }))} />
          </div>
          <label className="switch">
            Start the next phase by itself
            <input
              type="checkbox"
              role="switch"
              checked={state.auto}
              onChange={(event) => focus.set((s) => ({ ...s, auto: event.target.checked }))}
            />
          </label>
          <label className="switch">
            Sound at the end
            <input
              type="checkbox"
              role="switch"
              checked={state.sound}
              onChange={(event) => {
                unlockSound();
                focus.set((s) => ({ ...s, sound: event.target.checked }));
              }}
            />
          </label>
        </div>
      </details>
    </div>
  );
}
