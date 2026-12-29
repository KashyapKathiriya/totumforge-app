"use client";
import { Input } from "@/visual/components/ui/input";
import { Camera, Copy, Mic, MonitorUp, Square } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/visual/components/controls";
import { copyText } from "@/visual/lib/output";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import "./day.css";

const yes = (value: unknown) => (value ? "Yes" : "No");

function screenFacts(): [string, string][] {
  const ratio = window.devicePixelRatio || 1;
  return [
    ["Screen", `${screen.width} × ${screen.height}`],
    ["Real pixels", `about ${Math.round(screen.width * ratio)} × ${Math.round(screen.height * ratio)}`],
    ["Window", `${window.innerWidth} × ${window.innerHeight}`],
    ["Pixel ratio", String(Math.round(ratio * 100) / 100)],
    ["Color depth", `${screen.colorDepth} bit`],
    ["Wide color (P3)", yes(matchMedia("(color-gamut: p3)").matches)],
    ["HDR", yes(matchMedia("(dynamic-range: high)").matches)],
    ["Theme", matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light"],
    ["Less motion", yes(matchMedia("(prefers-reduced-motion: reduce)").matches)],
    ["Touch points", String(navigator.maxTouchPoints)],
    ["Processor threads", String(navigator.hardwareConcurrency || "Unknown")],
    ["Language", navigator.language],
    ["Online", yes(navigator.onLine)],
  ];
}

function featureFacts(): [string, string][] {
  const has = (name: string) => name in globalThis;
  let webgl = false;
  try {
    webgl = Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {}
  return [
    ["WebAssembly", yes(has("WebAssembly"))],
    ["WebGL 2", yes(webgl)],
    ["WebGPU", yes("gpu" in navigator)],
    ["Web Workers", yes(has("Worker"))],
    ["Offscreen canvas", yes(has("OffscreenCanvas"))],
    ["Service worker", yes("serviceWorker" in navigator)],
    ["Clipboard", yes(navigator.clipboard)],
    ["Share sheet", yes("share" in navigator)],
    ["Notifications", yes(has("Notification"))],
    ["File picker to save", yes(has("showSaveFilePicker"))],
    ["WebRTC", yes(has("RTCPeerConnection"))],
    ["Speech synthesis", yes(has("speechSynthesis"))],
  ];
}

const Facts = ({ rows }: { rows: [string, string][] }) => (
  <dl className="view-facts">
    {rows.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd className="num">{value}</dd>
      </div>
    ))}
  </dl>
);

function Keyboard() {
  const [keys, setKeys] = useState<string[]>([]);
  const onKeyDown = (event: KeyboardEvent) => {
    // Tab still moves on, so that the box is never a trap.
    if (event.key === "Tab") return;
    event.preventDefault();
    event.stopPropagation();
    const key = event.code || event.key;
    setKeys((all) => (all.includes(key) ? all : [...all, key]));
  };
  return (
    <>
      <Input
        aria-label="Keyboard test"
        placeholder="Click here and press every key you want to test"
        value=""
        onChange={() => {}}
        onKeyDown={onKeyDown}
        onKeyUp={(event) => event.preventDefault()}
      />
      <p className="caption" role="status">
        {keys.length ? `${keys.length} different keys seen: ${keys.join(", ")}` : "Tab moves on. The system keeps some shortcuts."}
      </p>
    </>
  );
}

/** A camera or microphone that is on only while this part asks for it. */
function useStream(constraints: MediaStreamConstraints) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);
  const start = async () => {
    setProblem("");
    try {
      const next = await navigator.mediaDevices.getUserMedia(constraints);
      if (alive.current) setStream(next);
      else next.getTracks().forEach((track) => track.stop());
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      setProblem(
        name === "NotAllowedError"
          ? "Access was refused. Allow it in the address bar, then try again."
          : name === "NotFoundError"
            ? "No device was found. Plug one in, then try again."
            : "It could not be started. Another program may be using it.",
      );
    }
  };
  return { stream, problem, start, stop: () => setStream(null) };
}

