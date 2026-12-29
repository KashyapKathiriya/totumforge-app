"use client";
import { Textarea } from "@/visual/components/ui/textarea";
import { Copy, Download, RotateCcw, Send, Square } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { asProblem, ModelLink, Problem, useModel } from "@/visual/ai/ModelLink";
import { Button } from "@/visual/components/controls";
import { ask, type Message, type ModelError } from "@/visual/lib/model";
import { copyText, downloadText } from "@/visual/lib/output";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { Area } from "./textdev-common";

/** Lasts until the page is closed or reloaded. Chats are never saved. */
const chat = createStore<Message[]>([]);
const NAMES = { user: "You", assistant: "Model", system: "" };
const asText = (turns: Message[]) => turns.map(({ role, content }) => `${NAMES[role]}:\n${content}`).join("\n\n");

export default function ModelChat({ onBench }: ViewProps) {
  const model = useModel();
  const turns = useStore(chat);
  const [draft, setDraft] = useState("");
  const [system, setSystem] = useState("");
  const [partial, setPartial] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<ModelError | null>(null);
  const running = useRef<AbortController | null>(null);
  const id = useId();
  const busy = partial !== null;
  useEffect(() => () => running.current?.abort(), []);

  const send = async () => {
    const question = draft.trim();
    if (!model || !question || busy) return;
    const stop = (running.current = new AbortController());
    const before = chat.get();
    const asked: Message[] = [...before, { role: "user", content: question }];
    let soFar = "";
    chat.set(asked);
    setDraft("");
    setPartial("");
    setError(null);
    setNote("Waiting for the model");
    try {
      const messages: Message[] = system.trim() ? [{ role: "system", content: system.trim() }, ...asked] : asked;
      const answer = await ask(model, messages, stop.signal, (text) => {
        soFar = text;
        setPartial(text);
        setNote("Writing");
      });
      chat.set([...asked, { role: "assistant", content: answer.text }]);
      setNote(answer.cut ? "The model reached its length limit, so the end may be missing" : `Answered by ${model.model}`);
    } catch (reason) {
      if (soFar.trim()) chat.set([...asked, { role: "assistant", content: soFar.trim() }]);
      else {
        // Nothing came back, so the question returns to the box to be sent again.
        chat.set(before);
        setDraft((now) => now || question);
      }
      setNote(stop.signal.aborted ? "Stopped" : "");
      if (!stop.signal.aborted) setError(asProblem(reason));
    }
    setPartial(null);
  };
  const clear = () => {
    chat.set([]);
    setNote("");
    setError(null);
    toast("Chat cleared", () => chat.set(turns));
  };
  const copy = () => turns.length && copyText(asText(turns), "Chat copied");
  const download = () => turns.length && downloadText(asText(turns), "chat.txt");
  useActiveTool({ slug: "model-chat", run: send, copy, download, setText: onBench ? undefined : setDraft });

  return (
    <div className="view">
      <ModelLink />
      <details>
        <summary>Instructions for the model</summary>
        <Area label="Sent before every message" value={system} onChange={setSystem} rows={3} placeholder="Answer briefly and in plain words." />
      </details>
      <div className="ai-log" role="log" aria-label="Chat" aria-busy={busy}>
        {[...turns, ...(partial ? [{ role: "assistant" as const, content: partial }] : [])].map(({ role, content }, i) => (
          <div key={i} className={role === "user" ? "ai-turn mine" : "ai-turn"}>
            <b>{NAMES[role]}</b>
            {content}
          </div>
        ))}
      </div>
      <Problem error={error} />
      <div className="field">
        <label className="field-label" htmlFor={id}>
          Message
        </label>
        <Textarea
          className="view-area short"
          id={id}
          rows={3}
          value={draft}
          placeholder="Enter sends, Shift and Enter starts a new line"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // While an input method is composing, Enter picks a word.
            if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void send();
          }}
        />
      </div>
      <div className="row wrap">
        {busy ? (
          <Button icon={Square} onClick={() => running.current?.abort()}>
            Stop
          </Button>
        ) : (
          <Button variant="default" icon={Send} disabled={!model || !draft.trim()} onClick={send}>
            Send
          </Button>
        )}
        <Button icon={Copy} disabled={!turns.length || busy} onClick={copy}>
          Copy chat
        </Button>
        <Button icon={Download} disabled={!turns.length || busy} onClick={download}>
          Download
        </Button>
        <Button icon={RotateCcw} disabled={!turns.length || busy} onClick={clear}>
          New chat
        </Button>
        <span role="status" className="caption">
          {note}
        </span>
      </div>
      <p className="caption">Each message sends the whole chat again. The chat is gone when you close or reload the page.</p>
    </div>
  );
}
