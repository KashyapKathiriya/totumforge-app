"use client";
import { platform } from "@/platform/current";
import { Input } from "@/visual/components/ui/input";
import { getSession } from "@/visual/lib/sessions";
import { ChevronDown, ChevronUp, Download, ExternalLink, FileText, Plus, X } from "lucide-react";
import { useState } from "react";
import { formatBytes, type FileItem } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { FirstPage, PdfPages } from "@/visual/components/PdfPages";
import { recordRun } from "@/visual/lib/history";
import { addRecent } from "@/visual/lib/library";
import { chooseFiles, downloadFile } from "@/visual/lib/output";
import { plural } from "@/visual/lib/plural";
import type { FileEntry } from "@/visual/lib/sessions";
import { toast } from "@/visual/lib/ui";
import { moveItem, useDragOrder } from "@/visual/lib/useDragOrder";
import { useRun } from "@/visual/lib/useRun";
import { ProgressBar } from "./BatchTool";
import { DropArea } from "./DropArea";
import { InlineOptions, OptionsPanel } from "./OptionsPanel";
import { ArrangePages } from "./pdfPageTools";
import type { ToolBodyProps } from "./ToolPage";
import { useActiveTool } from "./useActiveTool";
import { useFiles } from "./useFiles";

/** Tools that turn several files, in order, into one result. */
export function JoinTool({ tool, onBench = false }: ToolBodyProps) {
  const { session, change, input, add, addSample, clear } = useFiles(tool);
  const { files, options } = session;
  const Options = onBench ? InlineOptions : OptionsPanel;
  const { result, error, running, progress, start, stop, reset } = useRun(tool.slug);
  const missing = Math.max(0, (input.min ?? 1) - files.length);
  const output = result?.output.kind === "file" && !error ? result.output : null;
  // Files that need a password, so that its box can be there before the first run.
  const [locked, setLocked] = useState<ReadonlySet<FileEntry["id"]>>(new Set());
  const markLocked = (id: FileEntry["id"]) => setLocked((known) => (known.has(id) ? known : new Set(known).add(id)));

  // A finished file no longer matches after any change, so it goes away.
  const setFiles = (next: FileEntry[]) => {
    reset();
    change({ files: next });
  };
  const run = async () => {
    if (missing) return;
    const items: FileItem[] = files.map((entry) => ({ ...entry.file, fields: entry.fields }));
    if (!(await start({ [input.id]: items }, options))) return;
    addRecent(tool.slug);
    recordRun(tool, options, { [input.id]: items });
  };
  const download = () => output && downloadFile(output.file);
  const addFiles = (list: Parameters<typeof add>[0]) => {
    reset();
    void add(list);
    return true;
  };
  useActiveTool({ slug: tool.slug, run, download, addFiles: onBench ? undefined : addFiles });
  const drag = useDragOrder((from, to) => setFiles(moveItem(files, from, to)), !running);

  const open = () => {
    if (!output) return;
    // The apps have no second tab to open it in.
    if (platform.kind !== "web") return void download();
    const url = URL.createObjectURL(output.file.blob);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const status = () => {
    if (running) return progress?.label ?? "Working";
    if (output) return output.facts.join(" · ");
    return missing ? `Add ${plural(missing, files.length ? "more file" : "file")}` : `${plural(files.length, "file")} ready`;
  };

  return (
    <div className={tool.options.length ? "frame" : "frame bare"}>
      <div className="work">
        {!files.length ? (
          <DropArea input={input} limits={tool.limits} onFiles={addFiles} onSample={addSample} />
        ) : (
          <>
            <div className="join">
              {error && error.file === undefined && <ErrorBox error={error} />}
              <ol aria-label="Files in order">
                {files.map((entry, i) => {
                  const failed = error?.file === i ? error : null;
                  return (
                    <li key={entry.id} className="join-row" {...drag(i)}>
                      <span className="caption num">{i + 1}</span>
                      {entry.file.type === "application/pdf" ? (
                        <FirstPage file={entry.file} password={entry.fields.password} onLocked={() => markLocked(entry.id)} />
                      ) : (
                        <FileText aria-hidden />
                      )}
                      <span className="join-name">
                        <span className="clip block">{entry.file.name}</span>
                        <span className="caption num">{formatBytes(entry.file.blob.size)}</span>
                      </span>
                      {input.fields
                        ?.filter(
                          (field) =>
                            !field.onError ||
                            entry.fields[field.id] ||
                            failed?.code === field.onError ||
                            (field.id === "password" && locked.has(entry.id)),
                        )
                        .map((field) => (
                          <label key={field.id} className="join-field">
                            <span className="caption">{field.label}</span>
                            <Input
                              type={field.secret ? "password" : "text"}
                              autoComplete="off"
                              placeholder={field.placeholder}
                              aria-label={`${field.label} for ${entry.file.name}`}
                              value={entry.fields[field.id] ?? ""}
                              disabled={running}
                              onChange={(event) => {
                                const fields = { ...entry.fields, [field.id]: event.target.value };
                                change({ files: files.map((other) => (other.id === entry.id ? { ...entry, fields } : other)) });
                                if (output) reset();
                              }}
                            />
                          </label>
                        ))}
                      <span className="row join-actions">
                        <IconButton
                          icon={ChevronUp}
                          label={`Move ${entry.file.name} up`}
                          disabled={!i || running}
                          onClick={() => setFiles(moveItem(files, i, i - 1))}
                        />
                        <IconButton
                          icon={ChevronDown}
                          label={`Move ${entry.file.name} down`}
                          disabled={i === files.length - 1 || running}
                          onClick={() => setFiles(moveItem(files, i, i + 1))}
                        />
                        <IconButton
                          icon={X}
                          label={`Remove ${entry.file.name}`}
                          disabled={running}
                          onClick={() => {
                            setFiles(files.filter((other) => other.id !== entry.id));
                            toast(`${entry.file.name} removed`, () => {
                              const now = getSession(tool.slug).files;
                              if (!now.some((other) => other.id === entry.id)) setFiles(now.toSpliced(i, 0, entry));
                            });
                          }}
                        />
                      </span>
                      {failed && <ErrorBox error={failed} />}
                    </li>
                  );
                })}
              </ol>
              {output?.file.type === "application/pdf" ? (
                <section aria-label="Result">
                  <p className="caption pages-note">{output.file.name}</p>
                  <PdfPages file={output.file} label={`Pages of ${output.file.name}`} />
                </section>
              ) : (
                tool.slug === "pdf-organizer" &&
                files[0] && (
                  <ArrangePages
                    file={files[0].file}
                    password={files[0].fields.password}
                    options={options}
                    onOptions={(next) => change({ options: next })}
                  />
                )
              )}
              <div className="row">
                <Button icon={Plus} disabled={running} onClick={() => chooseFiles({ multiple: true, accept: input.accept.join() }, addFiles)}>
                  Add files
                </Button>
                <Button
                  variant="ghost"
                  disabled={running}
                  onClick={() => {
                    reset();
                    clear();
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>
            <div className="action-bar">
              <span className="status num" role="status">
                {status()}
                {running && progress && <ProgressBar fraction={progress.fraction} />}
              </span>
              {running ? (
                <Button onClick={stop}>Cancel</Button>
              ) : output ? (
                <>
                  <Button icon={ExternalLink} onClick={open}>
                    Open
                  </Button>
                  <Button variant="default" icon={Download} onClick={download}>
                    Download
                  </Button>
                </>
              ) : (
                <Button variant="default" disabled={missing > 0} onClick={run}>
                  {tool.name}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
      <Options
        tool={tool}
        options={options}
        onChange={(next) => {
          reset();
          change({ options: next });
        }}
      />
    </div>
  );
}