function Microphone() {
  const mic = useStream({ audio: true });
  const meter = useRef<HTMLMeterElement>(null);
  const { stream } = mic;
  useEffect(() => {
    if (!stream) return;
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    let frame = 0;
    const draw = () => {
      analyser.getFloatTimeDomainData(data);
      const loud = Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
      // From -60 dB, which is near silence, to 0.
      if (meter.current) meter.current.value = Math.max(0, 1 + Math.log10(loud || 1e-6) / 3);
      frame = requestAnimationFrame(draw);
    };
    void audio.resume();
    draw();
    return () => {
      cancelAnimationFrame(frame);
      void audio.close();
    };
  }, [stream]);
  return (
    <>
      <div className="row wrap">
        <Button icon={stream ? Square : Mic} onClick={stream ? mic.stop : mic.start}>
          {stream ? "Stop microphone" : "Test microphone"}
        </Button>
        <span className="caption" role="status">
          {mic.problem || (stream ? `${stream.getAudioTracks()[0]?.label || "Microphone"}. Speak and watch the bar.` : "Nothing is recorded.")}
        </span>
      </div>
      {stream && <meter className="day-meter" ref={meter} min={0} max={1} aria-label="Sound level" />}
    </>
  );
}

function CameraTest() {
  const camera = useStream({ video: true });
  const [size, setSize] = useState("");
  const { stream } = camera;
  return (
    <>
      <div className="row wrap">
        <Button icon={stream ? Square : Camera} onClick={stream ? camera.stop : camera.start}>
          {stream ? "Stop camera" : "Test camera"}
        </Button>
        <span className="caption" role="status">
          {camera.problem || (stream ? `${stream.getVideoTracks()[0]?.label || "Camera"} ${size}` : "The picture stays on this device.")}
        </span>
      </div>
      {stream && (
        <video
          className="day-video"
          aria-label="Camera picture, mirrored"
          autoPlay
          playsInline
          muted
          ref={(node) => {
            if (node && node.srcObject !== stream) node.srcObject = stream;
          }}
          onResize={(event) => setSize(`${event.currentTarget.videoWidth} × ${event.currentTarget.videoHeight}`)}
        />
      )}
    </>
  );
}

const COLORS = ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"];

function DeadPixels() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState(0);
  const close = () => {
    dialog.current?.close();
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  const open = () => {
    setColor(0);
    dialog.current?.showModal();
    // Where full screen is refused, the colors still fill the window.
    void dialog.current?.requestFullscreen?.().catch(() => {});
  };
  return (
    <>
      <div className="row wrap">
        <Button icon={MonitorUp} onClick={open}>
          Look for dead pixels
        </Button>
        <span className="caption">Click or press a key for the next color. Escape leaves.</span>
      </div>
      <dialog
        ref={dialog}
        className="day-pixels"
        aria-label="Dead pixel test. Click for the next color, Escape to leave."
        style={{ background: COLORS[color] }}
        onClick={() => (color + 1 < COLORS.length ? setColor(color + 1) : close())}
        onKeyDown={(event) => {
          if (event.key === "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          setColor((color + 1) % COLORS.length);
        }}
        onClose={close}
      />
    </>
  );
}

export default function DeviceCheckView() {
  const [facts, setFacts] = useState(() => ({ screen: screenFacts(), features: featureFacts() }));
  useEffect(() => {
    const update = () => setFacts((old) => ({ ...old, screen: screenFacts() }));
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const copy = () => copyText([...facts.screen, ...facts.features].map(([label, value]) => `${label}: ${value}`).join("\n"), "Report copied");
  useActiveTool({ slug: "device-check", copy });

  return (
    <div className="view">
      <h2>Screen and system</h2>
      <Facts rows={facts.screen} />
      <h2>Browser features</h2>
      <Facts rows={facts.features} />
      <div className="row">
        <Button icon={Copy} onClick={copy}>
          Copy report
        </Button>
      </div>
      <h2>Screen colors</h2>
      <DeadPixels />
      <h2>Keyboard</h2>
      <Keyboard />
      <h2>Microphone</h2>
      <Microphone />
      <h2>Camera</h2>
      <CameraTest />
    </div>
  );
}
