"use client";
import { FirstPage } from "@/visual/components/PdfPages";
import { ArrowRight, CircleCheck, Copy, Download, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatBytes, sampleInputs, textInputs, tools, type EngineFile } from "@/bridge";
import { Button, EmptyState, IconButton } from "@/visual/components/controls";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { useFileUrl } from "@/visual/components/FilePicture";
import { JsonTable, JsonTree, readForms } from "@/visual/components/JsonViews";
import { OutputView } from "@/visual/components/OutputView";
import { cn } from "@/visual/lib/cn";
import { recordRun } from "@/visual/lib/history";
import { addRecent } from "@/visual/lib/library";
import { copyText, downloadFile, downloadText, outputText, textExtension } from "@/visual/lib/output";
import { prepare, useSession } from "@/visual/lib/sessions";
import { palette, toast } from "@/visual/lib/ui";
import { useRun } from "@/visual/lib/useRun";
import { InputFields } from "./InputFields";
import { InlineOptions, OptionsPanel } from "./OptionsPanel";
import { SplitPanes } from "./Splitter";
import { TextPane } from "./TextPane";
import type { ToolBodyProps } from "./ToolPage";
import { useActiveTool } from "./useActiveTool";

const CALCULATORS = new Set([
  "loan-calculator",
  "margin-calculator",
  "resistor-calculator",
  "screen-density",
  "tax-calculator",
  "bill-splitter",
  "salary-converter",
  "sip-calculator",
]);

const LIVE_DELAY = 150;
const MAX_TEXT_FILE = 20 * 1024 * 1024;
type View = "Text" | "Tree" | "Table";

function Picture({ file }: { file: EngineFile }) {
  const url = useFileUrl(file.blob);
  return (
    <div className="picture">
      {/* eslint-disable-next-line @next/next/no-img-element -- A file in memory, which the image service cannot reach. */}
      {url && <img src={url} alt={file.name} />}
    </div>
  );
}

