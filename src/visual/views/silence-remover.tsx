"use client";
import { Play, Scissors, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { cut, durationOf, findSilence, type Sound } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import type { ViewProps } from ".";
import { JobPanel, range, useJob, useSettings, Waveform, type Picked } from "./media/kit";
import { clock, MediaError, play, stem } from "./media/media";
import { OneSound } from "./media/open-sound";

function Silence({ sound, file }: { sound: Sound; file: Picked }) {
  const [settings, panel] = useSettings([
    range("threshold", "Quieter than", -70, -10, -40, "dBFS"),
    range("minimum", "For at least", 1, 50, 5, "tenths of a second"),
    range("padding", "Leave around sound", 0, 1000, 100, "ms"),
  ]);
  const cuts = useMemo(
    () => findSilence(sound, Number(settings.threshold), Number(settings.minimum) / 10, Number(settings.padding) / 1000),
    [sound, settings.threshold, settings.minimum, settings.padding],
  );
  const removed = cuts.reduce((sum, c) => sum + c.to - c.from, 0);
  const job = useJob();
  const [playing, setPlaying] = useState(false);
  const stopper = useRef<() => void>(undefined);
  useEffect(() => () => stopper.current?.(), []);
  const listen = () => {
    setPlaying(true);
    stopper.current = play(cut(sound, cuts), 0, undefined, () => setPlaying(false));
  };
  const go = () =>
    job.run(async () => {
      if (removed >= durationOf(sound) - 0.01) throw new MediaError("Everything would be removed.", "Lower the threshold to a quieter level.");
      return [{ name: `${stem(file.file.name)}-tight.wav`, blob: wavBlob(cut(sound, cuts)) }];
    });
  return (
    <>
      <Waveform sound={sound} shade={cuts} />
      {panel}
      <p className="caption" role="status">
        {cuts.length} {cuts.length === 1 ? "cut" : "cuts"}, marked in red. {clock(durationOf(sound))} becomes {clock(durationOf(sound) - removed)}.
      </p>
      {cuts.length > 0 && (
        <ol className="view-list num" aria-label="Cuts" tabIndex={0}>
          {cuts.slice(0, 50).map((c, i) => (
            <li key={i}>
              <span>Cut {i + 1}</span>
              <span>
                {clock(c.from)} to {clock(c.to)}
              </span>
              <b>{(c.to - c.from).toFixed(2)} s</b>
            </li>
          ))}
          {cuts.length > 50 && <li>and {cuts.length - 50} more</li>}
        </ol>
      )}
      <div className="row wrap">
        <Button
          icon={playing ? Square : Play}
          disabled={removed >= durationOf(sound) - 0.01}
          onClick={() => (playing ? stopper.current?.() : listen())}
        >
          {playing ? "Stop" : "Play result"}
        </Button>
        <Button variant="primary" icon={Scissors} disabled={job.busy || !cuts.length} onClick={go}>
          Remove silence
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function SilenceRemoverView({ onBench }: ViewProps) {
  return (
    <OneSound slug="silence-remover" onBench={onBench}>
      {(sound, file) => <Silence sound={sound} file={file} />}
    </OneSound>
  );
}
