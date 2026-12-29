"use client";
import { Download, Play, Redo2, Square, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { durationOf, fade, gain, peakOf, remove, slice, toDb, type Sound, type Span } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import type { ViewProps } from ".";
import { range, Results, Seconds, useSettings, Waveform, type Picked } from "./media/kit";
import { clock, play, stem, type Result } from "./media/media";
import { OneSound } from "./media/open-sound";

/** Each step keeps a whole copy, so the number of steps is held down. */
const STEPS = 12;

function Editor({ sound: original, file }: { sound: Sound; file: Picked }) {
  const [history, setHistory] = useState({ past: [] as Sound[], now: original, future: [] as Sound[] });
  const [selection, setSelection] = useState<Span>({ from: 0, to: 0 });
  const [results, setResults] = useState<Result[]>([]);
  const [settings, panel] = useSettings([range("volume", "Volume change", -30, 30, 3, "dB")]);
  const [playing, setPlaying] = useState(false);
  const stopper = useRef<() => void>(undefined);
  useEffect(() => () => stopper.current?.(), []);
  const sound = history.now;
  const length = durationOf(sound);
  const selected = selection.to - selection.from > 0.005;
  const from = selected ? selection.from : 0;
  const to = selected ? selection.to : length;

  const stop = () => stopper.current?.();
  const show = (next: typeof history) => {
    stop();
    setHistory(next);
    setResults([]);
    setSelection({ from: 0, to: 0 });
  };
  const edit = (next: Sound) => {
    if (!next.channels[0].length) return;
    show({ past: [...history.past, sound].slice(-STEPS), now: next, future: [] });
  };
  const undo = () => show({ past: history.past.slice(0, -1), now: history.past.at(-1)!, future: [sound, ...history.future] });
  const redo = () => show({ past: [...history.past, sound], now: history.future[0], future: history.future.slice(1) });
  const save = (parts: [string, Sound][]) =>
    setResults(parts.map(([name, part]) => ({ name: `${stem(file.file.name)}${name}.wav`, blob: wavBlob(part) })));
  const listen = () => {
    stop();
    setPlaying(true);
    // A bare click on the waveform plays from there to the end.
    stopper.current = play(sound, selected ? from : selection.from, to, () => setPlaying(false));
  };

  return (
    <>
      <Waveform sound={sound} selection={selection} onSelect={setSelection} />
      <p className="caption">
        {clock(length)} long, peak {toDb(peakOf(sound)).toFixed(1)} dBFS.{" "}
        {selected ? `Selected ${clock(from)} to ${clock(to)}.` : "Drag on the waveform to select. Click to place the cursor."}
      </p>
      <div className="media-settings">
        <Seconds
          label="Selection start"
          value={selection.from}
          max={length}
          onChange={(v) => setSelection({ from: v, to: Math.max(v, selection.to) })}
        />
        <Seconds
          label="Selection end"
          value={selection.to}
          max={length}
          onChange={(v) => setSelection({ from: Math.min(v, selection.from), to: v })}
        />
      </div>
      <div className="row wrap">
        <Button icon={playing ? Square : Play} onClick={() => (playing ? stop() : listen())}>
          {playing ? "Stop" : "Play"}
        </Button>
        <Button icon={Undo2} disabled={!history.past.length} onClick={undo}>
          Undo
        </Button>
        <Button icon={Redo2} disabled={!history.future.length} onClick={redo}>
          Redo
        </Button>
      </div>
      <div className="row wrap" role="group" aria-label="Edit">
        <Button disabled={!selected} onClick={() => edit(slice(sound, from, to))}>
          Keep selection
        </Button>
        <Button disabled={!selected || to - from >= length} onClick={() => edit(remove(sound, from, to))}>
          Delete selection
        </Button>
        <Button onClick={() => edit(fade(sound, "in", from, to))}>Fade in</Button>
        <Button onClick={() => edit(fade(sound, "out", from, to))}>Fade out</Button>
        <Button onClick={() => edit(gain(sound, Number(settings.volume), from, to))}>Change volume</Button>
        <Button onClick={() => edit(gain(sound, -toDb(peakOf(sound)) || 0))}>Peak to 0 dB</Button>
      </div>
      <p className="caption">Fades and volume apply to the selection, or to everything when nothing is selected.</p>
      {panel}
      <div className="row wrap">
        <Button variant="default" icon={Download} onClick={() => save([["-edited", sound]])}>
          Export WAV
        </Button>
        <Button
          disabled={selection.from <= 0 || selection.from >= length}
          onClick={() =>
            save([
              ["-part-1", slice(sound, 0, selection.from)],
              ["-part-2", slice(sound, selection.from, length)],
            ])
          }
        >
          Split at cursor
        </Button>
      </div>
      {results.length > 0 && <Results results={results} />}
    </>
  );
}

export default function AudioEditorView({ onBench }: ViewProps) {
  return (
    <OneSound slug="audio-editor" onBench={onBench}>
      {(sound, file) => <Editor sound={sound} file={file} />}
    </OneSound>
  );
}
