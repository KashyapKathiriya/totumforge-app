"use client";
import { fileStore } from "@/visual/workspace/files";
import { ChevronLeft, ChevronRight, Download, FilePlus, Plus, Redo2, Trash2, Undo2, Upload } from "lucide-react";
import { useState, type CSSProperties, type KeyboardEvent as ReactKey } from "react";
import { boardCsv, boardMarkdown, boardSvg, cleanBoard, MOST_CARDS, MOST_COLUMNS, moveCard, newCard, newId, readBoard, type Board, type Card } from "@/bridge/plan";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { downloadFile } from "@/visual/lib/output";
import type { Store } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { useHistory } from "./history";
import { toPng } from "./picture";
import "./kanban-board.css";

const sample = (): Board =>
  readBoard("# Workshop\n\n## To do\n- Order wood\n  Oak for the stool, pine to practise on\n- Fix the vice\n\n## Doing\n- Sharpen chisels\n\n## Done\n- Clear the bench\n")!;

/** A board with a set shape, such as the four boxes of a SWOT analysis. Its columns are not added, renamed or removed. */
export interface Preset {
  store: Store<Board>;
  /** How many boxes go side by side. */
  across: number;
  /** A board with the right columns and no cards. */
  empty: () => Board;
}

const kanban = fileStore<Board>("kanban", (value) => cleanBoard(value) ?? sample(), () => ({ name: "Untitled board", columns: ["To do", "Doing", "Done"].map((title) => ({ id: newId(), title, cards: [] })) }));

const TINTS = [
  { name: "No", hex: "transparent" },
  { name: "Blue", hex: "#2f6fb5" },
  { name: "Green", hex: "#177a5b" },
  { name: "Amber", hex: "#a66a00" },
  { name: "Red", hex: "#b4453c" },
  { name: "Purple", hex: "#7a55a8" },
];

