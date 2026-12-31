"use client";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { Download, FilePlus2, Play, Square, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cleanName, cleanProject, compile, languageOf, MOST_FILES, MOST_TEXT, sampleProject, type Project } from "@/bridge/code";
import { Button, IconButton } from "@/visual/components/controls";
import { Dialog, DialogContent, DialogTitle } from "@/visual/components/ui/dialog";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { agree, hasAgreed } from "@/visual/lib/consent";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { fileStore } from "@/visual/workspace/files";
import "./code-sandbox.css";

const store = fileStore("coderunner", cleanProject, sampleProject);
const EMPTY: Project = { files: [], open: "" };

interface Line {
  level: string;
  text: string;
}

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier], color: "light-dark(#8a2da5, #d9a0f0)" },
  { tag: [tags.string, tags.special(tags.string)], color: "light-dark(#1c6b35, #9bd8a6)" },
  { tag: [tags.number, tags.bool, tags.null], color: "light-dark(#8a4b00, #f0c066)" },
  { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: "light-dark(#0b57a4, #8ec3ff)" },
  { tag: [tags.typeName, tags.className], color: "light-dark(#0b6775, #6fc9d6)" },
]);
const grammar = (name: string) => (languageOf(name) === "python" ? python() : javascript({ typescript: languageOf(name) === "typescript" }));

/** CodeMirror, holding one file at a time. */
function Editor({ name, text, onChange, onRun }: { name: string; text: string; onChange: (text: string) => void; onRun: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const calls = useRef({ onChange, onRun });
  useEffect(() => {
    calls.current = { onChange, onRun };
  });

  useEffect(() => {
    const language = new Compartment();
    const made = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: text,
        extensions: [
          Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => (calls.current.onRun(), true) }])),
          basicSetup,
          syntaxHighlighting(colors),
          language.of(grammar(name)),
          EditorView.contentAttributes.of({ "aria-label": `Code of ${name}` }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) calls.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = made;
    return () => made.destroy();
    // A new editor for each file, so that undo never crosses from one into another.
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  // Changed from outside, such as by opening another project.
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== text) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } });
  }, [text]);

  return <div className="cs-editor" ref={host} />;
}

