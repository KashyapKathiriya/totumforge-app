"use client";
import { File as FileIcon, Upload, X } from "lucide-react";
import { useId, useMemo, useRef, type Ref } from "react";
import { formatBytes, type EngineFile, type TextInput } from "@/bridge";
import { BigText } from "@/visual/components/BigText";
import { Button, IconButton } from "@/visual/components/controls";
import { bigPaste, lineCount, tooLongToEdit, tooLongToWrap } from "@/visual/lib/bigText";
import { cn } from "@/visual/lib/cn";
import { chooseFiles } from "@/visual/lib/output";
import { plural } from "@/visual/lib/plural";
import { toast } from "@/visual/lib/ui";

const MAX_NUMBERED = 5000;
export const TEXT_FILES = "text/*,.json,.csv,.tsv,.md,.log,.xml,.yml,.yaml";

interface Props {
  input: TextInput;
  value: string | EngineFile;
  onChange: (value: string | EngineFile) => void;
  /** Line to mark in the margin. */
  errorLine?: number;
  /** Left out on all but one of several boxes, because one press fills them all. */
  onSample?: () => void;
  onFiles: (files: EngineFile[]) => void;
  areaRef: Ref<HTMLTextAreaElement>;
  /** The box is empty and the result beside it is from the sample. */
  example?: boolean;
  /** Shown in place of the usual hint. */
  placeholder?: string;
}

export function TextPane({ input, value, onChange, errorLine, onSample, onFiles, areaRef, example, placeholder }: Props) {
  const id = useId();
  const gutter = useRef<HTMLDivElement>(null);
  const text = typeof value === "string" ? value : "";
  const lines = useMemo(() => lineCount(text), [text]);
  const big = useMemo(() => tooLongToEdit(text), [text]);
  const clear = () => {
    onChange("");
    toast("Input cleared", () => onChange(value));
  };

  const paste = async () => {
    const pasted = await navigator.clipboard.readText().catch(() => "");
    if (pasted) return onChange(pasted);
    document.getElementById(id)?.focus();
    toast("Press Ctrl+V or Command+V to paste");
  };

  return (
    <div className="pane">
      <div className="pane-head">
        <label className="grow" htmlFor={id}>
          {input.label} <span className="caption num">{text && plural(lines, "line")}</span>
        </label>
        {example && <span className="badge">Example</span>}
        {example && (
          <Button variant="primary" onClick={paste}>
            Paste your own
          </Button>
        )}
        {onSample && !example && (
          <Button variant="ghost" onClick={onSample}>
            Try a sample
          </Button>
        )}
        <IconButton
          icon={Upload}
          // Where there are several boxes, each button says which one it fills.
          label={`${input.acceptsFile ? "Open a file" : "Open a text file"}${onSample ? "" : ` for ${input.label.toLowerCase()}`}`}
          onClick={() => chooseFiles({ accept: input.acceptsFile ? "" : TEXT_FILES }, onFiles)}
        />
        <IconButton icon={X} label={onSample ? "Clear" : `Clear ${input.label.toLowerCase()}`} disabled={!value} onClick={clear} />
      </div>
      {typeof value === "string" && big ? (
        <BigText id={id} label={input.label} value={value} />
      ) : typeof value === "string" ? (
        <div className={cn("editor", input.format === "code" && "code", input.format === "wrap" && "wrapped")}>
          {input.format === "code" && (
            <div className="gutter" aria-hidden ref={gutter}>
              {Array.from({ length: Math.min(lines, MAX_NUMBERED) }, (_, i) => (
                <div key={i} className={i + 1 === errorLine ? "error-line" : undefined}>
                  {i + 1}
                </div>
              ))}
            </div>
          )}
          <textarea
            id={id}
            ref={areaRef}
            value={value}
            placeholder={placeholder ?? input.placeholder}
            spellCheck={false}
            autoCapitalize="off"
            aria-invalid={errorLine ? true : undefined}
            wrap={tooLongToWrap(value) ? "off" : undefined}
            onChange={(event) => onChange(event.target.value)}
            onPaste={(event) => {
              // Left to the box, a very long paste would freeze the page.
              const next = bigPaste(event.currentTarget, event.clipboardData.getData("text"));
              if (next === null) return;
              event.preventDefault();
              onChange(next);
            }}
            onScroll={(event) => {
              if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop;
            }}
          />
        </div>
      ) : (
        <div className="empty-state">
          <FileIcon aria-hidden />
          <h2 id={id}>{value.name}</h2>
          <p className="num">{formatBytes(value.blob.size)}</p>
        </div>
      )}
    </div>
  );
}