export default function KanbanBoard({ onBench, preset }: ViewProps & { preset?: Preset }) {
  const history = useHistory(preset?.store ?? kanban);
  const board = history.value;
  const [open, setOpen] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [dragged, setDragged] = useState<string | null>(null);
  const [format, setFormat] = useState(preset ? "png" : "md");

  const cards = board.columns.reduce((sum, column) => sum + column.cards.length, 0);
  const patch = (id: string, part: Partial<Card>, group = "") =>
    history.change({ ...board, columns: board.columns.map((column) => ({ ...column, cards: column.cards.map((card) => (card.id === id ? { ...card, ...part } : card)) })) }, group);
  const add = (column: string) => {
    const title = drafts[column]?.trim();
    if (!title) return;
    if (cards >= MOST_CARDS) return toast("This board is as full as it can be.");
    history.change({ ...board, columns: board.columns.map((one) => (one.id === column ? { ...one, cards: [...one.cards, newCard({ title })] } : one)) });
    setDrafts({ ...drafts, [column]: "" });
  };
  const move = (card: string, column: string, index: number) => {
    history.change(moveCard(board, card, column, index));
    // The card is drawn again in its new place. The keyboard goes with it.
    requestAnimationFrame(() => document.getElementById(`card-${card}`)?.focus());
  };
  const cardKey = (column: number, index: number, card: Card) => (event: ReactKey) => {
    if (!event.altKey) return;
    const across = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const along = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!across && !along) return;
    event.preventDefault();
    event.stopPropagation();
    const to = board.columns[column + across];
    if (to) move(card.id, to.id, across ? to.cards.length : index + along);
  };

  const openFile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.csv,.json,.txt";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const read = file.size <= 2 * 1024 * 1024 ? readBoard(await file.text(), file.name) : null;
      if (!read) return toast("That file holds no board this can read. Try Markdown with ## columns, a CSV with Column and Card, or JSON.");
      if (preset) {
        // Cards go to the box of the same name, and those from any other column to the first.
        const shape = preset.empty();
        const same = (title: string) => shape.columns.find((one) => one.title.toLowerCase() === title.trim().toLowerCase()) ?? shape.columns[0];
        for (const column of read.columns) same(column.title).cards.push(...column.cards);
        history.change({ ...shape, name: read.name });
      } else history.change(read);
      setOpen(null);
    };
    input.click();
  };
  const save = () => {
    const name = board.name.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "board";
    if (format === "png") return void toPng(boardSvg(board, preset?.across ?? board.columns.length)).then(
      (blob) => downloadFile({ name: `${name}.png`, blob }),
      () => toast("This board is too large for a PNG. Save it as Markdown."),
    );
    const [text, type] = format === "md" ? [boardMarkdown(board), "text/markdown"] : format === "csv" ? [`\uFEFF${boardCsv(board)}`, "text/csv"] : [JSON.stringify(board, null, 2), "application/json"];
    downloadFile({ name: `${name}.${format}`, blob: new Blob([text], { type }) });
  };

  return (
    <div
      className={onBench ? "view kb on-bench" : "view kb"}
      onKeyDown={(event) => {
        if ((event.target as Element).closest("input, textarea")) return;
        const command = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (command && key === "z") (event.shiftKey ? history.redo : history.undo)();
        else if (command && key === "y") history.redo();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="kb-bar" role="toolbar" aria-label="Board">
        <Input className="kb-name" aria-label="Board name" maxLength={200} value={board.name} onChange={(event) => history.change({ ...board, name: event.target.value }, "name")} />
        {!preset && (
          <Button icon={Plus} disabled={board.columns.length >= MOST_COLUMNS} onClick={() => history.change({ ...board, columns: [...board.columns, { id: newId(), title: "New column", cards: [] }] })}>
            Add column
          </Button>
        )}
        <IconButton label="Undo" icon={Undo2} disabled={!history.canUndo} onClick={history.undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!history.canRedo} onClick={history.redo} />
        <span className="grow" />
        <Button icon={Upload} variant="ghost" onClick={openFile}>
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            const before = board;
            history.change(preset ? preset.empty() : { name: "Untitled board", columns: ["To do", "Doing", "Done"].map((title) => ({ id: newId(), title, cards: [] })) });
            setOpen(null);
            toast("New board", () => history.change(before));
          }}
        >
          New
        </Button>
        <div className="kb-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="png">PNG picture</option>
            <option value="md">Markdown</option>
            <option value="csv">CSV table</option>
            <option value="json">JSON</option>
          </Select>
          <Button variant="default" icon={Download} onClick={save}>
            Save
          </Button>
        </div>
      </div>

      <div className={preset ? "kb-board grid" : "kb-board"} style={preset && ({ "--across": preset.across } as CSSProperties)}>
        {board.columns.map((column, c) => (
          <section
            key={column.id}
            className="kb-column"
            aria-label={column.title || "Column with no name"}
            onDragOver={(event) => dragged && event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!dragged) return;
              // Before the first card whose middle is below the pointer.
              const others = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-card]")].filter((one) => one.dataset.card !== dragged);
              const index = others.findIndex((one) => {
                const box = one.getBoundingClientRect();
                return event.clientY < box.top + box.height / 2;
              });
              move(dragged, column.id, index < 0 ? others.length : index);
              setDragged(null);
            }}
          >
            <header>
              {preset ? <h2>{column.title}</h2> : <Input aria-label="Column name" maxLength={200} value={column.title} onChange={(event) => history.change({ ...board, columns: board.columns.map((one) => (one === column ? { ...one, title: event.target.value } : one)) }, `column ${column.id}`)} />}
              <span aria-label={`${column.cards.length} cards`} role="img">
                {column.cards.length}
              </span>
              {!preset && (
              <IconButton
                label={`Delete column ${column.title}`}
                icon={Trash2}
                onClick={() => {
                  const before = board;
                  history.change({ ...board, columns: board.columns.filter((one) => one !== column) });
                  if (column.cards.length) toast("Column deleted", () => history.change(before));
                }}
              />
              )}
            </header>
            <ul>
              {column.cards.map((card, i) => (
                <li key={card.id} data-card={card.id} style={{ "--tint": TINTS[card.tint].hex } as CSSProperties} data-open={open === card.id || undefined}>
                  <button
                    type="button"
                    id={`card-${card.id}`}
                    className="kb-card"
                    aria-expanded={open === card.id}
                    aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", card.title);
                      setDragged(card.id);
                    }}
                    onDragEnd={() => setDragged(null)}
                    onClick={() => setOpen(open === card.id ? null : card.id)}
                    onKeyDown={cardKey(c, i, card)}
                  >
                    <span>{card.title || "Card with no name"}</span>
                    {card.note && open !== card.id && <small>{card.note}</small>}
                  </button>
                  {open === card.id && (
                    <div className="kb-edit">
                      <Input aria-label="Card title" maxLength={200} value={card.title} onChange={(event) => patch(card.id, { title: event.target.value }, `title ${card.id}`)} />
                      <Textarea aria-label="Note" placeholder="Note" rows={3} maxLength={4000} value={card.note} onChange={(event) => patch(card.id, { note: event.target.value }, `note ${card.id}`)} />
                      <div className="kb-tints">
                        {TINTS.map((tint, t) => (
                          <button key={tint.name} type="button" aria-label={`${tint.name} colour`} aria-pressed={card.tint === t} style={{ "--tint": tint.hex } as CSSProperties} onClick={() => patch(card.id, { tint: t })} />
                        ))}
                      </div>
                      <div className="kb-acts">
                        <IconButton label="Move left" icon={ChevronLeft} disabled={!c} onClick={() => move(card.id, board.columns[c - 1].id, board.columns[c - 1].cards.length)} />
                        <IconButton label="Move right" icon={ChevronRight} disabled={c === board.columns.length - 1} onClick={() => move(card.id, board.columns[c + 1].id, board.columns[c + 1].cards.length)} />
                        <span className="grow" />
                        <IconButton
                          label="Delete card"
                          icon={Trash2}
                          onClick={() => {
                            const before = board;
                            history.change({ ...board, columns: board.columns.map((one) => (one === column ? { ...one, cards: one.cards.filter((other) => other !== card) } : one)) });
                            toast("Card deleted", () => history.change(before));
                          }}
                        />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                add(column.id);
              }}
            >
              <Input aria-label={`New card in ${column.title}`} placeholder="Add a card, then press Enter" maxLength={200} value={drafts[column.id] ?? ""} onChange={(event) => setDrafts({ ...drafts, [column.id]: event.target.value })} />
            </form>
          </section>
        ))}
        {!board.columns.length && <p className="kb-empty">Add a column to start the board.</p>}
      </div>
    </div>
  );
}
