"use client";
/** The parts that the media screens share. */
import { Input } from "@/visual/components/ui/input";
import { Download, FileUp, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { applies, cleanOptions, defaultOptions, formatBytes, type Option, type OptionValues } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { OptionControl } from "@/visual/components/OptionControl";
import { Announce } from "@/visual/components/Announce";
import { lengthOf, peaks, type Sound, type Span } from "@/visual/lib/media/dsp";
import { chooseFiles, downloadFile, downloadFiles } from "@/visual/lib/output";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { clock, type Job, type Result } from "./media";
import "./media.css";

/** Option values kept while the screen is open, and the controls for them. */
export function useSettings(options: Option[]) {
  const [values, setValues] = useState<OptionValues>(() => defaultOptions({ options }));
  const clean = cleanOptions({ options }, values);
  const panel = (
    <div className="media-settings">
      {options
        .filter((option) => applies(option.when, clean))
        .map((option) => (
          <OptionControl
            key={option.id}
            option={option}
            value={values[option.id] ?? option.default}
            onChange={(value) => setValues((all) => ({ ...all, [option.id]: value }))}
          />
        ))}
    </div>
  );
  return [clean, panel, setValues] as const;
}

export const choice = (id: string, label: string, choices: [string, string][], start = choices[0]?.[0] ?? "", more: Partial<Option> = {}): Option =>
  ({ id, label, type: "choice", default: start, choices: choices.map(([value, text]) => ({ value, label: text })), ...more }) as Option;
export const range = (id: string, label: string, min: number, max: number, start: number, unit?: string, more: Partial<Option> = {}): Option =>
  ({ id, label, type: "range", min, max, default: start, unit, ...more }) as Option;
export const toggle = (id: string, label: string, start = false, more: Partial<Option> = {}): Option =>
  ({ id, label, type: "switch", default: start, ...more }) as Option;
export const words = (id: string, label: string, placeholder = "", more: Partial<Option> = {}): Option =>
  ({ id, label, type: "text", default: "", placeholder, ...more }) as Option;

export interface Picked {
  file: File;
  url: string;
  id: number;
}
let picked = 0;

/** The files open on a screen. `multiple` adds to the list, otherwise a new file takes the old one's place. */
export function useFiles(slug: string, accept: string, multiple: boolean, onBench?: boolean) {
  const [files, setFiles] = useState<Picked[]>([]);
  const latest = useRef(files);
  useEffect(() => {
    latest.current = files;
  });
  useEffect(() => () => latest.current.forEach((f) => URL.revokeObjectURL(f.url)), []);
  const takes = (file: File) =>
    accept.split(",").some((kind) => (kind.startsWith(".") ? file.name.toLowerCase().endsWith(kind) : file.type.startsWith(kind.replace("*", ""))));
  const add = (list: Blob[], names?: string[]) => {
    const fitting = list.map((blob, i) => (blob instanceof File ? blob : new File([blob], names?.[i] ?? "file", { type: blob.type }))).filter(takes);
    if (!fitting.length) return false;
    const next = (multiple ? fitting : fitting.slice(0, 1)).map((file) => ({ file, url: URL.createObjectURL(file), id: ++picked }));
    if (!multiple) files.forEach((f) => URL.revokeObjectURL(f.url));
    setFiles(multiple ? [...files, ...next] : next);
    return true;
  };
  useActiveTool({
    slug,
    addFiles: onBench
      ? undefined
      : (list) =>
          add(
            list.map((f) => f.blob),
            list.map((f) => f.name),
          ),
  });
  const take = (event: DragEvent | ClipboardEvent, data: DataTransfer) => {
    if (!onBench || !data.files.length) return;
    event.preventDefault();
    event.stopPropagation();
    add([...data.files]);
  };
  return {
    files,
    setFiles,
    add,
    choose: () => chooseFiles({ multiple, accept }, (list) => add(list.map((f) => f.blob))),
    handlers: {
      onDragOver: (event: DragEvent) => onBench && event.preventDefault(),
      onDrop: (event: DragEvent) => take(event, event.dataTransfer),
      onPaste: (event: ClipboardEvent) => take(event, event.clipboardData),
    },
  };
}
export type Files = ReturnType<typeof useFiles>;

/** The button that opens files, and what is open. */
export function FileBar({ files, label, note }: { files: Files; label: string; note?: string }) {
  const one = files.files.length === 1 ? files.files[0].file : null;
  return (
    <div className={files.files.length ? "media-pick" : "media-pick empty"}>
      <Button variant={files.files.length ? "outline" : "default"} icon={FileUp} onClick={files.choose}>
        {label}
      </Button>
      <span className="caption">{one ? `${one.name}, ${formatBytes(one.size)}` : (note ?? "Or drop a file here. It stays on this device.")}</span>
    </div>
  );
}

/** One long task at a time, with progress, a way to stop it, and its results. */
export function useJob() {
  const [state, setState] = useState<{
    busy: boolean;
    progress: number;
    label: string;
    error?: { message: string; fix: string };
    results: Result[];
    note: string;
  }>({
    busy: false,
    progress: 0,
    label: "",
    results: [],
    note: "",
  });
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async (work: (job: Job) => Promise<Result[] | { results: Result[]; note: string }>) => {
    controller.current?.abort();
    const mine = (controller.current = new AbortController());
    const update = (part: Partial<typeof state>) => controller.current === mine && setState((all) => ({ ...all, ...part }));
    setState({ busy: true, progress: 0, label: "Working", results: [], note: "" });
    try {
      // Lets the progress bar appear before heavy arithmetic holds the page.
      await new Promise((resolve) => setTimeout(resolve, 30));
      const made = await work({ signal: mine.signal, progress: (fraction, label) => update({ progress: fraction, ...(label && { label }) }) });
      update({ busy: false, ...(Array.isArray(made) ? { results: made, note: "" } : made) });
    } catch (error) {
      if ((error as Error).name === "AbortError") return update({ busy: false });
      const message = error instanceof Error ? error.message : String(error);
      const fix = (error as { fix?: string }).fix ?? "Try another file or other settings.";
      update({ busy: false, error: { message, fix } });
    }
  };
  return {
    ...state,
    run,
    stop: () => {
      controller.current?.abort();
      setState((all) => ({ ...all, busy: false }));
    },
    reset: () => {
      controller.current?.abort();
      setState({ busy: false, progress: 0, label: "", results: [], note: "" });
    },
  };
}
export type JobState = ReturnType<typeof useJob>;

export function Problem({ message, fix }: { message: string; fix?: string }) {
  return (
    <div className="tool-error media-error" role="alert">
      <TriangleAlert aria-hidden />
      <div>
        <p>{message}</p>
        {fix && <p>{fix}</p>}
      </div>
    </div>
  );
}

function Preview({ result }: { result: Result }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const made = URL.createObjectURL(result.blob);
    // The address can only be made once the page is on screen, and is freed when it leaves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [result.blob]);
  if (!url) return null;
  const type = result.blob.type;
  if (type.startsWith("video/")) return <video className="media-shot" src={url} controls playsInline aria-label={result.name} />;
  if (type.startsWith("audio/")) return <audio className="media-wide" src={url} controls aria-label={result.name} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (type.startsWith("image/")) return <img className="media-shot" src={url} alt={result.name} />;
  return null;
}

/** Progress while working, then the finished files. */
export function JobPanel({ job }: { job: JobState }) {
  const made = job.results.length === 1 ? `${job.results[0].name} is ready` : job.results.length ? `${job.results.length} files are ready` : "";
  return (
    <>
      {/* Said once at the start and once at the end. The percentage would be read out at every step. */}
      <Announce busy={job.busy} done={job.error ? "" : [made, job.note].filter(Boolean).join(". ") || "Finished"} />
      {job.busy && (
        <div className="media-busy">
          <div className="row">
            <span className="caption grow">
              {job.label} {job.progress > 0 && `${Math.min(100, Math.round(job.progress * 100))}%`}
            </span>
            <Button icon={X} onClick={job.stop}>
              Stop
            </Button>
          </div>
          <div className="progress">
            <i style={{ display: "block", width: `${Math.min(100, Math.max(0, job.progress * 100))}%` }} />
          </div>
        </div>
      )}
      {job.error && <Problem {...job.error} />}
      {job.note && !job.busy && <p className="caption media-note">{job.note}</p>}
      {job.results.length > 0 && <Results results={job.results} />}
    </>
  );
}

async function zipped(results: Result[]) {
  const { zipSync } = await import("fflate");
  const entries: Record<string, Uint8Array> = {};
  for (const [i, r] of results.entries()) entries[entries[r.name] ? `${i + 1}-${r.name}` : r.name] = new Uint8Array(await r.blob.arrayBuffer());
  downloadFile({ name: "files.zip", blob: new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" }) });
}

export function Results({ results }: { results: Result[] }) {
  return (
    <section className="media-results" aria-label="Results">
      {results.length > 1 && (
        <div className="row wrap">
          <Button variant="default" icon={Download} onClick={() => void zipped(results)}>
            Download all as ZIP
          </Button>
          <Button onClick={() => void downloadFiles(results)}>Download each</Button>
        </div>
      )}
      {results.map((result, i) => (
        <div className="media-result" key={`${i}-${result.name}`}>
          {(results.length <= 6 || i < 6) && <Preview result={result} />}
          <div className="row">
            <span className="clip grow caption">
              {result.name}, {formatBytes(result.blob.size)}
            </span>
            {results.length > 1 ? (
              <IconButton icon={Download} label={`Download ${result.name}`} onClick={() => downloadFile(result)} />
            ) : (
              <Button variant="default" icon={Download} onClick={() => downloadFile(result)}>
                Download
              </Button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/** A waveform. Dragging on it selects a stretch. `shade` marks stretches that will be removed. */
export function Waveform({ sound, selection, onSelect, shade }: { sound: Sound; selection?: Span; onSelect?: (span: Span) => void; shade?: Span[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const anchor = useRef<number | null>(null);
  const duration = lengthOf(sound) / sound.rate;
  useEffect(() => {
    const element = canvas.current!;
    const draw = () => {
      const width = (element.width = Math.max(1, element.clientWidth * devicePixelRatio));
      const height = (element.height = Math.max(1, element.clientHeight * devicePixelRatio));
      const context = element.getContext("2d")!;
      const style = getComputedStyle(element);
      const paint = (span: Span, color: string, alpha: number) => {
        context.globalAlpha = alpha;
        context.fillStyle = color;
        context.fillRect((span.from / duration) * width, 0, Math.max(1, ((span.to - span.from) / duration) * width), height);
        context.globalAlpha = 1;
      };
      shade?.forEach((span) => paint(span, style.getPropertyValue("--shade"), 0.3));
      if (selection && selection.to > selection.from) paint(selection, style.color, 0.18);
      context.fillStyle = style.color;
      peaks(sound, Math.round(width)).forEach(([low, high], x) =>
        context.fillRect(x, (1 - Math.min(1, high)) * (height / 2), 1, Math.max(1, ((Math.min(1, high) - Math.max(-1, low)) * height) / 2)),
      );
      if (selection) paint({ from: selection.from, to: selection.from }, style.color, 1);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
  }, [sound, selection, shade, duration]);
  const at = (event: ReactPointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
  };
  return (
    <canvas
      ref={canvas}
      className="media-wave"
      role="img"
      aria-label={`Waveform, ${clock(duration)} long`}
      data-select={onSelect ? true : undefined}
      onPointerDown={(event) => {
        if (!onSelect) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        anchor.current = at(event);
        onSelect({ from: anchor.current, to: anchor.current });
      }}
      onPointerMove={(event) => {
        if (anchor.current === null) return;
        const now = at(event);
        onSelect?.({ from: Math.min(anchor.current, now), to: Math.max(anchor.current, now) });
      }}
      onPointerUp={() => (anchor.current = null)}
    />
  );
}

/** A number box in seconds, which keeps what is being typed. */
export function Seconds({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const number = Number(draft);
    if (draft.trim() && Number.isFinite(number)) onChange(Math.min(max, Math.max(0, number)));
    setDraft(null);
  };
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <Input
        className="num"
        type="number"
        min={0}
        max={Math.round(max * 1000) / 1000}
        step={0.1}
        value={draft ?? String(Math.round(value * 1000) / 1000)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && commit()}
      />
    </label>
  );
}

export function Screen({ files, children }: { files?: Files; children: ReactNode }) {
  return (
    <div className="view media" {...files?.handlers}>
      {children}
    </div>
  );
}
