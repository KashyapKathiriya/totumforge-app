"use client";
import { Copy, Download, Sparkles, Square } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/visual/components/controls";
import { ask, type Answer, type Message, type ModelError } from "@/visual/lib/model";
import { copyText, downloadText } from "@/visual/lib/output";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { Area, OpenButton, readText } from "@/visual/views/textdev-common";
import { asProblem, ModelLink, Problem, useModel } from "./ModelLink";

const MAX_TEXT = 200_000;
type Work = (
  text: string,
  send: (messages: Message[], onText: (text: string) => void) => Promise<Answer>,
  report: (text: string, stage: string) => void,
) => Promise<Answer>;

/** Text in, a model's answer out. Nothing is sent before the button is pressed. */
export function AiText({
  slug,
  verb,
  sample,
  work,
  children,
  onBench,
}: {
  slug: string;
  verb: string;
  sample: string;
  work: Work;
  children: ReactNode;
  onBench?: boolean;
}) {
  const model = useModel();
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [stage, setStage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ModelError | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const tooLong = text.length > MAX_TEXT;
  const ready = Boolean(model && text.trim() && !tooLong && !busy);
  const run = async () => {
    if (!model || !ready) return;
    const stop = (running.current = new AbortController());
    setBusy(true);
    setError(null);
    setResult("");
    setStage("Waiting for the model");
    try {
      const answer = await work(
        text,
        (messages, onText) => ask(model, messages, stop.signal, onText),
        (soFar, stage) => {
          setResult(soFar);
          setStage(stage);
        },
      );
      setResult(answer.text);
      setStage(answer.cut ? "The model reached its length limit, so the end may be missing" : `Done by ${model.model}`);
    } catch (reason) {
      setStage(stop.signal.aborted ? "Stopped" : "");
      if (!stop.signal.aborted) setError(asProblem(reason));
    }
    setBusy(false);
  };
  const copy = () => result && copyText(result, "Output copied");
  const download = () => result && downloadText(result, `${slug}.txt`);
  useActiveTool({
    slug,
    run,
    copy,
    download,
    setText: onBench ? undefined : setText,
    addFiles: onBench
      ? undefined
      : ([file]) => {
          readText(file, MAX_TEXT * 4, setText);
          return true;
        },
  });
  return (
    <div className="view">
      <ModelLink />
      <Area label="Text" value={text} onChange={setText} rows={9} placeholder="Paste or type the text" />
      {tooLong && <p className="ai-problem">This text is too long. The limit is {MAX_TEXT.toLocaleString("en")} characters.</p>}
      <div className="td-fields">{children}</div>
      <div className="row wrap">
        {busy ? (
          <Button icon={Square} onClick={() => running.current?.abort()}>
            Stop
          </Button>
        ) : (
          <Button variant="default" icon={Sparkles} disabled={!ready} onClick={run}>
            {verb}
          </Button>
        )}
        <OpenButton accept=".txt,.md,.csv,.srt,text/*" onFile={(file) => readText(file, MAX_TEXT * 4, setText)} />
        <Button variant="ghost" onClick={() => setText(sample)}>
          Try a sample
        </Button>
        <span role="status" className="caption">
          {stage}
        </span>
      </div>
      <Problem error={error} />
      {(result || busy) && (
        <>
          <div className="ai-out" role="region" aria-label="Output" aria-busy={busy} tabIndex={0}>
            {result}
          </div>
          <div className="row wrap">
            <Button icon={Copy} disabled={busy || !result} onClick={copy}>
              Copy
            </Button>
            <Button icon={Download} disabled={busy || !result} onClick={download}>
              Download
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
