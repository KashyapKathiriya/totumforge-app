"use client";
import { Check, Circle, CircleAlert, Copy, Download, FileArchive, FileText, LoaderCircle, Pause, Play, Plus, X } from "lucide-react";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { formatBytes, type EngineFile, type FileOutput, type OptionValues } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { PdfPages } from "@/visual/components/PdfPages";
import { Thumbnail, useFileUrl } from "@/visual/components/FilePicture";
import { TextView } from "@/visual/components/OutputView";
import { batchRunning, previewFile, startBatch, stopBatch } from "@/visual/lib/batch";
import { cn } from "@/visual/lib/cn";
import { agree, hasAgreed } from "@/visual/lib/consent";
import { recordRun } from "@/visual/lib/history";
import { addRecent } from "@/visual/lib/library";
import { chooseFiles, copyText, downloadFile, downloadFiles, downloadText, outputText } from "@/visual/lib/output";
import { applyPattern, uniqueNames } from "@/visual/lib/names";
import { plural } from "@/visual/lib/plural";
import { queue } from "@/visual/lib/queue";
import type { FileEntry } from "@/visual/lib/sessions";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { zipFiles } from "@/visual/lib/zip";
import { DropArea } from "./DropArea";
import { InlineOptions, OptionsPanel } from "./OptionsPanel";
import { PickPages } from "./pdfPageTools";
import type { ToolBodyProps } from "./ToolPage";
import { useActiveTool } from "./useActiveTool";
import { useFiles } from "./useFiles";

const StatusIcon = ({ status }: { status: FileEntry["status"] }) => {
  switch (status) {
    case "done":
      return <Check className="ok" aria-label="Done" />;
    case "failed":
      return <CircleAlert className="bad" aria-label="Failed" />;
    case "running":
      return <LoaderCircle className="spin" aria-label="Working" />;
    case "waiting":
      return <Circle className="muted" aria-label="Waiting" />;
    default:
      return <span />;
  }
};

/** The files inside a ZIP, each with its own download. */
const Parts = ({ parts, stale }: { parts: EngineFile[]; stale: boolean }) => (
  <ul className={cn("parts", stale && "stale")} aria-label="Results">
    {parts.map((part) => (
      <li key={part.name}>
        <Thumbnail blob={part.blob} type={part.type} />
        <span>
          <span className="clip block">{part.name}</span>
          <span className="caption num">{formatBytes(part.blob.size)}</span>
        </span>
        <IconButton icon={Download} label={`Download ${part.name}`} onClick={() => downloadFile(part)} />
      </li>
    ))}
  </ul>
);

/** The same shape before and after, so one picture can lie over the other. */
const sameShape = ({ image }: FileOutput) => !image || Math.abs(image.from.width / image.from.height - image.to.width / image.to.height) < 0.02;

