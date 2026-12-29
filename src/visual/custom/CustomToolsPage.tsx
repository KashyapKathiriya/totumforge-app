"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Copy, Download, Play, Plus, Square, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { OptionValue } from "@/bridge";
import { PageHead } from "@/visual/catalogue/PageHead";
import { Button, IconButton } from "@/visual/components/controls";
import { OptionControl } from "@/visual/components/OptionControl";
import { runInSandbox, type SandboxReply } from "@/visual/lib/customSandbox";
import {
  customTools,
  deleteCustomTool,
  isFieldId,
  MAX_CODE,
  MAX_CUSTOM_TOOLS,
  MAX_FIELDS,
  OPTION_TYPES,
  optionValue,
  saveCustomTool,
  toOption,
  type CustomInput,
  type CustomOption,
  type CustomTool,
} from "@/visual/lib/customTools";
import { newId } from "@/visual/lib/history";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { copyText, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { Select } from "@/visual/components/Select";

/** An id that is empty until the tool is first saved. */
const NEW: CustomTool = {
  id: "",
  name: "",
  description: "",
  inputs: [{ id: "text", label: "Text" }],
  options: [{ id: "upper", label: "Capital letters", type: "switch", default: "true", choices: "" }],
  code: "// Return text, or data that is then shown as JSON.\nfunction run(inputs, options) {\n  return options.upper ? inputs.text.toUpperCase() : inputs.text;\n}\n",
};

/** What is wrong with the declared fields, or nothing. */
function problem(fields: CustomInput[]): string {
  const bad = fields.find((field) => !isFieldId(field.id));
  if (bad) return `“${bad.id}” cannot be a name in code. Use letters, digits and _, and do not start with a digit.`;
  const twice = fields.find((field, i) => fields.findIndex((other) => other.id === field.id) !== i);
  return twice ? `The name “${twice.id}” is used twice.` : "";
}

function freeId(fields: CustomInput[], stem: string) {
  let i = 1;
  while (fields.some((field) => field.id === `${stem}${i}`)) i++;
  return `${stem}${i}`;
}

interface RowProps<T extends CustomInput> {
  kind: string;
  field: T;
  onChange: (change: Partial<CustomOption>) => void;
  onRemove: () => void;
}
function FieldRow<T extends CustomInput>({ kind, field, onChange, onRemove }: RowProps<T>) {
  const option = "type" in field ? (field as unknown as CustomOption) : null;
  const name = `${kind} ${field.id}`;
  return (
    <li className="step">
      <div className="row wrap field-row">
        <label className="field grow">
          <span className="field-label">Name in code</span>
          <Input
            className="grow pipeline-name mono"
            aria-label={`Name in code of ${name}`}
            placeholder="Name in code"
            maxLength={40}
            spellCheck={false}
            autoCapitalize="off"
            value={field.id}
            onChange={(event) => onChange({ id: event.target.value })}
          />
        </label>
        <label className="field grow">
          <span className="field-label">Label</span>
          <Input
            className="grow pipeline-name"
            aria-label={`Label of ${name}`}
            placeholder="Label"
            maxLength={60}
            value={field.label}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        </label>
        <IconButton icon={X} label={`Remove ${name}`} onClick={onRemove} />
      </div>
      {option && (
        <div className="row wrap field-row">
          <label className="field grow">
            <span className="field-label">Type</span>
            <Select
              className="input"
              aria-label={`Type of ${name}`}
              value={option.type}
              onChange={(event) => onChange({ type: event.target.value as CustomOption["type"] })}
            >
              {Object.entries(OPTION_TYPES).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <label className="field grow">
            <span className="field-label">Default</span>
            <Input
              className="grow pipeline-name"
              aria-label={`Default of ${name}`}
              placeholder={option.type === "switch" ? "true or false" : "Default"}
              maxLength={1000}
              value={option.default}
              onChange={(event) => onChange({ default: event.target.value })}
            />
          </label>
          {option.type === "choice" && (
            <label className="field grow">
              <span className="field-label">Choices</span>
              <Input
                className="grow pipeline-name"
                aria-label={`Choices of ${name}`}
                placeholder="Choices, separated by commas"
                maxLength={1000}
                value={option.choices}
                onChange={(event) => onChange({ choices: event.target.value })}
              />
            </label>
          )}
        </div>
      )}
    </li>
  );
}

export function CustomToolsPage() {
  useEarlyInput();
  const id = useId();
  const saved = useStore(customTools.store, null);
  useEffect(() => customTools.start(), []);
  const [draft, setDraft] = useState<CustomTool>(NEW);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<Record<string, OptionValue>>({});
  // Only the Run button, or its keys, fills these. Opening or importing a tool never does.
  const [result, setResult] = useState<SandboxReply | null>(null);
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
    setResult(null);
  };
  const change = (part: Partial<CustomTool>) => {
    reset();
    setDraft((current) => ({ ...current, ...part }));
  };

  const error = problem(draft.inputs) || problem(draft.options);
  const options = error ? [] : draft.options.map(toOption);
  const stored = saved?.find((tool) => tool.id === draft.id);

  const open = (next: CustomTool) => {
    const before = draft;
    const was = stored ?? NEW;
    const unsaved = JSON.stringify({ ...before, id: "" }) !== JSON.stringify({ ...was, id: "" });
    reset();
    setTexts({});
    setChosen({});
    setDraft(next);
    if (unsaved) toast("Your changes were not saved", () => setDraft(before));
  };

  const start = async () => {
    if (error) return;
    reset();
    const mine = (controller.current = new AbortController());
    setRunning(true);
    const reply = await runInSandbox(
      draft.code,
      Object.fromEntries(draft.inputs.map((input) => [input.id, texts[input.id] ?? ""])),
      Object.fromEntries(options.map((option) => [option.id, optionValue(option, chosen[option.id])])),
      mine.signal,
    );
    setResult(reply);
    setRunning(false);
  };

  const save = () => {
    if (error) return toast(error);
    if (!stored && (saved?.length ?? 0) >= MAX_CUSTOM_TOOLS) return toast(`There is room for ${MAX_CUSTOM_TOOLS} tools. Delete one first.`);
    const next = { ...draft, id: draft.id || newId(), name: draft.name.trim() || "Untitled tool" };
    if (!saveCustomTool(next)) return toast("This browser could not save. Its storage may be full or turned off.");
    setDraft(next);
    toast(`Saved “${next.name}”`);
  };

  const rows = (key: "inputs" | "options", kind: string) => {
    const list: CustomInput[] = draft[key];
    return (
      <>
        <ul className="steps" aria-label={`Declared ${key}`}>
          {list.map((field, i) => (
            <FieldRow
              // Rows are keyed by place, because the name changes while it is typed.
              key={i}
              kind={kind}
              field={field}
              onChange={(part) => change({ [key]: list.map((other, j) => (j === i ? { ...other, ...part } : other)) })}
              onRemove={() => change({ [key]: list.filter((_, j) => j !== i) })}
            />
          ))}
        </ul>
        <div className="row">
          <Button
            icon={Plus}
            disabled={list.length >= MAX_FIELDS}
            onClick={() => {
              const field = { id: freeId(list, kind), label: "" };
              change({ [key]: [...list, key === "inputs" ? field : { ...field, type: "text", default: "", choices: "" }] });
            }}
          >
            Add {kind}
          </Button>
        </div>
      </>
    );
  };

  return (
    <div className="page">
      <PageHead title="Custom tools" line="Write a small JavaScript function, and use it like a tool." />
      <div className="pipelines">
        <section aria-labelledby={`${id}-saved`} className="pipeline-saved">
          <h2 id={`${id}-saved`}>Saved</h2>
          {saved && !saved.length && <p className="caption">Nothing saved yet. Saved tools stay on this device.</p>}
          <ul>
            {saved?.map((tool) => (
              <li key={tool.id} className="row">
                <button type="button" className="saved-name grow clip" aria-current={tool.id === draft.id || undefined} onClick={() => open(tool)}>
                  {tool.name}
                </button>
                <IconButton
                  icon={X}
                  label={`Delete ${tool.name}`}
                  onClick={() => {
                    deleteCustomTool(tool.id);
                    if (tool.id === draft.id) setDraft((current) => ({ ...current, id: "" }));
                    toast(`Deleted “${tool.name}”`, () => saveCustomTool(tool));
                  }}
                />
              </li>
            ))}
          </ul>
          <Button icon={Plus} onClick={() => open(NEW)}>
            New tool
          </Button>
        </section>

        <div
          className="pipeline-editor"
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void start();
            }
          }}
        >
          <form
            className="row wrap"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <Input
              className="grow pipeline-name"
              aria-label="Tool name"
              placeholder="Name this tool"
              maxLength={60}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <Button type="submit">Save</Button>
          </form>
          <Input
            aria-label="Description"
            placeholder="What it does"
            maxLength={200}
            value={draft.description}
            onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
          />

          <h2>Inputs and options</h2>
          {rows("inputs", "input")}
          {rows("options", "option")}
          <p className="caption danger" role="alert">
            {error}
          </p>

          <div className="field">
            <label className="field-label" htmlFor={`${id}-code`}>
              JavaScript
            </label>
            <Textarea
              className="input pipeline-text"
              id={`${id}-code`}
              style={{ height: 260 }}
              maxLength={MAX_CODE}
              spellCheck={false}
              autoCapitalize="off"
              value={draft.code}
              onChange={(event) => change({ code: event.target.value })}
            />
            <p className="caption">
              The code runs only when you press Run, in a sealed frame with no network, no page and nothing that the app has saved.
            </p>
          </div>

          <h2>Use it</h2>
          {!error &&
            draft.inputs.map((input) => (
              <div className="field" key={input.id}>
                <label className="field-label" htmlFor={`${id}-in-${input.id}`}>
                  {input.label || input.id}
                </label>
                <Textarea
                  className="input pipeline-text"
                  id={`${id}-in-${input.id}`}
                  spellCheck={false}
                  value={texts[input.id] ?? ""}
                  onChange={(event) => {
                    reset();
                    setTexts((current) => ({ ...current, [input.id]: event.target.value }));
                  }}
                />
              </div>
            ))}
          {options.map((option) => (
            <OptionControl
              key={option.id}
              option={option}
              value={optionValue(option, chosen[option.id])}
              onChange={(value) => {
                reset();
                setChosen((current) => ({ ...current, [option.id]: value }));
              }}
            />
          ))}

          <div className="row wrap">
            <span className="grow caption" role="status">
              {running ? "Running" : result ? (result.ok ? "Done" : "Failed") : "Not run"}
            </span>
            {running && (
              <Button icon={Square} onClick={stop}>
                Stop
              </Button>
            )}
            <Button variant="default" icon={Play} disabled={running || Boolean(error)} onClick={start} title="Ctrl or Cmd and Enter">
              Run
            </Button>
          </div>

          {result && !result.ok && (
            <p className="caption danger" role="alert">
              {result.text}
            </p>
          )}
          {result?.ok && (
            <section aria-label="Result" className="pipeline-output">
              <div className="row">
                <h2 className="grow">Output</h2>
                <Button icon={Copy} onClick={() => copyText(result.text, "Output copied")}>
                  Copy
                </Button>
                <IconButton variant="outline" icon={Download} label="Download" onClick={() => downloadText(result.text, "output.txt")} />
              </div>
              <div className="output" tabIndex={0} role="region" aria-label="Output text">
                <pre className="step-preview">{result.text}</pre>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
