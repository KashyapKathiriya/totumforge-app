"use client";
import { Textarea } from "@/visual/components/ui/textarea";
import { RotateCcw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/visual/components/controls";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { copyText } from "@/visual/lib/output";
import { useNow } from "./clock";
import { isRecord, savedStore } from "./saved";
import { added, PASSAGES, score, typeable } from "./typing-score";
import "./day.css";
import { Select } from "@/visual/components/Select";

const best = savedStore("totumforge.typing", (value) => ({ wpm: isRecord(value) && typeof value.wpm === "number" ? value.wpm : 0 }));
const clockNow = () => Date.now();
const IDLE = { typed: "", startedAt: 0, endedAt: 0, keys: 0, slips: 0 };

export default function TypingTestView() {
  const id = useId();
  const record = useStore(best);
  const [passage, setPassage] = useState(0);
  const [custom, setCustom] = useState("");
  const [seconds, setSeconds] = useState(60);
  const [test, setTest] = useState(IDLE);
  const target = passage < 0 ? typeable(custom) : PASSAGES[passage];
  const running = test.startedAt > 0 && !test.endedAt;
  const now = useNow(200, running);
  const limit = seconds * 1000;
  const elapsed = test.startedAt ? Math.min((test.endedAt || Math.max(now, test.startedAt)) - test.startedAt, limit || Infinity) : 0;
  const over = test.endedAt > 0 || (limit > 0 && elapsed >= limit);
  const result = score(target, test.typed, elapsed, test.keys, test.slips);
  const done = over && test.startedAt > 0;
  const restart = () => setTest(IDLE);
  const summary = `${result.wpm} words a minute, ${result.accuracy}% accuracy`;

  const type = (value: string) => {
    if (over || !target) return;
    const at = clockNow();
    const startedAt = test.startedAt || at;
    if (limit && at - startedAt >= limit) return;
    const typed = value.slice(0, target.length);
    const change = added(target, test.typed, typed);
    const next = {
      typed,
      startedAt,
      endedAt: typed.length === target.length ? at : 0,
      keys: test.keys + change.keys,
      slips: test.slips + change.slips,
    };
    setTest(next);
  };
  // Only runs of some length and care count as a best.
  useEffect(() => {
    if (done && elapsed >= 10_000 && result.accuracy >= 90 && result.wpm > best.get().wpm) best.set({ wpm: result.wpm });
  }, [done, elapsed, result.accuracy, result.wpm]);
  useActiveTool({ slug: "typing-test", copy: () => (done ? copyText(summary, "Result copied") : undefined) });

  return (
    <div className="view">
      <div className="view-form">
        <div className="field wide">
          <label className="field-label" htmlFor={`${id}-text`}>
            Text
          </label>
          <Select
            className="input"
            id={`${id}-text`}
            value={passage}
            onChange={(event) => {
              setPassage(Number(event.target.value));
              restart();
            }}
          >
            {PASSAGES.map((text, i) => (
              <option key={i} value={i}>
                {text.slice(0, 40)}…
              </option>
            ))}
            <option value={-1}>Your own text</option>
          </Select>
        </div>
        <div className="field narrow">
          <label className="field-label" htmlFor={`${id}-time`}>
            Time
          </label>
          <Select
            className="input"
            id={`${id}-time`}
            value={seconds}
            onChange={(event) => {
              setSeconds(Number(event.target.value));
              restart();
            }}
          >
            <option value={15}>15 seconds</option>
            <option value={30}>30 seconds</option>
            <option value={60}>1 minute</option>
            <option value={120}>2 minutes</option>
            <option value={0}>No limit</option>
          </Select>
        </div>
      </div>
      {passage < 0 && (
        <Textarea
          className="view-area short"
          aria-label="Your own text"
          placeholder="Paste the text to practice with"
          value={custom}
          onChange={(event) => {
            setCustom(event.target.value);
            restart();
          }}
        />
      )}
      <p className="day-passage" id={`${id}-passage`} tabIndex={0}>
        {[...target.split("")].map((c, i) => (
          <span
            key={i}
            className={i < test.typed.length ? (test.typed[i] === c ? "right" : "wrong") : i === test.typed.length ? "next" : undefined}
            ref={i === test.typed.length && test.typed ? (node) => node?.scrollIntoView({ block: "nearest" }) : undefined}
          >
            {c}
          </span>
        ))}
      </p>
      <Textarea
        className="view-area short mono"
        aria-label="Type the text above"
        aria-describedby={`${id}-passage`}
        placeholder={target ? "Type here. The clock starts with the first key." : "Add some text first"}
        value={test.typed}
        readOnly={over}
        disabled={!target}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
        onChange={(event) => type(event.target.value)}
      />
      <dl className="view-facts num">
        <div>
          <dt>Words a minute</dt>
          <dd className="view-big">{test.startedAt ? result.wpm : 0}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd className="view-big">{result.accuracy}%</dd>
        </div>
        <div>
          <dt>{limit ? "Seconds left" : "Seconds"}</dt>
          <dd className="view-big">{limit ? Math.ceil((limit - elapsed) / 1000) : Math.floor(elapsed / 1000)}</dd>
        </div>
      </dl>
      <p className="caption" role="status">
        {done ? `Finished: ${summary}, ${result.raw} raw, ${result.errors} errors left.` : ""}
        {record.wpm ? ` Best on this device: ${record.wpm}.` : ""}
      </p>
      <div className="row">
        <Button icon={RotateCcw} onClick={restart}>
          Start again
        </Button>
      </div>
    </div>
  );
}