/** Tools that take text, or nothing, and answer while you type. */
export function TextTool({ tool, onBench = false }: ToolBodyProps) {
  const router = useRouter();
  const [session, change] = useSession(tool.slug);
  const { result, error, running, progress, start, stop, reset } = useRun(tool.slug);
  // A run that takes a while can be stopped. Most finish before the button would show.
  const [slow, setSlow] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [view, setView] = useState<View>("Text");
  const area = useRef<HTMLTextAreaElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  const generator = tool.layout === "generator";
  // The same numbers give the same answer, so these have nothing to generate again.
  const calculator = CALCULATORS.has(tool.slug);
  const { inputs: values, options } = session;
  const inputs = useMemo(() => textInputs(tool, options), [tool, options]);
  const fields = inputs.filter((input) => input.field);
  const boxes = inputs.filter((input) => !input.field);
  /** Where text goes that is pasted or sent here. */
  const main = boxes[0] ?? inputs[0];
  const blank = (id: string) => typeof values[id] === "string" && !values[id].trim();
  // With nothing required, the tool is empty only while every input is.
  const required = inputs.filter((input) => !input.optional);
  const empty = !generator && (required.length ? required : inputs).every((input) => blank(input.id));

  // On the home page an empty tool shows what it does with its sample.
  const example = onBench && empty;
  const shown = useMemo(() => (example ? sampleInputs(tool, options) : values), [example, tool, options, values]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setSlow(true), 400);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [running]);

  const run = useCallback(async () => {
    setStopped(false);
    if ((await start(shown, options)) && !example) {
      addRecent(tool.slug);
      recordRun(tool, options, shown);
    }
  }, [start, shown, options, example, tool]);

  useEffect(() => {
    if (empty && !example) return reset();
    const timer = setTimeout(run, LIVE_DELAY);
    return () => clearTimeout(timer);
  }, [empty, example, run, reset]);

  // Typing can start at once. On touch screens this would open the keyboard, so it waits for a tap.
  useEffect(() => {
    if (!onBench && window.matchMedia("(pointer: fine)").matches)
      frame.current?.querySelector<HTMLElement>(".inputs :is(textarea, .grow.input)")?.focus({ preventScroll: true });
  }, [onBench]);

  const output = empty && !example ? null : (result?.output ?? null);
  const stale = Boolean(error && output);
  const text = output && !stale && !example ? outputText(output) : null;
  const file = output?.kind === "file" && !stale ? output.file : null;
  const isJson = output?.kind === "text" && output.format === "json";
  const forms = useMemo(() => (isJson && output.kind === "text" ? readForms(output.value) : null), [isJson, output]);
  const shownView: View = forms && (view === "Table" ? forms.table : view !== "Tree" || forms.tree) ? view : "Text";

  const setText = (value: string | EngineFile, id = main?.id) => id && change(({ inputs }) => ({ inputs: { ...inputs, [id]: value } }));
  const copy = () => text !== null && copyText(text, "Output copied");
  const download = () => {
    if (file) downloadFile(file);
    else if (text !== null) downloadText(text, `${tool.slug}.${textExtension(output!)}`);
  };
  const addFiles = (files: EngineFile[], input = main) => {
    const [first] = files;
    if (!input || !first) return false;
    const picture = inputs.find((input) => input.field === "image");
    if (picture && first.blob.type.startsWith("image/")) {
      setText(first, picture.id);
      return true;
    }
    if (first.blob.size > MAX_TEXT_FILE && !input.acceptsFile) {
      toast(`${first.name} is ${formatBytes(first.blob.size)}. This tool reads text files up to ${formatBytes(MAX_TEXT_FILE)}.`);
      return true;
    }
    if (input.keepFile) {
      setText(first, input.id);
      return true;
    }
    void first.blob.text().then((content) => {
      const isText = !content.includes("\0") && !content.includes("\uFFFD");
      if (isText && first.blob.size <= MAX_TEXT_FILE) setText(content, input.id);
      else if (input.acceptsFile) setText(first, input.id);
      else toast(`${first.name} is not a text file.`);
    });
    return true;
  };
  useActiveTool({
    slug: tool.slug,
    run,
    copy,
    download,
    addFiles: inputs.length && !onBench ? addFiles : undefined,
    setText: inputs.length && !onBench ? setText : undefined,
  });

  const goTo = (line: number, column: number) => {
    const field = area.current;
    if (!field) return;
    const before = field.value.split("\n").slice(0, line - 1);
    const at = before.join("\n").length + (line > 1 ? 1 : 0) + column - 1;
    field.focus();
    field.setSelectionRange(at, Math.min(field.value.length, at + 1));
  };
  const sendTo = () =>
    palette.set({
      title: "Send output to",
      from: tools.filter((t) => t.slug !== tool.slug && t.inputs[0]?.kind === "text"),
      pick: (target) => {
        prepare(target.slug, { text: text ?? "" });
        router.push(`/tools/${target.slug}`);
      },
    });

  const fillSample = () => change(({ inputs }) => ({ inputs: { ...inputs, ...sampleInputs(tool, options) } }));

  const status = () => {
    if (stopped && !running) return "Stopped. Change the input or run again.";
    if (running && progress && progress.fraction < 1) return `${progress.label ?? "Working"}, ${Math.round(progress.fraction * 100)}%`;
    if (stale) return "Showing the last good result";
    if (example) return "An example. Paste or type to replace it.";
    if (!output || !result) return "";
    return output.facts.join(" · ");
  };
  // Shown, but not read out: it changes with every letter typed.
  const took = () => {
    if (!output || !result || stale || example || running || stopped) return null;
    const time = result.milliseconds < 1 ? "under 1 ms" : `${Math.round(result.milliseconds)} ms`;
    return <span aria-hidden>{output.facts.length ? ` · ${time}` : time}</span>;
  };

  const inlineOptions = <InlineOptions tool={tool} options={options} onChange={(options) => change({ options })} />;
  return (
    <div className={onBench || !tool.options.length ? "frame bare" : "frame"} ref={frame}>
      <div className="work">
        <SplitPanes
          slug={tool.slug}
          input={
            generator ? (
              onBench && <div className="pane">{inlineOptions}</div>
            ) : (
              <>
                {fields.length > 0 && (
                  <InputFields
                    inputs={fields}
                    values={values}
                    onChange={(next) => change(({ inputs }) => ({ inputs: { ...inputs, ...next } }))}
                    onSample={boxes.length ? undefined : fillSample}
                    example={onBench}
                    swatch={output?.kind === "record" ? output.swatch : undefined}
                  />
                )}
                {boxes.map((input, i) => (
                  <TextPane
                    key={input.id}
                    input={input}
                    value={values[input.id] as string | EngineFile}
                    onChange={(value) => setText(value, input.id)}
                    errorLine={i === 0 ? error?.at?.line : undefined}
                    onSample={i === 0 ? fillSample : undefined}
                    onFiles={(files) => addFiles(files, input)}
                    areaRef={i === 0 ? area : null}
                    example={example && i === 0 && Boolean(input.sample)}
                    placeholder={onBench ? input.sample : undefined}
                  />
                ))}
              </>
            )
          }
          output={
            <div className="pane">
              <div className="pane-head">
                {onBench && !generator ? inlineOptions : <span className="grow">{generator ? "Result" : "Output"}</span>}
                {forms && !onBench && (
                  <div className="views" role="group" aria-label="View output as">
                    {(["Text", ...(forms.tree ? ["Tree"] : []), ...(forms.table ? ["Table"] : [])] as View[]).map((name) => (
                      <button key={name} type="button" aria-pressed={name === shownView} onClick={() => setView(name)}>
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {error && (!empty || example) && <ErrorBox error={error} onGoTo={typeof values[main?.id] === "string" ? goTo : undefined} />}
              <div
                className={cn("output", stale && "stale")}
                data-lead={calculator || undefined}
                tabIndex={0}
                role="region"
                aria-label={onBench ? `${tool.name} output` : "Output"}
                aria-busy={running}
              >
                {empty && !example && (
                  <EmptyState title="Nothing to work on yet">
                    <p>Paste or type on the input side, or drop a file anywhere.</p>
                  </EmptyState>
                )}
                {output?.kind === "file" && output.file.type?.startsWith("image/") && <Picture file={output.file} />}
                {output?.kind === "file" && output.file.type === "application/pdf" && (
                  <div className="pdf-result">
                    <FirstPage file={output.file} />
                    <p className="caption">{output.file.name}</p>
                  </div>
                )}
                {output?.kind === "file" && !output.file.type?.startsWith("image/") && output.file.type !== "application/pdf" && (
                  <EmptyState title={output.file.name}>
                    <p>This is a file, not text. Download it to open it.</p>
                  </EmptyState>
                )}
                {forms && shownView === "Tree" && <JsonTree value={forms.value} />}
                {forms?.table && shownView === "Table" && <JsonTable key={forms.table.name} {...forms.table} />}
                {output && output.kind !== "file" && shownView === "Text" && <OutputView output={output} />}
              </div>
            </div>
          }
        />
        <div className="action-bar">
          <span className="status num" role="status">
            {output && !stale && !example && !running && <CircleCheck aria-hidden />}
            {status()}
            {took()}
          </span>
          {slow && (
            <Button
              onClick={() => {
                stop();
                setStopped(true);
              }}
            >
              Cancel
            </Button>
          )}
          {stopped && !running && !generator && (
            <Button icon={RotateCw} onClick={run}>
              Run again
            </Button>
          )}
          {generator && !calculator && (
            <Button variant="primary" icon={RotateCw} onClick={run}>
              Generate again
            </Button>
          )}
          {file ? (
            <Button variant="primary" icon={Download} onClick={download}>
              Download
            </Button>
          ) : (
            <>
              <Button variant={generator && !calculator ? "plain" : "primary"} icon={Copy} disabled={!text} onClick={copy}>
                Copy
              </Button>
              {!tool.sensitive && (
                <Button icon={ArrowRight} disabled={!text} onClick={sendTo}>
                  Send to
                </Button>
              )}
              <IconButton variant="plain" icon={Download} label="Download" disabled={!text} onClick={download} />
            </>
          )}
        </div>
      </div>
      {!onBench && <OptionsPanel tool={tool} options={options} onChange={(options) => change({ options })} />}
    </div>
  );
}
