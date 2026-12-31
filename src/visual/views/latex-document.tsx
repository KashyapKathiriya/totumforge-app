"use client";
import { Bold, Download, FileUp, Heading, Italic, List, Printer, Sigma, Table, type LucideIcon } from "lucide-react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { MOST_SOURCE, renderLatex, SAMPLE, STARTER, type DrawMath } from "@/bridge/latex";
import { Button, IconButton } from "@/visual/components/controls";
import { Textarea } from "@/visual/components/ui/textarea";
import { chooseFiles, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { fileStore, openAsNew, slot } from "@/visual/workspace/files";
import { isRecord } from "./saved";
import "./latex-document.css";

const draft = fileStore(
  "latex",
  (value) => ({ source: isRecord(value) && typeof value.source === "string" ? value.source : SAMPLE }),
  () => ({ source: STARTER }),
);

const drawMath: DrawMath = (tex, display, macros) =>
  katex.renderToString(tex, { displayMode: display, macros: { ...macros }, throwOnError: true, strict: false, trust: false });

/** What each button puts around the selection, and what stands there when nothing is selected. */
const INSERTS: [LucideIcon, string, string, string, string][] = [
  [Heading, "Section", "\\section{", "Title", "}"],
  [Bold, "Bold", "\\textbf{", "text", "}"],
  [Italic, "Italic", "\\emph{", "text", "}"],
  [List, "List", "\\begin{itemize}\n  \\item ", "First", "\n\\end{itemize}"],
  [Sigma, "Equation", "\\begin{equation}\n  ", "E = mc^2", "\n\\end{equation}"],
  [Table, "Table", "\\begin{tabular}{lr}\n\\toprule\n", "Item & Value \\\\\n\\midrule\nFirst & 1 \\\\", "\n\\bottomrule\n\\end{tabular}"],
];

export default function LatexDocument() {
  const { source } = useStore(draft, { source: "" });
  const box = useRef<HTMLTextAreaElement>(null);
  const [side, setSide] = useState<"source" | "preview">("source");
  const [printing, setPrinting] = useState(false);
  const later = useDeferredValue(source);
  const made = useMemo(() => renderLatex(later, drawMath), [later]);

  const change = (next: string) => {
    if (next.length > MOST_SOURCE) return toast("A document can hold 200,000 characters here.");
    draft.set({ source: next });
  };
  const insert = (before: string, standIn: string, after: string) => {
    const area = box.current!;
    const { selectionStart: from, selectionEnd: to } = area;
    const inside = source.slice(from, to) || standIn;
    flushSync(() => change(source.slice(0, from) + before + inside + after + source.slice(to)));
    area.focus();
    area.setSelectionRange(from + before.length, from + before.length + inside.length);
  };
  /** Puts the cursor on the line a problem names. */
  const goTo = (line: number) => {
    const area = box.current!;
    const lines = source.split("\n");
    const from = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0);
    flushSync(() => setSide("source"));
    area.focus();
    area.setSelectionRange(from, from + (lines[line - 1]?.length ?? 0));
    area.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(area).lineHeight));
  };

  const name = () => (slot("latex").get()?.name ?? made.title ?? "").replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "document";
  const save = () => downloadText(source, `${name()}.tex`);
  const print = () => {
    // The browser prints to PDF, with real text that can be searched and copied.
    flushSync(() => setPrinting(true));
    const title = document.title;
    document.title = name();
    const done = () => {
      window.removeEventListener("afterprint", done);
      document.title = title;
      setPrinting(false);
    };
    window.addEventListener("afterprint", done);
    void document.fonts.ready.then(() => window.print());
  };
  const open = () =>
    chooseFiles({ accept: ".tex,.txt" }, ([file]) => {
      if (!file) return;
      if (file.blob.size > MOST_SOURCE) return toast("That file is over 200 KB.");
      void file.blob.text().then(async (text) => {
        try {
          await openAsNew("latex", file.name.replace(/\.[^.]+$/, ""), { source: text });
        } catch {
          toast("This browser could not save. Its storage may be full or turned off.");
        }
      });
    });
  useActiveTool({ slug: "latex-document", copy: () => source, download: save });

  return (
    <div className="view lx" data-side={side}>
      <div className="lx-bar">
        <span className="lx-inserts" role="toolbar" aria-label="Insert">
          {INSERTS.map(([icon, label, before, standIn, after]) => (
            <IconButton key={label} label={label} icon={icon} onClick={() => insert(before, standIn, after)} />
          ))}
        </span>
        <span className="lx-sides" role="group" aria-label="Show">
          {(["source", "preview"] as const).map((one) => (
            <Button key={one} aria-pressed={side === one} onClick={() => setSide(one)}>
              {one === "source" ? "Source" : "Preview"}
            </Button>
          ))}
        </span>
        <span className="grow" />
        <Button icon={FileUp} onClick={open}>
          Open
        </Button>
        <Button icon={Download} onClick={save}>
          .tex
        </Button>
        <Button variant="default" icon={Printer} onClick={print}>
          PDF
        </Button>
      </div>
      <div className="lx-panes">
        <div className="lx-write">
          <Textarea
            ref={box}
            className="lx-source"
            aria-label="LaTeX source"
            value={source}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(event) => change(event.target.value)}
          />
          {made.problems.length > 0 && (
            <ul className="lx-problems" aria-label="Problems">
              {made.problems.map((problem) => (
                <li key={`${problem.line} ${problem.message}`}>
                  <button type="button" onClick={() => goTo(problem.line)}>
                    <span className="num">Line {problem.line}</span>
                    {problem.message}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="lx-desk" tabIndex={0} role="region" aria-label="Preview">
          {/* The engine escapes every word of the source, so this holds only its own tags. */}
          <article className="lx-page" dangerouslySetInnerHTML={{ __html: made.html }} />
        </div>
      </div>
      <p className="caption lx-note">A quick preview, not a full TeX engine: common article commands and math. PDF uses your browser&rsquo;s print window.</p>
      {printing && createPortal(<article className="lx-print lx-page" dangerouslySetInnerHTML={{ __html: made.html }} />, document.body)}
    </div>
  );
}
