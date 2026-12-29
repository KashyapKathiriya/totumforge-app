"use client";
import { FolderOpen, LoaderCircle, Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { formatBytes, run, sampleFiles, type EngineFile, type FileItem, type OptionValues, type Output, type ToolErrorInfo } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { Announce } from "@/visual/components/Announce";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { toErrorInfo } from "@/visual/lib/useRun";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import "./p4files.css";

/** Runs the engine for one screen. A newer run stops the older one. */
export function useJob(slug: string) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<ToolErrorInfo | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const go = useCallback(
    async (files: FileItem[], options: OptionValues = {}): Promise<Output | null> => {
      controller.current?.abort();
      const mine = (controller.current = new AbortController());
      setBusy("Working");
      setError(null);
      try {
        const { output } = await run(slug, { files }, options, {
          signal: mine.signal,
          onProgress: (fraction, label) => !mine.signal.aborted && setBusy(`${label ?? "Working"} · ${Math.round(fraction * 100)}%`),
        });
        if (mine.signal.aborted) return null;
        setBusy("");
        return output;
      } catch (problem) {
        if (mine.signal.aborted) return null;
        setBusy("");
        setError(toErrorInfo(problem));
        return null;
      }
    },
    [slug],
  );
  const stop = useCallback(() => {
    controller.current?.abort();
    setBusy("");
    setError(null);
  }, []);
  const fail = useCallback((problem: unknown) => setError(toErrorInfo(problem)), []);
  return { go, stop, fail, busy, error };
}

export const Status = ({ job }: { job: ReturnType<typeof useJob> }) => (
  <>
    {/* Said once at the start and once at the end. The percentage would be read out at every step. */}
    <Announce busy={Boolean(job.busy)} done={job.error ? "" : "Finished"} />
    {job.busy && (
      <p className="row caption">
        <LoaderCircle className="spin" aria-hidden /> {job.busy}
        <Button variant="ghost" icon={X} onClick={job.stop}>
          Cancel
        </Button>
      </p>
    )}
    {job.error && <ErrorBox error={job.error} />}
  </>
);

/** The value of a text result as data. */
export const read = <T,>(output: Output | null): T | null => (output?.kind === "text" ? (JSON.parse(output.value) as T) : null);

export interface Picked extends EngineFile {
  fields?: Record<string, string>;
}

/** Files from the file window. A folder keeps the paths inside it, without its own name. */
function pick(folder: boolean, multiple: boolean, accept: string, done: (files: Picked[]) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = multiple;
  input.accept = accept;
  if (folder) input.webkitdirectory = true;
  input.onchange = () => {
    const files = [...(input.files ?? [])].map((file) => ({
      name: folder ? file.webkitRelativePath.split("/").slice(1).join("/") || file.name : file.name,
      blob: file,
      fields: { modified: String(file.lastModified) },
    }));
    if (files.length) done(files);
  };
  input.click();
}

interface PickerProps {
  slug: string;
  title: string;
  hint: string;
  onFiles: (files: Picked[]) => void;
  /** Offer a whole folder as well as single files. */
  folder?: boolean;
  multiple?: boolean;
  accept?: string;
  /** Leave out the sample button, such as for the second of two folders. */
  sample?: boolean;
  children?: ReactNode;
}

export function Picker({ slug, title, hint, onFiles, folder = false, multiple = false, accept = "", sample = true, children }: PickerProps) {
  const [over, setOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<ToolErrorInfo | null>(null);
  const give = (files: Picked[]) => onFiles(multiple || folder ? files : files.slice(0, 1));
  const drop = (event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setOver(false);
    const files = [...event.dataTransfer.files].map((file) => ({ name: file.name, blob: file, fields: { modified: String(file.lastModified) } }));
    if (files.length) give(files);
  };
  return (
    <div
      className={over ? "pf-drop over" : "pf-drop"}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <h2>{title}</h2>
      <p className="caption">{hint}</p>
      <div className="row center">
        {folder && (
          <Button variant="default" icon={FolderOpen} onClick={() => pick(true, true, "", give)}>
            Choose folder
          </Button>
        )}
        <Button variant={folder ? "outline" : "default"} icon={Upload} onClick={() => pick(false, multiple || folder, accept, give)}>
          {multiple || folder ? "Choose files" : "Choose file"}
        </Button>
        {sample && (
          <Button
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              setFailed(null);
              try {
                onFiles(await sampleFiles(slug));
              } catch (error) {
                setFailed(toErrorInfo(error));
              }
              setLoading(false);
            }}
          >
            {loading ? "Making a sample" : "Try a sample"}
          </Button>
        )}
      </div>
      {failed && <ErrorBox error={failed} />}
      {children}
    </div>
  );
}

/** Lets drops and pastes anywhere on the tool page reach the screen. */
export function useDrops(slug: string, onBench: boolean | undefined, onFiles: (files: Picked[]) => void) {
  useActiveTool({
    slug,
    addFiles: onBench
      ? undefined
      : (files) => {
          onFiles(files);
          return true;
        },
  });
}

/** The open file, and a way to choose another. */
export const FileBar = ({ file, onClose, children }: { file: EngineFile; onClose: () => void; children?: ReactNode }) => (
  <div className="row pf-bar">
    <span className="clip grow">
      {file.name} <span className="caption num">{formatBytes(file.blob.size)}</span>
    </span>
    {children}
    <Button variant="ghost" icon={X} onClick={onClose}>
      Close
    </Button>
  </div>
);
