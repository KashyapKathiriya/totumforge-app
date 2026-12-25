"use client";
import { Download, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { makeTone, type Wave } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import { downloadFile } from "@/visual/lib/output";
import { choice, range, Screen, useSettings } from "./media/kit";
import { toAudioBuffer } from "./media/media";

interface Playing {
  context: AudioContext;
  volume: GainNode;
  tone?: OscillatorNode;
}
const NOISE = ["white", "pink"];

export default function ToneGeneratorView() {
  const [settings, panel] = useSettings([
    choice("wave", "Sound", [
      ["sine", "Sine"],
      ["square", "Square"],
      ["triangle", "Triangle"],
      ["sawtooth", "Sawtooth"],
      ["sweep", "Sweep"],
      ["white", "White noise"],
      ["pink", "Pink noise"],
    ]),
    range("from", "Frequency", 20, 20000, 440, "Hz", {
      typed: true,
      when: { option: "wave", is: ["sine", "square", "triangle", "sawtooth", "sweep"] },
    } as never),
    range("to", "Sweep up or down to", 20, 20000, 10000, "Hz", { typed: true, when: { option: "wave", is: ["sweep"] } } as never),
    range("seconds", "Length of sweep and file", 1, 300, 10, "s", { typed: true } as never),
    range("volume", "Volume", 0, 100, 10, "%"),
  ]);
  const [playing, setPlaying] = useState(false);
  const live = useRef<Playing | null>(null);
  const wave = settings.wave as Wave;
  const level = Number(settings.volume) / 100;
  const from = Number(settings.from);
  const to = Number(settings.to);
  const seconds = Number(settings.seconds);

  const stop = () => {
    const current = live.current;
    if (!current) return;
    live.current = null;
    setPlaying(false);
    current.volume.gain.setTargetAtTime(0, current.context.currentTime, 0.01);
    setTimeout(() => void current.context.close(), 100);
  };
  useEffect(() => () => void live.current?.context.close(), []);

  const start = () => {
    const context = new AudioContext();
    const volume = context.createGain();
    volume.gain.setValueAtTime(0, context.currentTime);
    volume.gain.linearRampToValueAtTime(level, context.currentTime + 0.05);
    volume.connect(context.destination);
    const current: Playing = { context, volume };
    if (NOISE.includes(wave)) {
      const source = context.createBufferSource();
      source.buffer = toAudioBuffer(context, makeTone(wave, context.sampleRate, 6, 1, 0, 0));
      // The faded ends stay outside the loop.
      source.loop = true;
      source.loopStart = 0.5;
      source.loopEnd = 5.5;
      source.connect(volume);
      source.start(0, 0.5);
    } else {
      const tone = context.createOscillator();
      tone.type = wave === "sweep" ? "sine" : (wave as OscillatorType);
      tone.frequency.setValueAtTime(from, context.currentTime);
      tone.connect(volume);
      tone.start();
      if (wave === "sweep") {
        tone.frequency.exponentialRampToValueAtTime(to, context.currentTime + seconds);
        tone.stop(context.currentTime + seconds);
        tone.onended = () => live.current === current && stop();
      }
      current.tone = tone;
    }
    live.current = current;
    setPlaying(true);
  };

  // Volume and pitch follow the controls while the sound plays. A new kind of sound stops it.
  useEffect(() => {
    live.current?.volume.gain.setTargetAtTime(level, live.current.context.currentTime, 0.02);
  }, [level]);
  useEffect(() => {
    if (wave !== "sweep") live.current?.tone?.frequency.setTargetAtTime(from, live.current.context.currentTime, 0.02);
  }, [from, wave]);
  const kind = useRef(wave);
  useEffect(() => {
    if (kind.current !== wave) stop();
    kind.current = wave;
  });

  return (
    <Screen>
      {panel}
      <p className="caption">
        Start with your device turned down, above all with headphones. High and low tones can harm ears and speakers before they sound loud.
      </p>
      <div className="row wrap">
        <Button variant="primary" icon={playing ? Square : Play} onClick={playing ? stop : start}>
          {playing ? "Stop" : "Play"}
        </Button>
        <Button
          icon={Download}
          onClick={() =>
            downloadFile({
              name: `${wave}${NOISE.includes(wave) ? "-noise" : `-${from}hz`}.wav`,
              blob: wavBlob(makeTone(wave, 48000, seconds, level, from, to)),
            })
          }
        >
          Save WAV
        </Button>
      </div>
    </Screen>
  );
}