/** Before and after in one picture, with a line that can be dragged across. */
function Compare({ entry, output }: { entry: FileEntry; output?: FileOutput }) {
  const [at, setAt] = useState(50);
  const before = useFileUrl(entry.file.blob);
  const after = useFileUrl(output?.file.blob);
  if (!before) return null;
  // Most browsers cannot show a HEIC photo, so its result stands alone.
  const laid = output && sameShape(output) && !output.image?.clear && entry.file.type !== "image/heic";
  /* eslint-disable @next/next/no-img-element -- These are files in memory, not addresses the image service can reach. */
  return (
    <div className={output?.image?.clear ? "compare cut" : "compare"} style={{ "--x": `${at}%` } as CSSProperties}>
      {output && !laid ? after && <img src={after} alt={`New ${output.file.name}`} /> : <img src={before} alt={`Original ${entry.file.name}`} />}
      {after && output && laid && (
        <>
          <img className="after" src={after} alt={`New ${output.file.name}`} />
          <span className="bar" />
          <span className="tag num" style={{ left: 8 }}>
            Before · {formatBytes(entry.file.blob.size)}
          </span>
          <span className="tag num" style={{ right: 8 }}>
            After · {formatBytes(output.file.blob.size)}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={at}
            aria-label="Compare before and after"
            onChange={(event) => setAt(event.target.valueAsNumber)}
          />
        </>
      )}
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}

function Preview({
  entry,
  tool,
  options,
  onOptions,
}: {
  entry: FileEntry;
  tool: string;
  options: OptionValues;
  onOptions: (options: OptionValues) => void;
}) {
  const { status, output, error, progress } = entry;
  if (status === "failed" && error)
    return (
      <div className="preview">
        <ErrorBox error={error} />
      </div>
    );
  if (output && output.kind !== "file")
    return (
      <div className={status === "outdated" ? "output stale" : "output"} tabIndex={0} role="region" aria-label={`Result for ${entry.file.name}`}>
        <p className="caption">{output.facts.join(" · ")}</p>
        <TextView value={outputText(output) ?? ""} />
      </div>
    );
  if (output?.parts) return <Parts parts={output.parts} stale={status === "outdated"} />;
  // A PDF shows its pages: the result once there is one, and what went in before that.
  const result = output?.file.type === "application/pdf" && status === "done" ? output : null;
  const source = !result && entry.file.type === "application/pdf" && status !== "running" ? entry.file : null;
  const password = typeof options.password === "string" ? options.password : "";
  if (result)
    return (
      <div className="preview paged" role="region" aria-label="Preview" tabIndex={0}>
        <p className="caption pages-note">
          {result.file.name} · {result.facts.join(" · ")}
        </p>
        <PdfPages key="result" file={result.file} label={`Pages of ${result.file.name}`} />
      </div>
    );
  if (source)
    return (
      <div className="preview paged" role="region" aria-label="Preview" tabIndex={0}>
        {tool === "pdf-extract-pages" ? (
          <>
            <p className="caption pages-note">Click pages to mark them.</p>
            <PickPages file={source} password={password} options={options} onOptions={onOptions} />
          </>
        ) : (
          <>
            <p className="caption pages-note">Choose the options, then press Run.</p>
            <PdfPages file={source} password={password} label={`Pages of ${source.name}`} />
          </>
        )}
      </div>
    );
  return (
    <div className="preview">
      {entry.file.type?.startsWith("image/") && (output || entry.file.type !== "image/heic") ? (
        <Compare entry={entry} output={output} />
      ) : (
        <div className="empty-state">
          <FileText aria-hidden />
          <h2>{output?.file.name ?? entry.file.name}</h2>
          <p>{output ? output.facts.join(" · ") : status === "running" ? "" : "Choose the options, then press Run."}</p>
        </div>
      )}
      {status === "running" && progress && (
        <div className="preview-progress">
          <p className="num">
            {progress.label} · {Math.round(progress.fraction * 100)}%
          </p>
          <ProgressBar fraction={progress.fraction} />
        </div>
      )}
    </div>
  );
}

export const ProgressBar = ({ fraction }: { fraction: number }) => (
  <span className="progress" aria-hidden>
    <i style={{ transform: `scaleX(${fraction})` }} />
  </span>
);

/** Tools that turn each file into its own result. */
export function BatchTool({ tool, onBench = false }: ToolBodyProps) {
  const { session, change, input, add, addSample, clear } = useFiles(tool);
  const { files, options, pattern = "" } = session;
  const paused = useStore(queue.paused);
  const Options = onBench ? InlineOptions : OptionsPanel;
  const [selectedId, select] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const selected = files.find((entry) => entry.id === selectedId) ?? files[0];

  const busy = batchRunning(files);
  const done = files.filter((entry) => entry.status === "done");
  const failed = files.filter((entry) => entry.status === "failed");
  const left = files.filter((entry) => entry.status !== "done" && entry.status !== "failed");
  const outputs = done.flatMap((entry) => entry.output ?? []);
  const texts = outputs.flatMap((output) => outputText(output) ?? []);
  const results = done.flatMap((entry) => {
    const { file, output } = entry;
    if (output?.kind !== "file") return [];
    const { name } = output.file;
    const named = pattern && applyPattern(pattern, { from: file.name, result: name, n: files.indexOf(entry) + 1, ...output.image?.to });
    return [{ ...output.file, name: named || name }];
  });

  const start = (entries: FileEntry[]) => {
    if (!entries.length || busy) return;
    if (tool.asset && !hasAgreed(tool.slug)) return setAsking(true);
    addRecent(tool.slug);
    recordRun(tool, options, { [input.id]: entries.map((entry) => entry.file) });
    void startBatch(
      tool.slug,
      entries.map((entry) => entry.id),
    );
  };
  // With everything done, running again repeats the whole list.
  const run = () => start(left.length ? left : files);
  const setOptions = (next: OptionValues) =>
    change((current) => ({
      options: next,
      files: current.files.map((entry) => (entry.status === "done" || entry.status === "failed" ? { ...entry, status: "outdated" } : entry)),
    }));

  // A quick tool shows the selected file's result right away. One with a download waits to be asked.
  const previewId = tool.asset || tool.manual || busy ? undefined : selected?.id;
  const preview = useCallback(() => previewId !== undefined && previewFile(tool.slug, previewId), [previewId, tool.slug]);
  useEffect(() => {
    const timer = setTimeout(preview, 150);
    return () => clearTimeout(timer);
  }, [preview, options]);

  const named = () => {
    const names = uniqueNames(results.map((file) => file.name));
    return results.map((file, i) => ({ ...file, name: names[i] }));
  };
  const download = () => {
    void downloadFiles(named());
    if (texts.length) downloadText(texts.join("\n\n"), `${tool.slug}.txt`);
  };
  const downloadZip = async () => {
    const list = named();
    if (texts.length) list.push({ name: `${tool.slug}.txt`, blob: new Blob([texts.join("\n\n")]) });
    try {
      downloadFile({ name: `${tool.slug}.zip`, blob: await zipFiles(list) });
    } catch {
      toast("The ZIP could not be made. Download the files without it.");
    }
  };
  const copy = () => texts.length && copyText(texts.join("\n\n"), "Text copied");
  const addFiles = (list: Parameters<typeof add>[0]) => {
    void add(list);
    return true;
  };
  useActiveTool({ slug: tool.slug, run, copy, download, addFiles: onBench ? undefined : addFiles });

  const status = () => {
    if (busy) return `${paused ? "Paused, " : ""}${done.length + failed.length} of ${files.length} done`;
    if (!done.length && !failed.length) return `${plural(files.length, "file")} ready`;
    const problems = failed.length ? `, ${failed.length} failed` : "";
    const resized = outputs.every((output) => output.kind === "file" && output.image);
    if (!results.length || !resized) return `${done.length} of ${files.length} done${problems}`;
    const before = done.reduce((sum, entry) => sum + entry.file.blob.size, 0);
    const after = results.reduce((sum, file) => sum + file.blob.size, 0);
    const saved = after < before ? `, ${Math.round(100 - (100 * after) / before)}% smaller` : "";
    return `${done.length} of ${files.length} done${problems} · ${formatBytes(before)} to ${formatBytes(after)}${saved}`;
  };

  if (asking && tool.asset)
    return (
      <div className="frame bare">
        <div className="empty-state">
          <h2>This tool needs one download</h2>
          <p>
            {tool.asset.name}, {tool.asset.size}, from {tool.asset.from}. Your images stay on this device.
          </p>
          <div className="row">
            <Button
              variant="primary"
              autoFocus
              onClick={() => {
                agree(tool.slug);
                setAsking(false);
                run();
              }}
            >
              Download and continue
            </Button>
            <Button onClick={() => setAsking(false)}>Not now</Button>
          </div>
        </div>
      </div>
    );

  return (
    <div className={tool.options.length ? "frame" : "frame bare"}>
      <div className="work">
        {!files.length ? (
          <DropArea input={input} limits={tool.limits} onFiles={add} onSample={addSample} />
        ) : (
          <>
            <div className="stage">
              <div className="file-list">
                <ul aria-label="Files">
                  {files.map((entry) => (
                    <li key={entry.id}>
                      <button type="button" className="file-row" aria-pressed={entry.id === selected?.id} onClick={() => select(entry.id)}>
                        <Thumbnail blob={entry.file.blob} type={entry.file.type} />
                        <span>
                          <span className="clip block">{entry.file.name}</span>
                          <span className="caption num clip block">
                            {entry.error && entry.status === "failed"
                              ? entry.error.message
                              : entry.output && entry.status === "done"
                                ? entry.output.facts.at(-1)
                                : formatBytes(entry.file.blob.size)}
                          </span>
                        </span>
                        <StatusIcon status={entry.status} />
                      </button>
                      {!busy && (
                        <IconButton
                          icon={X}
                          label={`Remove ${entry.file.name}`}
                          onClick={() => {
                            change((current) => ({ files: current.files.filter((other) => other.id !== entry.id) }));
                            // Undo puts this one back and leaves what was added since.
                            const at = files.indexOf(entry);
                            toast(`${entry.file.name} removed`, () =>
                              change((current) =>
                                current.files.some((other) => other.id === entry.id) ? current : { files: current.files.toSpliced(at, 0, entry) },
                              ),
                            );
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
                {!busy && (
                  <div className="row file-actions">
                    <Button variant="ghost" icon={Plus} onClick={() => chooseFiles({ multiple: true, accept: input.accept.join() }, add)}>
                      Add files
                    </Button>
                    <Button variant="ghost" onClick={clear}>
                      Clear
                    </Button>
                  </div>
                )}
                {results.length > 1 && (
                  <label className="name-pattern">
                    <span className="caption">Name results</span>
                    <input
                      className="input"
                      value={pattern}
                      placeholder="{name}.{ext}"
                      title="{name}, {ext}, {n}, {width} and {height} are filled in for each file."
                      maxLength={120}
                      spellCheck={false}
                      onChange={(event) => change({ pattern: event.target.value })}
                    />
                  </label>
                )}
              </div>
              {selected && <Preview key={selected.id} entry={selected} tool={tool.slug} options={options} onOptions={setOptions} />}
            </div>
            <div className="action-bar">
              <span className="status num" role="status">
                {status()}
              </span>
              {busy ? (
                <>
                  <Button icon={paused ? Play : Pause} onClick={() => queue.paused.set(!paused)}>
                    {paused ? "Resume" : "Pause"}
                  </Button>
                  <Button
                    onClick={() => {
                      stopBatch(tool.slug);
                      toast("Stopped. Finished files are kept.");
                    }}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  {failed.length > 0 && <Button onClick={() => start(failed)}>Retry failed</Button>}
                  <Button variant={outputs.length && !left.length ? "plain" : "primary"} onClick={run}>
                    {!left.length ? "Run again" : left.length === 1 ? "Run" : `Run all ${left.length}`}
                  </Button>
                  {texts.length > 0 && (
                    <Button variant={left.length ? "plain" : "primary"} icon={Copy} onClick={copy}>
                      Copy text
                    </Button>
                  )}
                  {results.length > 0 && (
                    <Button variant={left.length ? "plain" : "primary"} icon={Download} onClick={download}>
                      Download{results.length > 1 && ` ${results.length} files`}
                    </Button>
                  )}
                  {results.length > 1 && (
                    <Button icon={FileArchive} onClick={downloadZip}>
                      All as .zip
                    </Button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
      <Options tool={tool} options={options} onChange={setOptions} />
    </div>
  );
}
