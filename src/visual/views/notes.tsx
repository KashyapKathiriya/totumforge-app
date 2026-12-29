"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Copy, Download, Plus, Trash2 } from "lucide-react";
import { useId, useRef, type KeyboardEvent } from "react";
import { useLongText } from "@/visual/components/useLongText";
import { WRAPPED } from "@/visual/lib/bigText";
import { Button } from "@/visual/components/controls";
import { copyText, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { isRecord, newId, savedStore } from "./saved";

interface Note {
  id: string;
  title: string;
  text: string;
}
interface Notes {
  list: Note[];
  open: string;
}
const FIRST: Note = { id: "first", title: "Note 1", text: "" };
const isNote = (note: unknown): note is Note =>
  isRecord(note) && typeof note.id === "string" && typeof note.title === "string" && typeof note.text === "string";
const notes = savedStore("totumforge.notes", (value): Notes => {
  const list = isRecord(value) && Array.isArray(value.list) ? value.list.filter(isNote) : [];
  if (!list.length) return { list: [FIRST], open: FIRST.id };
  return { list, open: String((value as Record<string, unknown>).open) };
});

const change = (id: string, part: Partial<Note>) =>
  notes.set((all) => ({ ...all, list: all.list.map((note) => (note.id === id ? { ...note, ...part } : note)) }));
const show = (open: string) => notes.set((all) => ({ ...all, open }));
const add = (text = "") => {
  notes.set((all) => {
    let n = all.list.length + 1;
    while (all.list.some((note) => note.title === `Note ${n}`)) n++;
    const note = { id: newId(), title: `Note ${n}`, text };
    return { list: [...all.list, note], open: note.id };
  });
};

export default function NotesView({ onBench }: ViewProps) {
  const id = useId();
  const { list, open } = useStore(notes);
  const note = list.find((other) => other.id === open) ?? list[0];
  const tabs = useRef<HTMLDivElement>(null);
  const long = useLongText(note.text, (text) => change(note.id, { text }), WRAPPED);
  const words = note.text.trim() ? note.text.trim().split(/\s+/).length : 0;

  const onTabKey = (event: KeyboardEvent) => {
    const at = list.indexOf(note);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + list.length) % list.length;
    show(list[target].id);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[target].focus();
  };
  const remove = () => {
    const before = notes.get();
    const rest = list.filter((other) => other.id !== note.id);
    const next = rest.length ? rest : [{ id: newId(), title: "Note 1", text: "" }];
    notes.set({ list: next, open: next[Math.max(0, list.indexOf(note) - 1)].id });
    toast(`${note.title || "Note"} deleted`, () => notes.set(before));
  };
  const copy = () => note.text && copyText(note.text, "Note copied");
  const download = () => downloadText(note.text, `${note.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "note"}.txt`);
  useActiveTool({
    slug: "notes",
    copy,
    download,
    // Text pasted beside the note starts a new one.
    setText: onBench ? undefined : add,
  });

  return (
    <div className="view fill">
      <div className="row">
        <div className="view-tabs grow" role="tablist" aria-label="Notes" ref={tabs} onKeyDown={onTabKey}>
          {list.map((other) => (
            <Button
              key={other.id}
              type="button"
              role="tab"
              id={`${id}-${other.id}`}
              aria-selected={other === note}
              aria-controls={`${id}-panel`}
              tabIndex={other === note ? 0 : -1}
              variant="ghost"
              onClick={() => show(other.id)}
            >
              <span className="clip">{other.title || "Untitled"}</span>
            </Button>
          ))}
        </div>
        <Button icon={Plus} onClick={() => add()}>
          New
        </Button>
      </div>
      <div className="notes-panel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${note.id}`}>
        <Input
          aria-label="Note title"
          placeholder="Untitled"
          value={note.title}
          maxLength={80}
          onChange={(event) => change(note.id, { title: event.target.value })}
        />
        {long.pager}
        <Textarea className="view-area" aria-label="Note" placeholder="Write here. It saves as you type." {...long.box} />
      </div>
      <div className="row wrap">
        <span className="caption grow num">
          {words} {words === 1 ? "word" : "words"} · Saved on this device
        </span>
        <Button icon={Copy} disabled={!note.text} onClick={copy}>
          Copy
        </Button>
        <Button icon={Download} disabled={!note.text} onClick={download}>
          Download
        </Button>
        <Button variant="ghost" icon={Trash2} onClick={remove}>
          Delete
        </Button>
      </div>
    </div>
  );
}
