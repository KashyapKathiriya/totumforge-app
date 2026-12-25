"use client";
import { MonitorUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { choice, JobPanel, Screen, toggle, useJob, useSettings } from "./media/kit";
import { MediaError, videoFormats } from "./media/media";
import { RecordingControls, useRecording } from "./media/recording";

export default function ScreenRecorderView() {
  const formats = videoFormats();
  const [settings, panel] = useSettings([
    toggle("system", "Record the computer's sound", true, { hint: "Chrome and Edge offer this for tabs, and on Windows for the whole screen." }),
    toggle("mic", "Record the microphone"),
    choice("countdown", "Countdown", [
      ["3", "3 s"],
      ["0", "None"],
      ["5", "5 s"],
      ["10", "10 s"],
    ]),
    choice("format", "Save as", formats.length ? formats.map((f) => [f.value, f.label]) : [["webm", "WebM"]]),
  ]);
  const job = useJob();
  const tape = useRecording(job);
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = preview;
  }, [preview]);

  const start = () =>
    tape.start(async (own) => {
      if (!navigator.mediaDevices?.getDisplayMedia)
        throw new MediaError("This browser cannot record the screen.", "Use a desktop browser. Phones do not offer screen recording to web pages.");
      // Asked first, while the click still counts as the user's own.
      const screen = own(await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: Boolean(settings.system) }));
      const mic = settings.mic ? own(await navigator.mediaDevices.getUserMedia({ audio: true })) : null;
      const sounds = [screen, mic].filter((s): s is MediaStream => !!s && s.getAudioTracks().length > 0);
      let audio = sounds[0]?.getAudioTracks()[0];
      let close = () => {};
      if (sounds.length > 1) {
        const context = new AudioContext();
        const out = context.createMediaStreamDestination();
        sounds.forEach((s) => context.createMediaStreamSource(s).connect(out));
        audio = out.stream.getAudioTracks()[0];
        close = () => void context.close();
      }
      setPreview(screen);
      const stream = new MediaStream([...screen.getVideoTracks(), ...(audio ? [audio] : [])]);
      return {
        stream,
        format: formats.find((f) => f.value === settings.format) ?? formats[0],
        countdown: Number(settings.countdown),
        name: "screen-recording",
        done: () => {
          close();
          setPreview(null);
        },
      };
    });

  return (
    <Screen>
      {tape.phase === "idle" && panel}
      {preview && <video ref={video} className="media-shot" autoPlay muted playsInline aria-label="What is being recorded" />}
      {tape.phase === "idle" ? (
        <div className="row">
          <Button variant="primary" icon={MonitorUp} onClick={start}>
            Choose what to record
          </Button>
        </div>
      ) : (
        <RecordingControls tape={tape} />
      )}
      <JobPanel job={job} />
    </Screen>
  );
}
