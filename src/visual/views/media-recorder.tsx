"use client";
import { Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { choice, JobPanel, Screen, useJob, useSettings } from "./media/kit";
import { audioFormats, MediaError, videoFormats } from "./media/media";
import { RecordingControls, useRecording } from "./media/recording";

/** A bar that follows the level of the microphone. */
function Level({ stream }: { stream: MediaStream }) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!stream.getAudioTracks().length) return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(data);
      const peak = data.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
      // The bar covers -60 to 0 dBFS.
      setLevel(peak ? Math.max(0, 1 + Math.log10(peak) / 3) : 0);
    }, 80);
    return () => {
      clearInterval(timer);
      void context.close();
    };
  }, [stream]);
  return (
    <div
      className="progress"
      role="meter"
      aria-label="Microphone level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(level * 100)}
    >
      <i style={{ display: "block", width: `${level * 100}%` }} />
    </div>
  );
}

export default function MediaRecorderView() {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const list = (kind: MediaDeviceKind, label: string) =>
    devices.filter((d) => d.kind === kind && d.deviceId).map((d, i): [string, string] => [d.deviceId, d.label || `${label} ${i + 1}`]);
  const [mode, modePanel] = useSettings([
    choice("mode", "Record", [
      ["video", "Camera and voice"],
      ["audio", "Voice only"],
    ]),
  ]);
  const withVideo = mode.mode === "video";
  const formats = withVideo ? videoFormats() : audioFormats();
  const [settings, panel] = useSettings([
    ...(withVideo ? [choice("camera", "Camera", [["", "Default camera"], ...list("videoinput", "Camera")])] : []),
    choice("microphone", "Microphone", [["", "Default microphone"], ...list("audioinput", "Microphone")]),
    choice("countdown", "Countdown", [
      ["0", "None"],
      ["3", "3 s"],
      ["5", "5 s"],
    ]),
    choice(
      withVideo ? "video" : "audio",
      "Format",
      formats.map((f) => [f.value, f.label]),
    ),
  ]);
  const job = useJob();
  const tape = useRecording(job);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  const start = () =>
    tape.start(async (own) => {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new MediaError("This browser cannot use a camera or microphone here.", "Open the page over https or on localhost.");
      const pick = (id: unknown) => (id ? { deviceId: { exact: String(id) } } : true);
      const made = own(await navigator.mediaDevices.getUserMedia({ audio: pick(settings.microphone), video: withVideo && pick(settings.camera) }));
      // Device names are only given once access is allowed.
      setDevices(await navigator.mediaDevices.enumerateDevices());
      setStream(made);
      const chosen = withVideo ? settings.video : settings.audio;
      return {
        stream: made,
        format: formats.find((f) => f.value === chosen) ?? formats[0],
        countdown: Number(settings.countdown),
        name: withVideo ? "camera-recording" : "voice-recording",
        done: () => setStream(null),
      };
    });

  return (
    <Screen>
      {tape.phase === "idle" && (
        <>
          {modePanel}
          {panel}
        </>
      )}
      {stream && withVideo && <video ref={video} className="media-shot" autoPlay muted playsInline aria-label="Camera preview" />}
      {stream && <Level stream={stream} />}
      {tape.phase === "idle" ? (
        <div className="row">
          <Button variant="primary" icon={Video} onClick={start}>
            Start recording
          </Button>
        </div>
      ) : (
        <RecordingControls tape={tape} />
      )}
      <JobPanel job={job} />
    </Screen>
  );
}
