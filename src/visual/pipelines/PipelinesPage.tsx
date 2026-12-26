"use client";
import { ChevronDown, ChevronUp, Copy, Download, FileDown, FileUp, Play, Plus, TriangleAlert, Undo2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { applies, cleanOptions, defaultOptions, getTool, run, sampleInputs, textInputs, type OptionValues } from "@/bridge";
import { PageHead } from "@/visual/catalogue/PageHead";
import { BigText } from "@/visual/components/BigText";
import { Button, IconButton } from "@/visual/components/controls";
import { bigPaste, tooLongToEdit, tooLongToWrap } from "@/visual/lib/bigText";
import { ErrorBox } from "@/visual/components/ErrorBox";
import { Glyph } from "@/visual/components/Glyph";
import { OptionControl } from "@/visual/components/OptionControl";
import { TextView } from "@/visual/components/OutputView";
import { newId } from "@/visual/lib/history";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { checkFit } from "@/visual/lib/fit";
import { keepToolsOffline } from "@/visual/lib/offline";
import { chooseFiles, copyText, downloadFile, downloadText, textExtension } from "@/visual/lib/output";
import {
  cleanPipelines,
  deletePipeline,
  eligibleTools,
  pipelines,
  runPipeline,
  savePipeline,
  storedStep,
  type Step,
  type StepResult,
} from "@/visual/lib/pipelines";
import { plural } from "@/visual/lib/plural";
import { readRecipe, TEMPLATES, writeRecipe, type Template } from "@/visual/lib/recipes";
import { palette, toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";

interface DraftStep extends Step {
  /** Keeps React's list in order while steps move. */
  key: string;
}
interface Draft {
  id: string | null;
  name: string;
  steps: DraftStep[];
}
const EMPTY: Draft = { id: null, name: "", steps: [] };
const PREVIEW = 2000;

/** A step from a template or a file may leave options out. */
const withDefaults = ({ slug, options }: Step): Step => {
  const tool = getTool(slug);
  return { slug, options: tool ? { ...defaultOptions(tool), ...options } : options };
};

const toDraftSteps = (steps: Step[]): DraftStep[] => steps.map((step) => ({ ...step, key: newId() }));

interface CardProps {
  step: DraftStep;
  index: number;
  count: number;
  result?: StepResult;
  /** Why this step may not get what it reads. */
  warning?: string;
  onOptions: (options: OptionValues) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}
function StepCard({ step, index, count, result, warning, onOptions, onMove, onRemove }: CardProps) {
  const tool = getTool(step.slug);
  const name = tool?.name ?? step.slug;
  const options = tool ? cleanOptions(tool, step.options) : {};
  const visible = tool?.options.filter((option) => applies(option.when, options)) ?? [];
  const label = `step ${index + 1}, ${name}`;
  return (
    <li className="step">
      <div className="step-head">
        <span className="caption num">{index + 1}</span>
        <Glyph tool={step.slug} />
        <b className="grow clip">{name}</b>
        <IconButton icon={ChevronUp} label={`Move ${label} up`} disabled={!index} onClick={() => onMove(index - 1)} />
        <IconButton icon={ChevronDown} label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)} />
        <IconButton icon={X} label={`Remove ${label}`} onClick={onRemove} />
      </div>
      {warning && !result && (
        <p className="step-warning">
          <TriangleAlert aria-hidden />
          {warning}
        </p>
      )}
      {visible.length > 0 && (
        <details>
          <summary aria-label={`Options for ${label}`}>Options</summary>
          <div className="step-options">
            {visible.map((option) => (
              <OptionControl
                key={option.id}
                option={option}
                value={options[option.id]}
                onChange={(value) => onOptions({ ...options, [option.id]: value })}
              />
            ))}
          </div>
        </details>
      )}
      {result?.status === "failed" && result.error && <ErrorBox error={result.error} />}
      {result?.status === "skipped" && <p className="caption">Not run, because an earlier step failed.</p>}
      {result?.output && index < count - 1 && (
        <details>
          <summary aria-label={`Output of ${label}`}>Output, {plural(result.output.value.length, "character")}</summary>
          <pre className="step-preview" tabIndex={0}>
            {result.output.value.slice(0, PREVIEW)}
          </pre>
        </details>
      )}
    </li>
  );
}

