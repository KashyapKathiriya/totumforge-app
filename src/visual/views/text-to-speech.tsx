"use client";
import { Slider } from "@/visual/components/ui/slider";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Pause, Play, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/visual/components/controls";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { Area, Select } from "./textdev-common";

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

let voices: SpeechSynthesisVoice[] = [];
const subscribe = (changed: () => void) => {
  const speech = synth();
  speech?.addEventListener("voiceschanged", changed);
  return () => speech?.removeEventListener("voiceschanged", changed);
};
const list = () => {
  const now = synth()?.getVoices() ?? [];
  // The same list must be the same object, or the screen would never settle.
  if (now.length !== voices.length || now.some((voice, i) => voice.voiceURI !== voices[i].voiceURI)) voices = now;
  return voices;
};

/** Some voices stop part way through long text, so it is spoken a sentence or so at a time. */
function pieces(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!?。！？])\s+|\n+/)) {
    let rest = sentence.trim();
    while (rest.length > 220) {
      const space = rest.lastIndexOf(" ", 220);
      const cut = space > 80 ? space : 220;
      out.push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

export default function TextToSpeech({ onBench }: ViewProps) {
  const all = useSyncExternalStore(subscribe, list, () => voices);
  const [text, setText] = useState("Measure twice and cut once. A sharp tool is a safe tool.");
  const [online, setOnline] = useState(false);
  const [chosen, setChosen] = useState("");
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [state, setState] = useState<"idle" | "speaking" | "paused">("idle");
  const [at, setAt] = useState({ index: 0, parts: [] as string[] });
  const [problem, setProblem] = useState("");
  /** Changes with each start and stop, so that events from an old reading are ignored. */
  const reading = useRef(0);

  const usable = all.filter((voice) => online || voice.localService);
  const language = typeof navigator === "undefined" ? "en" : navigator.language.slice(0, 2);
  const voice =
    usable.find((v) => v.voiceURI === chosen) ??
    usable.find((v) => v.localService && v.default) ??
    usable.find((v) => v.localService && v.lang.startsWith(language)) ??
    usable[0];

  const stop = () => {
    reading.current++;
    synth()?.cancel();
    setState("idle");
  };
  // Silence when the screen is left.
  useEffect(
    () => () => {
      reading.current++;
      synth()?.cancel();
    },
    [],
  );

  const speak = () => {
    const speech = synth();
    // Without a named voice the browser could pick one that sends the text away.
    if (!speech || !voice || !text.trim()) return;
    stop();
    const turn = reading.current;
    const parts = pieces(text.slice(0, 100_000));
    setProblem("");
    setState("speaking");
    const say = (index: number) => {
      if (turn !== reading.current) return;
      if (index >= parts.length) return setState("idle");
      setAt({ index, parts });
      const utterance = new SpeechSynthesisUtterance(parts[index]);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.onend = () => say(index + 1);
      utterance.onerror = (event) => {
        if (turn !== reading.current) return;
        setState("idle");
        setProblem(`The voice could not speak (${event.error}). Try another voice.`);
      };
      speech.speak(utterance);
    };
    say(0);
  };
  const pause = () => {
    if (state === "paused") {
      synth()?.resume();
      setState("speaking");
    } else {
      synth()?.pause();
      setState("paused");
    }
  };
  useActiveTool({ slug: "text-to-speech", run: speak, setText: onBench ? undefined : setText });

  return (
    <div className="view">
      <Area
        label="Text"
        value={text}
        onChange={(next) => {
          setText(next);
          if (state !== "idle") stop();
        }}
        rows={8}
      />
      <div className="td-fields">
        <Select
          label="Voice"
          value={voice?.voiceURI ?? ""}
          onChange={(value) => {
            stop();
            setChosen(value);
          }}
          choices={
            usable.length
              ? usable.map((v) => [v.voiceURI, `${v.name} (${v.lang})${v.localService ? "" : ", online"}`] as const)
              : [["", "No voice available"] as const]
          }
        />
        <label className="field">
          <span className="field-label">Speed {rate.toFixed(1)}×</span>
          <Slider min={0.5} max={2} step={0.1} value={rate} onValueChange={(next) => setRate(next)} />
        </label>
        <label className="field">
          <span className="field-label">Pitch {pitch.toFixed(1)}</span>
          <Slider min={0} max={2} step={0.1} value={pitch} onValueChange={(next) => setPitch(next)} />
        </label>
      </div>
      <label className="switch">
        Offer online voices
        <Checkbox
          checked={online}
          onCheckedChange={(checked) => {
            stop();
            setOnline(checked);
          }}
        />
      </label>
      {voice && !voice.localService && (
        <p className="caption" role="alert">
          This is an online voice. Your browser sends the text to the voice maker&apos;s servers to speak it.
        </p>
      )}
      {!synth() && <p role="alert">This browser cannot speak text.</p>}
      {synth() && !usable.length && (
        <p className="caption">
          {all.length
            ? "This browser has only online voices. Turn them on above to use one."
            : "No voices found. Your system may need a speech voice installed."}
        </p>
      )}
      <div className="row wrap">
        <Button variant="default" icon={Play} disabled={!voice || !text.trim()} onClick={speak}>
          Speak
        </Button>
        <Button icon={Pause} disabled={state === "idle"} onClick={pause}>
          {state === "paused" ? "Resume" : "Pause"}
        </Button>
        <Button icon={Square} disabled={state === "idle"} onClick={stop}>
          Stop
        </Button>
      </div>
      <p role="status">{state === "idle" ? "" : at.parts[at.index]}</p>
      {problem && <p role="alert">{problem}</p>}
      <p className="caption">Changes to speed and pitch apply the next time you press Speak.</p>
    </div>
  );
}
