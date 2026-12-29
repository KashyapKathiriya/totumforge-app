"use client";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { Download, FileUp, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { useLongText } from "@/visual/components/useLongText";
import { Button } from "@/visual/components/controls";
import { chooseFiles, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { useNow } from "./clock";
import { isRecord, newId, savedStore } from "./saved";
import { dueCards, nextInterval, readCards, review, writeCards, type Card, type Grade } from "./schedule";
import "./day.css";
import { Select } from "@/visual/components/Select";

interface Deck {
  id: string;
  name: string;
  cards: Card[];
}
interface Decks {
  list: Deck[];
  open: string;
}
const isCard = (card: unknown): card is Card =>
  isRecord(card) &&
  typeof card.front === "string" &&
  typeof card.back === "string" &&
  [card.interval, card.ease, card.due].every((n) => Number.isFinite(n));
const decks = savedStore("totumforge.flashcards", (value): Decks => {
  const list = (isRecord(value) && Array.isArray(value.list) ? value.list : [])
    .filter((deck): deck is Deck => isRecord(deck) && typeof deck.id === "string" && typeof deck.name === "string" && Array.isArray(deck.cards))
    .map((deck) => ({ ...deck, cards: deck.cards.filter(isCard) }));
  return { list, open: isRecord(value) ? String(value.open) : "" };
});

const GRADES: [Grade, string][] = [
  ["again", "Again"],
  ["hard", "Hard"],
  ["good", "Good"],
  ["easy", "Easy"],
];
const EXAMPLE = "front,back\nmortise,The hole that takes a tenon\nkerf,The width of a saw cut";

function Import({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const long = useLongText(text, setText);
  const add = () => {
    const cards = readCards(text);
    if (!cards.length) return toast("No cards found. Write a front and a back on each line.");
    const deck = { id: newId(), name: name.trim() || `Deck ${decks.get().list.length + 1}`, cards };
    decks.set((all) => ({ list: [...all.list, deck], open: deck.id }));
    onDone();
  };
  const open = () =>
    chooseFiles({ accept: ".csv,.tsv,.txt,text/csv" }, async ([file]) => {
      if (file.blob.size > 2_000_000) return toast("That file is over 2 MB.");
      setText(await file.blob.text());
      setName((old) => old || file.name.replace(/\.[^.]+$/, ""));
    });
  return (
    <>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-name`}>
          Deck name
        </label>
        <Input id={`${id}-name`} value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-cards`}>
          Cards: front, back on each line (CSV or pasted cells)
        </label>
        {long.pager}
        <Textarea className="view-area short mono" id={`${id}-cards`} {...long.box} placeholder={EXAMPLE} />
      </div>
      <div className="row wrap">
        <Button variant="default" icon={Plus} disabled={!text.trim()} onClick={add}>
          Make deck
        </Button>
        <Button icon={FileUp} onClick={open}>
          Open CSV file
        </Button>
        <Button variant="ghost" onClick={() => setText(EXAMPLE)}>
          Try a sample
        </Button>
      </div>
    </>
  );
}

export default function FlashcardsView() {
  const id = useId();
  const { list, open } = useStore(decks);
  const [adding, setAdding] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const now = useNow(1000, true);
  const deck = list.find((other) => other.id === open) ?? list[0];
  const due = deck ? dueCards(deck.cards, now) : [];
  const card = due[0];

  const grade = (value: Grade) => {
    decks.set((all) => ({
      ...all,
      list: all.list.map((other) =>
        other.id === deck.id ? { ...other, cards: other.cards.map((c) => (c === card ? review(c, value, Date.now()) : c)) } : other,
      ),
    }));
    setFlipped(false);
  };
  const remove = () => {
    const before = decks.get();
    decks.set({ list: list.filter((other) => other.id !== deck.id), open: "" });
    toast(`${deck.name} deleted`, () => decks.set(before));
  };
  const download = () => deck && downloadText(writeCards(deck.cards), `${deck.name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "deck"}.csv`);
  useActiveTool({ slug: "flashcards", download });

  if (!deck || adding)
    return (
      <div className="view">
        <Import onDone={() => setAdding(false)} />
        {deck && (
          <div className="row">
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Back to study
            </Button>
          </div>
        )}
      </div>
    );
  return (
    <div className="view">
      <div className="row wrap">
        <label className="field-label" htmlFor={id}>
          Deck
        </label>
        <Select
          className="input grow"
          id={id}
          value={deck.id}
          onChange={(event) => {
            decks.set((all) => ({ ...all, open: event.target.value }));
            setFlipped(false);
          }}
        >
          {list.map((other) => (
            <option key={other.id} value={other.id}>
              {other.name}
            </option>
          ))}
        </Select>
        <Button icon={Plus} onClick={() => setAdding(true)}>
          New deck
        </Button>
      </div>
      <p className="caption num" role="status">
        {due.length} to study of {deck.cards.length} · Saved on this device
      </p>
      {card ? (
        <>
          <div className="view-card day-card" aria-live="polite">
            <p className="view-big">{card.front}</p>
            {flipped && <p>{card.back}</p>}
          </div>
          <div className="row wrap center">
            {flipped ? (
              GRADES.map(([value, label]) => {
                const days = nextInterval(card, value);
                return (
                  <Button key={value} variant={value === "good" ? "default" : "outline"} onClick={() => grade(value)}>
                    {label} · {days ? `${days} d` : "1 min"}
                  </Button>
                );
              })
            ) : (
              <Button variant="default" onClick={() => setFlipped(true)}>
                Show answer
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="view-card day-card">
          <p className="view-big">All done</p>
          <p className="caption">Cards come back when they are due.</p>
        </div>
      )}
      <div className="row wrap">
        <Button icon={Download} onClick={download}>
          Export CSV
        </Button>
        <Button variant="ghost" icon={Trash2} onClick={remove}>
          Delete deck
        </Button>
      </div>
    </div>
  );
}
