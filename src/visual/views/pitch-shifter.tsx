"use client";
import { AudioWaveform, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { durationOf, pitchShift, slice, type Sound } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import type { ViewProps } from ".";
import { JobPanel, range, useJob, useSettings, type Picked } from "./media/kit";
import { MediaError, play, stem } from "./media/media";
import { OneSound } from "./media/open-sound";

function Pitch({ sound, file }: { sound: Sound; file: Picked }) {
  const [settings, panel] = useSettings([range("semitones", "Semitones", -12, 12, 2), range("cents", "Cents", -100, 100, 0)]);
  const shift = Number(settings.semitones) + Number(settings.cents) / 100;
  const job = useJob();
  const [playing, setPlaying] = useState(false);
  const stopper = useRef<() => void>(undefined);
  useEffect(() => () => stopper.current?.(), []);
  const listen = () => {
    stopper.current?.();
    setPlaying(true);
    stopper.current = play(pitchShift(slice(sound, 0, 10), shift), 0, undefined, () => setPlaying(false));
  };
  const go = () =>
    job.run(async () => {
      if (durationOf(sound) > 900)
        throw new MediaError("This recording is over 15 minutes, which would hold up the page for too long.", "Cut it into shorter parts first.");
      return [{ name: `${stem(file.file.name)}-${shift >= 0 ? "up" : "down"}-${Math.abs(shift)}.wav`, blob: wavBlob(pitchShift(sound, shift)) }];
    });
  return (
    <>
      {panel}
      <p className="caption">The length stays the same. Speech and single instruments come out best. Large moves can sound grainy.</p>
      <div className="row wrap">
        <Button icon={playing ? Square : Play} onClick={() => (playing ? stopper.current?.() : listen())}>
          {playing ? "Stop" : "Play first 10 seconds"}
        </Button>
        <Button variant="primary" icon={AudioWaveform} disabled={job.busy} onClick={go}>
          Shift pitch
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function PitchShifterView({ onBench }: ViewProps) {
  return (
    <OneSound slug="pitch-shifter" onBench={onBench}>
      {(sound, file) => <Pitch sound={sound} file={file} />}
    </OneSound>
  );
}
