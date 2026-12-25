"use client";
/** Recording a live stream: countdown, pause, stop, and freeing the devices afterwards. */
import { Pause, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import type { JobState } from "./kit";
import { aborted, clock, recorder, type Format } from "./media";

export interface Setup {
  stream: MediaStream;
  format: Format | undefined;
  countdown: number;
  name: string;
  done?: () => void;
}
type Phase = "idle" | "waiting" | "recording" | "paused";

export function useRecording(job: JobState) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(0);
  const [time, setTime] = useState(0);
  const tape = useRef<ReturnType<typeof recorder> | null>(null);
  const finish = useRef<() => void>(() => {});
  const stopRef = useRef<() => void>(() => {});
  // Leaving the screen lets go of the screen, camera and microphone.
  useEffect(() => () => finish.current(), []);

  const start = async (setup: (own: (stream: MediaStream) => MediaStream) => Promise<Setup>) => {
    job.reset();
    const streams: MediaStream[] = [];
    let after: (() => void) | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    const release = () => {
      cancelled = true;
      clearInterval(timer);
      streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      after?.();
      after = undefined;
    };
    finish.current = release;
    try {
      setPhase("waiting");
      const made = await setup((stream) => (streams.push(stream), stream));
      after = made.done;
      if (cancelled) return release();
      for (let n = made.countdown; n > 0 && !cancelled; n--) {
        setLeft(n);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      setLeft(0);
      if (cancelled) return;
      const current = (tape.current = recorder(made.stream, made.format));
      const end = async () => {
        if (cancelled) return;
        const blob = await current.stop();
        release();
        tape.current = null;
        setPhase("idle");
        void job.run(async () => [{ name: `${made.name}.${current.format.extension}`, blob }]);
      };
      finish.current = () => {
        if (current.media.state !== "inactive") void current.media.stop();
        release();
      };
      // The browser's own "Stop sharing" button, or an unplugged device, ends the recording too.
      made.stream.getTracks().forEach((t) => t.addEventListener("ended", () => void end()));
      stopRef.current = () => void end();
      current.start();
      setTime(0);
      setPhase("recording");
      timer = setInterval(() => setTime(current.time() / 1000), 200);
    } catch (error) {
      release();
      setPhase("idle");
      const name = (error as Error).name;
      const message =
        name === "NotAllowedError"
          ? "Recording was not allowed."
          : name === "NotFoundError"
            ? "No camera or microphone was found."
            : (error as Error).message;
      const fix = (error as { fix?: string }).fix ?? "Allow access when the browser asks, or in the site settings beside the address.";
      if (name !== "AbortError") void job.run(async () => Promise.reject(Object.assign(new Error(message), { fix })));
    }
  };
  return {
    phase,
    left,
    time,
    start,
    cancel: () => {
      finish.current();
      setPhase("idle");
      void job.run(async () => Promise.reject(aborted()));
    },
    stop: () => stopRef.current(),
    pause: () => {
      tape.current?.pause();
      setPhase("paused");
    },
    resume: () => {
      tape.current?.resume();
      setPhase("recording");
    },
  };
}

export function RecordingControls({ tape }: { tape: ReturnType<typeof useRecording> }) {
  if (tape.phase === "waiting")
    return (
      <>
        <p className="view-big huge num" role="status">
          {tape.left || "…"}
        </p>
        <div className="row center">
          <Button onClick={tape.cancel}>Cancel</Button>
        </div>
      </>
    );
  const paused = tape.phase === "paused";
  return (
    <div className="row wrap">
      <b className="num" role="timer">
        {paused ? "Paused" : "Recording"} {clock(tape.time)}
      </b>
      <Button icon={paused ? Play : Pause} onClick={paused ? tape.resume : tape.pause}>
        {paused ? "Resume" : "Pause"}
      </Button>
      <Button variant="primary" icon={Square} onClick={tape.stop}>
        Stop and save
      </Button>
    </div>
  );
}