export function PipelinesPage() {
  useEarlyInput();
  const id = useId();
  const saved = useStore(pipelines.store, null);
  useEffect(() => pipelines.start(), []);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [input, setInput] = useState("");
  const [results, setResults] = useState<StepResult[]>([]);
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const stop = () => {
    controller.current?.abort();
    setRunning(false);
  };
  /** A result no longer matches after any change. */
  const reset = () => {
    stop();
    setResults([]);
  };
  const [past, setPast] = useState<DraftStep[][]>([]);
  /** Typing in one step's options is one thing to undo, not one for each letter. */
  const lastEdit = useRef("");
  const changeSteps = (change: (steps: DraftStep[]) => DraftStep[], edit = "") => {
    reset();
    if (!edit || edit !== lastEdit.current) setPast((all) => [...all.slice(-49), draft.steps]);
    lastEdit.current = edit;
    setDraft((current) => ({ ...current, steps: change(current.steps) }));
  };
  const undo = () => {
    const before = past.at(-1);
    if (!before) return;
    reset();
    lastEdit.current = "";
    setPast(past.slice(0, -1));
    setDraft((current) => ({ ...current, steps: before }));
  };

  const stored = saved?.find((pipeline) => pipeline.id === draft.id);
  const open = (next: Draft) => {
    const before = draft;
    const unsaved = before.steps.length > 0 && !stored;
    reset();
    setPast([]);
    setDraft(next);
    if (unsaved) toast("The pipeline you were building was not saved", () => setDraft(before));
  };

  const start = async () => {
    reset();
    const mine = (controller.current = new AbortController());
    setRunning(true);
    await runPipeline(
      draft.steps,
      input,
      async (slug, inputs, options) => (await run(slug, inputs, options, { signal: mine.signal })).output,
      (next) => !mine.signal.aborted && setResults(next),
    );
    if (!mine.signal.aborted) setRunning(false);
  };

  const save = () => {
    const name = draft.name.trim() || draft.steps.map((step) => getTool(step.slug)?.name ?? step.slug).join(", then ");
    const next = { id: draft.id ?? newId(), name: name.slice(0, 60), steps: draft.steps };
    savePipeline(next);
    setDraft((current) => ({ ...current, id: next.id, name: next.name }));
    toast(`Saved “${next.name}”`);
    void keepToolsOffline(next.steps);
  };

  const applyTemplate = (template: Template) => {
    open({ id: null, name: template.name, steps: toDraftSteps(template.steps.map(withDefaults)) });
    // Text that is already there is the person's own.
    if (!input.trim()) setInput(template.sample);
  };

  const exportFile = () => {
    const name = draft.name.trim() || "pipeline";
    const text = writeRecipe(name, draft.steps.map(storedStep));
    downloadFile({ name: `${name.replace(/[^\p{L}\p{N} _-]+/gu, "")}.pipeline.json`, blob: new Blob([text], { type: "application/json" }) });
    toast("The file holds the steps and their settings, not your input");
  };

  const importFile = () =>
    chooseFiles({ accept: ".json,application/json" }, async ([file]) => {
      const recipe = file.blob.size > 200_000 ? "That file is too large to be a pipeline." : readRecipe(await file.blob.text());
      if (typeof recipe === "string") return toast(recipe);
      // The same cleaning as for saved pipelines, so a file cannot put anything odd in.
      const [clean] = cleanPipelines([{ id: newId(), name: recipe.name, steps: recipe.steps }]);
      open({ id: null, name: clean.name, steps: toDraftSteps(clean.steps.map(withDefaults)) });
    });

  const addStep = () =>
    palette.set({
      title: "Add a step",
      from: eligibleTools(),
      pick: (tool) => changeSteps((steps) => [...steps, { key: newId(), slug: tool.slug, options: defaultOptions(tool) }]),
    });

  const sample = () => {
    const first = draft.steps[0] && getTool(draft.steps[0].slug);
    // With no steps yet, the sample is a small pipeline that can be run at once.
    if (!first) {
      const lines = getTool("line-tools")!;
      const titles = getTool("case-converter")!;
      changeSteps(() =>
        toDraftSteps([
          { slug: lines.slug, options: { ...defaultOptions(lines), action: "unique" } },
          { slug: titles.slug, options: defaultOptions(titles) },
        ]),
      );
      setInput(sampleInputs(lines, defaultOptions(lines)).text);
      return;
    }
    const options = cleanOptions(first, draft.steps[0].options);
    const required = textInputs(first, options).find((field) => !field.optional);
    reset();
    if (required) setInput(sampleInputs(first, options)[required.id]);
  };

  const output = results.length === draft.steps.length ? results.at(-1)?.output : undefined;
  const failed = results.findIndex((result) => result.status === "failed");
  const warnings = checkFit(draft.steps, input);
  const unfit = warnings.flatMap((warning, i) => (warning ? [i + 1] : []));
  const status = () => {
    if (running) return `Running step ${Math.min(results.length + 1, draft.steps.length)} of ${draft.steps.length}`;
    if (failed >= 0) return `Step ${failed + 1} failed`;
    if (output) return "Done";
    if (!draft.steps.length) return "Add a step to begin";
    // Said here as well as on the step, because this line is read out as it changes.
    const check = unfit.length ? `. Check ${unfit.length > 1 ? "steps" : "step"} ${unfit.join(" and ")} before running` : "";
    return plural(draft.steps.length, "step") + check;
  };

  return (
    <div className="page">
      <PageHead title="Pipelines" line="Chain text tools, so each one works on what the last one made." />
      <div className="pipelines">
        <section aria-labelledby={`${id}-saved`} className="pipeline-saved">
          <h2 id={`${id}-saved`}>Saved</h2>
          {saved && !saved.length && <p className="caption">Nothing saved yet. Saved pipelines stay on this device.</p>}
          <ul>
            {saved?.map((pipeline) => (
              <li key={pipeline.id} className="row">
                <button
                  type="button"
                  className="saved-name grow clip"
                  aria-current={pipeline.id === draft.id || undefined}
                  onClick={() => open({ id: pipeline.id, name: pipeline.name, steps: toDraftSteps(pipeline.steps) })}
                >
                  {pipeline.name}
                </button>
                <IconButton
                  icon={X}
                  label={`Delete ${pipeline.name}`}
                  onClick={() => {
                    deletePipeline(pipeline.id);
                    if (pipeline.id === draft.id) setDraft((current) => ({ ...current, id: null }));
                    toast(`Deleted “${pipeline.name}”`, () => savePipeline(pipeline));
                  }}
                />
              </li>
            ))}
          </ul>
          <div className="row wrap">
            <Button icon={Plus} onClick={() => open(EMPTY)}>
              New pipeline
            </Button>
            <Button variant="ghost" icon={FileUp} onClick={importFile}>
              Import
            </Button>
          </div>
        </section>

        <div className="pipeline-editor">
          <form
            className="row wrap"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <input
              className="input grow pipeline-name"
              aria-label="Pipeline name"
              placeholder="Name this pipeline"
              maxLength={60}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <Button type="submit" disabled={!draft.steps.length}>
              Save
            </Button>
            <Button variant="ghost" icon={FileDown} disabled={!draft.steps.length} onClick={exportFile}>
              Export
            </Button>
          </form>

          <div className="field">
            <div className="field-label">
              <label htmlFor={`${id}-input`}>Input</label>
              <Button variant="ghost" onClick={sample}>
                Try a sample
              </Button>
            </div>
            {tooLongToEdit(input) ? (
              <>
                <BigText id={`${id}-input`} label="Input" value={input} />
                <Button
                  onClick={() => {
                    reset();
                    setInput("");
                  }}
                >
                  Clear
                </Button>
              </>
            ) : (
              <textarea
                className="input pipeline-text"
                id={`${id}-input`}
                placeholder="Paste or type the text for the first step"
                spellCheck={false}
                value={input}
                wrap={tooLongToWrap(input) ? "off" : undefined}
                onChange={(event) => {
                  reset();
                  setInput(event.target.value);
                }}
                onPaste={(event) => {
                  const next = bigPaste(event.currentTarget, event.clipboardData.getData("text"));
                  if (next === null) return;
                  event.preventDefault();
                  reset();
                  setInput(next);
                }}
              />
            )}
          </div>

          {!draft.steps.length && (
            <section aria-labelledby={`${id}-templates`} className="pipeline-templates">
              <h2 id={`${id}-templates`}>Start from a template</h2>
              <ul>
                {TEMPLATES.map((template) => (
                  <li key={template.name}>
                    <button type="button" onClick={() => applyTemplate(template)}>
                      <b>{template.name}</b>
                      <span className="caption">{template.line}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <ol className="steps" aria-label="Steps">
            {draft.steps.map((step, i) => (
              <StepCard
                key={step.key}
                step={step}
                index={i}
                count={draft.steps.length}
                result={results[i]}
                warning={warnings[i]}
                onOptions={(options) =>
                  changeSteps((steps) => steps.map((other) => (other.key === step.key ? { ...other, options } : other)), step.key)
                }
                onMove={(to) => changeSteps((steps) => steps.toSpliced(i, 1).toSpliced(to, 0, step))}
                onRemove={() => {
                  const before = draft.steps;
                  changeSteps((steps) => steps.filter((other) => other.key !== step.key));
                  toast("Step removed", () => changeSteps(() => before));
                }}
              />
            ))}
          </ol>

          <div className="row wrap">
            <Button icon={Plus} onClick={addStep}>
              Add step
            </Button>
            <Button variant="ghost" icon={Undo2} disabled={!past.length} onClick={undo}>
              Undo
            </Button>
            <span className="grow caption num" role="status">
              {status()}
            </span>
            {running ? (
              <Button onClick={stop}>Cancel</Button>
            ) : (
              <Button variant="primary" icon={Play} disabled={!draft.steps.length} onClick={start}>
                Run
              </Button>
            )}
          </div>

          {output && (
            <section aria-label="Pipeline output" className="pipeline-output">
              <div className="row">
                <h2 className="grow">Output</h2>
                <Button icon={Copy} onClick={() => copyText(output.value, "Output copied")}>
                  Copy
                </Button>
                <IconButton
                  variant="plain"
                  icon={Download}
                  label="Download"
                  onClick={() => downloadText(output.value, `pipeline.${textExtension(output)}`)}
                />
              </div>
              <div className="output" tabIndex={0} role="region" aria-label="Output text">
                <TextView value={output.value} json={output.format === "json"} wrap={output.wrap} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