export default function CodeSandbox() {
  const project = useStore(store, EMPTY);
  const file = project.files.find((f) => f.name === project.open) ?? project.files[0];
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [input, setInput] = useState("Ada");
  const [asking, setAsking] = useState(false);
  const [naming, setNaming] = useState("");
  /** Which frame this is. A new number throws the old one away, with whatever it was running. */
  const [turn, setTurn] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const waiting = useRef<object | null>(null);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const message = (event.data as { sandbox?: { type?: unknown; text?: unknown } } | null)?.sandbox;
      if (!message || typeof message.type !== "string") return;
      const text = typeof message.text === "string" ? message.text : "";
      if (message.type === "ready") {
        ready.current = true;
        if (waiting.current) frame.current.contentWindow!.postMessage({ run: waiting.current }, "*");
        waiting.current = null;
      } else if (message.type === "status") setStatus(text);
      else if (message.type === "done") {
        setRunning(false);
        setStatus(text);
      } else setLines((all) => [...all.slice(-1999), { level: String(message.type), text }]);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  const change = (name: string, text: string) => {
    if (text.length > MOST_TEXT) return toast("A file can hold 500,000 characters here.");
    store.set((all) => ({ ...all, files: all.files.map((f) => (f.name === name ? { ...f, text } : f)) }));
  };
  const run = () => {
    if (running) return;
    const now = store.get();
    const entry = now.files.find((f) => f.name === now.open)!;
    const kind = languageOf(entry.name);
    if (kind === "data") return toast("Open a .js, .ts or .py file to run it.");
    if (kind === "python" && !hasAgreed("code-sandbox")) return setAsking(true);
    setLines([]);
    setStatus("");
    let files: Record<string, string>;
    try {
      files = kind === "python" ? Object.fromEntries(now.files.map((f) => [f.name, f.text])) : compile(now.files);
    } catch (error) {
      setLines([{ level: "error", text: error instanceof Error ? error.message : String(error) }]);
      return;
    }
    setRunning(true);
    const job = { language: kind, files, entry: entry.name, input };
    if (ready.current) frame.current?.contentWindow?.postMessage({ run: job }, "*");
    else {
      waiting.current = job;
      // The first run makes the frame.
      setTurn((n) => n || 1);
    }
  };
  const stop = () => {
    ready.current = false;
    waiting.current = null;
    setTurn((n) => n + 1);
    setRunning(false);
    setStatus("Stopped");
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const name = cleanName(naming);
    if (!name) return toast("Use letters, digits, - _ . and /, such as utils.ts.");
    if (project.files.some((f) => f.name === name)) return toast("There is already a file with that name.");
    if (project.files.length >= MOST_FILES) return toast(`A project holds up to ${MOST_FILES} files.`);
    store.set((all) => ({ open: name, files: [...all.files, { name, text: "" }] }));
    setNaming("");
  };
  const remove = () => {
    if (!file) return;
    const before = store.get();
    store.set((all) => {
      const files = all.files.filter((f) => f.name !== file.name);
      return { files, open: files[0]!.name };
    });
    toast(`Deleted ${file.name}`, () => store.set(before));
  };
  const save = () => file && downloadText(file.text, file.name.split("/").at(-1)!);
  const answer = (yes: boolean) => {
    setAsking(false);
    if (yes) {
      agree("code-sandbox");
      run();
    }
  };
  useActiveTool({ slug: "code-sandbox", run, download: save, copy: () => file?.text ?? "" });
  if (!file) return null;
  const language = languageOf(file.name);

  return (
    <div className="view cs">
      <div className="cs-bar">
        {running ? (
          <Button icon={Square} onClick={stop}>
            Stop
          </Button>
        ) : (
          <Button variant="default" icon={Play} onClick={run} title="Ctrl or Cmd and Enter">
            Run {file.name}
          </Button>
        )}
        <span className="caption" role="status">
          {status}
        </span>
        <span className="grow" />
        <Button icon={Download} onClick={save}>
          Download file
        </Button>
      </div>
      <div className="cs-main">
        <div className="cs-side">
          <ul aria-label="Files">
            {project.files.map((f) => (
              <li key={f.name}>
                <button type="button" aria-current={f.name === file.name || undefined} onClick={() => store.set((all) => ({ ...all, open: f.name }))}>
                  {f.name}
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={add}>
            <Input aria-label="New file name" placeholder="utils.ts" value={naming} spellCheck={false} autoCapitalize="off" onChange={(e) => setNaming(e.target.value)} />
            <IconButton type="submit" label="Add file" icon={FilePlus2} disabled={!naming.trim()} />
          </form>
          <Button variant="ghost" icon={Trash2} disabled={project.files.length < 2} onClick={remove}>
            Delete file
          </Button>
        </div>
        <div className="cs-work">
          <Editor key={file.name} name={file.name} text={file.text} onChange={(text) => change(file.name, text)} onRun={run} />
          {language === "python" && (
            <label className="cs-input">
              <span>Input, one line for each input()</span>
              <Textarea className="input" rows={2} value={input} onChange={(e) => setInput(e.target.value)} />
            </label>
          )}
          <div className="cs-console" role="log" aria-label="Output" tabIndex={0}>
            {!lines.length && <span className="caption">Output appears here.</span>}
            {lines.map((line, i) => (
              <div key={i} data-level={line.level}>
                {line.text}
              </div>
            ))}
          </div>
          <p className="caption">
            Runs in a sealed frame: no network, no access to your files here, and no package installs. Python is the standard library. For SQL use the{" "}
            <Link href="/tools/sql-playground">SQL playground</Link>, and for web pages the <Link href="/tools/code-playground">HTML, CSS and JS playground</Link>.
          </p>
        </div>
      </div>
      {turn > 0 && <iframe key={turn} ref={frame} className="cs-frame" title="Code runner" aria-hidden tabIndex={-1} sandbox="allow-scripts" src="/run-sandbox.html" />}
      {asking && (
        <Dialog open onOpenChange={(open) => !open && answer(false)}>
          <DialogContent>
            <DialogTitle>Python needs one download</DialogTitle>
            <p>Python for the browser (Pyodide), about 6 MB, from this site. Your code stays on this device.</p>
            <div className="cs-bar">
              <Button variant="default" onClick={() => answer(true)}>
                Download and run
              </Button>
              <Button onClick={() => answer(false)}>Not now</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
