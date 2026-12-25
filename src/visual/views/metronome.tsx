"use client";
import { FileAudio, Hand, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { detectTempo, slice, tapTempo } from "@/visual/lib/media/dsp";
import { chooseFiles } from "@/visual/lib/output";
import { choice, JobPanel, range, Screen, useJob, useSettings } from "./media/kit";
import { decode, MediaError } from "./media/media";
import { SOUND } from "./media/sound";

export default function MetronomeView() {
  const [settings, panel, setSettings] = useSettings([
    range("bpm", "Tempo", 30, 300, 100, "BPM"),
    choice(
      "meter",
      "Beats in a bar",
      ["1", "2", "3", "4", "5", "6", "7", "9", "12"].map((n) => [n, n]),
      "4",
    ),
    choice("parts", "Clicks for each beat", [
      ["1", "1"],
      ["2", "2"],
      ["3", "3"],
      ["4", "4"],
    ]),
    range("volume", "Volume", 0, 100, 50, "%"),
  ]);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [tapped, setTapped] = useState<number | null>(null);
  const taps = useRef<number[]>([]);
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  });
  const job = useJob();
  const meter = Number(settings.meter);
  const setTempo = (bpm: number) => setSettings((all) => ({ ...all, bpm: Math.round(Math.min(300, Math.max(30, bpm))) }));

  useEffect(() => {
    if (!playing) return;
    const context = new AudioContext();
    let next = context.currentTime + 0.1;
    let count = 0;
    const shown: ReturnType<typeof setTimeout>[] = [];
    // Clicks are booked a little ahead on the sound clock, so that a busy page does not make them late.
    const timer = setInterval(() => {
      const s = latest.current;
      const parts = Number(s.parts);
      while (next < context.currentTime + 1.2) {
        const inBar = count % (Number(s.meter) * parts);
        const main = inBar % parts === 0;
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        oscillator.frequency.value = inBar === 0 ? 1600 : main ? 1000 : 700;
        volume.gain.setValueAtTime((Number(s.volume) / 100) * (main ? 1 : 0.5), next);
        volume.gain.exponentialRampToValueAtTime(0.0001, next + 0.05);
        oscillator.connect(volume).connect(context.destination);
        oscillator.start(next);
        oscillator.stop(next + 0.06);
        if (main) shown.push(setTimeout(() => setBeat(inBar / parts), (next - context.currentTime) * 1000));
        next += 60 / Number(s.bpm) / parts;
        count++;
      }
    }, 100);
    return () => {
      clearInterval(timer);
      shown.forEach(clearTimeout);
      void context.close();
      setBeat(-1);
    };
    // A hidden tab runs timers only once a second, which the booking above covers. A new tempo starts again at once.
  }, [playing, settings.bpm, settings.meter, settings.parts]);

  const tap = (at: number) => {
    taps.current = [...taps.current.slice(-12), at];
    const bpm = tapTempo(taps.current);
    setTapped(bpm);
    if (bpm) setTempo(bpm);
  };
  const detect = () =>
    chooseFiles({ accept: SOUND }, ([file]) => {
      void job.run(async (task) => {
        task.progress(0, "Listening for the beat");
        // Ninety seconds from near the start are enough, and keep the work short.
        const sound = await decode(file.blob);
        const bpm = detectTempo(slice(sound, 0, 90));
        if (!bpm) throw new MediaError("No steady beat was found.", "Use music with clear drum hits, at least 5 seconds long, or tap the tempo.");
        setTempo(bpm);
        return { results: [], note: `${file.name}: about ${bpm} BPM. Half or double of this may suit the music better.` };
      });
    });

  return (
    <Screen>
      <p className="view-big huge num" role="status" aria-label="Tempo">
        {String(settings.bpm)}
      </p>
      <p className="view-big center-text num" aria-hidden>
        {Array.from({ length: meter }, (_, i) => (i === beat ? "●" : "○")).join(" ")}
      </p>
      <div className="row center wrap">
        <Button variant="primary" icon={playing ? Square : Play} onClick={() => setPlaying(!playing)}>
          {playing ? "Stop" : "Start"}
        </Button>
        <Button icon={Hand} onClick={(event) => tap(event.timeStamp)}>
          Tap tempo
        </Button>
        <Button icon={FileAudio} disabled={job.busy} onClick={detect}>
          Find tempo of a file
        </Button>
      </div>
      {tapped !== null && <p className="caption center-text">Tapped: {tapped} BPM</p>}
      {panel}
      <JobPanel job={job} />
    </Screen>
  );
}
