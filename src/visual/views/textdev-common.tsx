"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { FolderOpen } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { run, ToolError, type EngineFile, type InputValues, type Output, type ToolErrorInfo } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { chooseFiles } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import "./textdev.css";
import { Select as Dropdown } from "@/visual/components/Select";

export interface Engine {
  output: Output | null;
  error: ToolErrorInfo | null;
}

/** Runs a tool's engine code a moment after the inputs change. Pass null to do nothing. */
export function useEngine(slug: string, inputs: InputValues | null): Engine {
  const [state, setState] = useState<Engine & { key: string | null }>({ output: null, error: null, key: null });
  // Files cannot be written as text, so their name and size stand for them.
  const key = inputs && JSON.stringify(inputs, (_, v) => (v instanceof Blob ? `blob ${v.size} ${v.type}` : v));
  const [latest, setLatest] = useState(inputs);
  const [latestKey, setLatestKey] = useState(key);
  if (key !== latestKey) {
    setLatestKey(key);
    setLatest(inputs);
  }
  useEffect(() => {
    if (!latest) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      run(slug, latest, {}, { signal: stop.signal }).then(
        ({ output }) => !stop.signal.aborted && setState({ output, error: null, key: latestKey }),
        (error: unknown) => {
          if (stop.signal.aborted) return;
          const info = error instanceof ToolError ? error.info : { code: "internal" as const, message: "Something went wrong." };
          setState({ output: null, error: info, key: latestKey });
        },
      );
    }, 200);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [slug, latest, latestKey]);
  return key === null ? { output: null, error: null } : state;
}

export const engineText = (output: Output | null) => (output?.kind === "text" ? output.value : "");

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}
export function Field({ label, value, onChange, placeholder }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <Input id={id} value={value} placeholder={placeholder} spellCheck={false} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function Area({ label, value, onChange, placeholder, rows = 6 }: FieldProps & { rows?: number }) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <Textarea
        className="view-area td-code"
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function Select({ label, value, onChange, choices }: FieldProps & { choices: (readonly [string, string])[] }) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <Dropdown className="input" id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {choices.map(([choice, name]) => (
          <option key={choice} value={choice}>
            {name}
          </option>
        ))}
      </Dropdown>
    </div>
  );
}

export function OpenButton({ accept, onFile, label = "Open file" }: { accept: string; onFile: (file: EngineFile) => void; label?: string }) {
  return (
    <Button icon={FolderOpen} onClick={() => chooseFiles({ accept }, ([file]) => file && onFile(file))}>
      {label}
    </Button>
  );
}

/** Reads a chosen file as text, with a size limit. */
export function readText(file: EngineFile, maxBytes: number, then: (text: string) => void) {
  if (file.blob.size > maxBytes) return toast(`${file.name} is too large.`);
  void file.blob.text().then((text) => (text.includes("\0") ? toast(`${file.name} is not a text file.`) : then(text)));
}
