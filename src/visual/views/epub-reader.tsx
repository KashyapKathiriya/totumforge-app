"use client";
import { ArrowLeft, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Download, Highlighter, List, Minus, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { addMark, cleanShelf, COLORS, markSpans, newReading, progressOf, THEMES, type Mark, type Reading } from "@/bridge/books";
import { workspace } from "@/bridge/workspace";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { changed, openAsNew, openFile, slot } from "@/visual/workspace/files";
import type { ViewProps } from ".";
import { Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { savedStore } from "./saved";
import "./epub-reader.css";

const shelf = savedStore("totumforge.reading", cleanShelf);
const EMPTY = cleanShelf(null);
const ACCEPT = ".epub,.fb2,.fb2.zip,.mobi,.prc,.azw,.azw3,.cbz,.cbr";

interface Span {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
  strike?: boolean;
}
type Block =
  | { type: "heading"; level: number; spans: Span[] }
  | { type: "paragraph"; spans: Span[]; quote: number }
  | { type: "item"; spans: Span[]; depth: number; marker: string }
  | { type: "code"; text: string }
  | { type: "table"; rows: Span[][][] }
  | { type: "image"; src: string; alt: string }
  | { type: "rule" }
  | { type: "page" };
interface Book {
  details: [string, string][];
  cover: string;
  chapters: { title: string; blocks: Block[]; text: string; markdown: string }[];
}
interface Stored {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}
const isStored = (value: unknown): value is Stored => !!value && typeof value === "object" && (value as Stored).bytes instanceof Uint8Array && typeof (value as Stored).name === "string";

/** A cover small enough to keep with the reading places. */
async function thumbnail(src: string) {
  if (!src) return "";
  try {
    const picture = await createImageBitmap(await (await fetch(src)).blob(), { resizeWidth: 240, resizeQuality: "high" });
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    canvas.getContext("2d")!.drawImage(picture, 0, 0);
    picture.close();
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return "";
  }
}

/* ---------- The page ---------- */

// The book's own markup is never put on the page. It is drawn again from plain data.
function Spans({ spans, marks = [] }: { spans: Span[]; marks?: Mark[] }) {
  return markSpans(spans, marks).map((span, i) => {
    if (span.text === "\n") return <br key={i} />;
    let out = <>{span.text}</>;
    if (span.code) out = <code>{out}</code>;
    if (span.b) out = <strong>{out}</strong>;
    if (span.i) out = <em>{out}</em>;
    if (span.strike) out = <del>{out}</del>;
    if (span.mark) out = <mark data-color={span.mark.color}>{out}</mark>;
    return <span key={i}>{out}</span>;
  });
}

/* eslint-disable @next/next/no-img-element -- Pictures from inside the book, held in memory. */
function Part({ block, index, marks }: { block: Block; index: number; marks: Mark[] }) {
  // Text that can be highlighted carries its block's number, and its characters are counted from here.
  const text = (spans: Span[]) => (
    <span data-block={index}>
      <Spans spans={spans.map((s) => (s.text === "\n" ? { ...s, text: "\n" } : s))} marks={marks} />
    </span>
  );
  if (block.type === "heading") {
    const Tag = block.level <= 1 ? "h2" : block.level === 2 ? "h3" : "h4";
    return <Tag>{text(block.spans)}</Tag>;
  }
  if (block.type === "paragraph") return <p data-quote={block.quote ? "" : undefined}>{text(block.spans)}</p>;
  if (block.type === "item")
    return (
      <p style={{ marginInlineStart: `${block.depth + 1}em` }}>
        {block.marker} {text(block.spans)}
      </p>
    );
  if (block.type === "code") return <pre>{block.text}</pre>;
  if (block.type === "table")
    return (
      <table>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c}>
                  <Spans spans={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (block.type === "image") return block.src ? <img src={block.src} alt={block.alt} /> : null;
  return <hr />;
}

/** Where the selection falls, as one highlight for each block it touches. */
function selected(root: HTMLElement, chapter: number, color: string): Mark[] {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return [];
  const range = selection.getRangeAt(0);
  return [...root.querySelectorAll<HTMLElement>("[data-block]")].flatMap((el) => {
    if (!range.intersectsNode(el)) return [];
    const whole = document.createRange();
    whole.selectNodeContents(el);
    const offset = (node: Node, at: number) => {
      const before = whole.cloneRange();
      before.setEnd(node, at);
      return before.toString().length;
    };
    const start = el.contains(range.startContainer) ? offset(range.startContainer, range.startOffset) : 0;
    const end = el.contains(range.endContainer) ? offset(range.endContainer, range.endOffset) : whole.toString().length;
    const text = whole.toString().slice(start, end);
    return text.trim() ? [{ chapter, block: Number(el.dataset.block), start, end, text, color, note: "" }] : [];
  });
}

/* ---------- The shelf ---------- */

interface Entry {
  id: string;
  name: string;
}

function Library({ onOpen, onFiles }: { onOpen: (id: string) => void; onFiles: (files: Picked[]) => void }) {
  const state = useStore(shelf, EMPTY);
  const [books, setBooks] = useState<Entry[]>([]);
  const list = useCallback(() => void workspace.list({ kind: "book" }).then(setBooks, () => setBooks([])), []);
  useEffect(list, [list]);
  const remove = async (entry: Entry) => {
    await workspace.trash(entry.id);
    changed(entry.id);
    list();
    toast(`Moved ${entry.name} to the trash`, () => void workspace.restore(entry.id).then(list));
  };
  return (
    <>
      <Picker slug="epub-reader" title="Open a book" hint="EPUB, FB2, MOBI, AZW3, CBZ or CBR, without copy protection." onFiles={onFiles} accept={ACCEPT} />
      {books.length > 0 && (
        <section aria-label="Your library">
          <h2 className="er-heading">Your library</h2>
          <ul className="er-shelf">
            {books.map((entry) => {
              const book = state.books[entry.id];
              const title = book?.title || entry.name;
              return (
                <li key={entry.id}>
                  <button type="button" className="er-book" onClick={() => onOpen(entry.id)}>
                    {book?.cover ? <img src={book.cover} alt="" /> : <span className="er-blank">{title}</span>}
                    <span className="er-title">{title}</span>
                    <span className="caption">{book?.author || "\u00a0"}</span>
                    <progress value={book?.progress ?? 0} aria-label={`Read ${Math.round((book?.progress ?? 0) * 100)}%`} />
                  </button>
                  <IconButton label={`Remove ${title}`} icon={Trash2} onClick={() => void remove(entry)} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

/* ---------- Reading ---------- */

export default function EbookReader({ onBench }: ViewProps) {
  const job = useJob("epub-reader");
  const active = useStore(slot("book"), null);
  const stored = active && isStored(active.content) ? active.content : null;
  const id = active?.id ?? "";
  const [book, setBook] = useState<Book | null>(null);
  const [closed, setClosed] = useState(false);
  const state = useStore(shelf, EMPTY);
  const reading = state.books[id] ?? newReading();
  const [panel, setPanel] = useState(false);
  const [color, setColor] = useState<string>(COLORS[0]);
  const page = useRef<HTMLElement>(null);
  const goal = useRef<number | null>(null);

  const chapter = Math.min(reading.chapter, (book?.chapters.length ?? 1) - 1);
  const current = book?.chapters[chapter];
  const sizes = book?.chapters.map((c) => c.text.length + c.blocks.length * 20) ?? [];

  const update = useCallback(
    (change: (now: Reading) => Partial<Reading>) =>
      shelf.set((all) => {
        const now = all.books[id] ?? newReading();
        return { ...all, books: { ...all.books, [id]: { ...now, ...change(now) } } };
      }),
    [id],
  );

  const load = useCallback(async () => {
    if (!stored || !id) return;
    const made = read<Book>(await job.go([{ name: stored.name, blob: new Blob([stored.bytes]) }]));
    if (!made) return;
    const detail = (label: string) => made.details.find(([name]) => name === label)?.[1] ?? "";
    goal.current = shelf.get().books[id]?.at ?? 0;
    setBook(made);
    const cover = shelf.get().books[id]?.cover || (await thumbnail(made.cover));
    update(() => ({ title: detail("Title") || stored.name, author: detail("Author"), cover }));
  }, [stored, id, job.go, update]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  // Back to where this chapter was left.
  useEffect(() => {
    const el = page.current;
    if (!el || !current) return;
    el.scrollTop = (goal.current ?? 0) * Math.max(0, el.scrollHeight - el.clientHeight);
    goal.current = null;
  }, [current, closed]);

  const add = async ([next]: Picked[]) => {
    if (!next) return;
    if (next.blob.size > 200 * 1024 ** 2) return toast("That book is over 200 MB.");
    const bytes = new Uint8Array(await next.blob.arrayBuffer());
    setClosed(false);
    await openAsNew("book", next.name, { name: next.name, bytes } satisfies Stored);
  };
  useDrops("epub-reader", onBench, (files) => void add(files));

  const go = (to: number, at = 0) => {
    if (!book || to < 0 || to >= book.chapters.length) return;
    goal.current = at;
    update(() => ({ chapter: to, at, progress: progressOf(sizes, to, at) }));
    if (to === chapter && page.current) page.current.scrollTop = at * Math.max(0, page.current.scrollHeight - page.current.clientHeight);
  };
  const scrolled = () => {
    const el = page.current;
    if (!el) return;
    const room = el.scrollHeight - el.clientHeight;
    const at = room > 0 ? el.scrollTop / room : 1;
    if (Math.abs(at - reading.at) > 0.01) update(() => ({ at, progress: progressOf(sizes, chapter, at) }));
  };

  if (closed || !stored)
    return (
      <div className="view er">
        <Library
          onOpen={(next) => {
            setClosed(false);
            if (next !== id) void openFile("book", next);
          }}
          onFiles={(files) => void add(files)}
        />
      </div>
    );

  const here = reading.bookmarks.find((b) => b.chapter === chapter && Math.abs(b.at - reading.at) < 0.05);
  const highlight = () => {
    const marks = page.current ? selected(page.current, chapter, color) : [];
    if (!marks.length) return toast("Select some words first.");
    update((now) => ({ highlights: marks.reduce(addMark, now.highlights) }));
    window.getSelection()?.removeAllRanges();
  };
  const look = state.look;
  const save = (kind: "text" | "markdown", ending: string) =>
    downloadText(book!.chapters.map((c) => c[kind]).join("\n\n"), `${stored.name.replace(/\.[^.]+$/, "")}.${ending}`);

  return (
    <div className="view er">
      <div className="er-bar">
        <Button icon={ArrowLeft} onClick={() => setClosed(true)}>
          Library
        </Button>
        <h2 className="er-heading er-name">{reading.title || stored.name}</h2>
        <Select className="input" aria-label="Page color" value={look.theme} onChange={(e) => shelf.set((all) => ({ ...all, look: { ...all.look, theme: e.target.value as typeof look.theme } }))}>
          {THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {theme[0]!.toUpperCase() + theme.slice(1)}
            </option>
          ))}
        </Select>
        <Select className="input" aria-label="Typeface" value={look.font} onChange={(e) => shelf.set((all) => ({ ...all, look: { ...all.look, font: e.target.value as typeof look.font } }))}>
          <option value="serif">Serif</option>
          <option value="sans">Sans</option>
        </Select>
        <IconButton label="Smaller text" icon={Minus} disabled={look.size <= 14} onClick={() => shelf.set((all) => ({ ...all, look: { ...all.look, size: all.look.size - 2 } }))} />
        <IconButton label="Larger text" icon={Plus} disabled={look.size >= 28} onClick={() => shelf.set((all) => ({ ...all, look: { ...all.look, size: all.look.size + 2 } }))} />
      </div>
      <Status job={job} />
      {book && current && (
        <>
          <div className="er-bar">
            <IconButton label="Previous chapter" icon={ChevronLeft} disabled={!chapter} onClick={() => go(chapter - 1)} />
            <Select className="input er-chapter" aria-label="Chapter" value={chapter} onChange={(e) => go(Number(e.target.value))}>
              {book.chapters.map((c, i) => (
                <option key={i} value={i}>
                  {c.title}
                </option>
              ))}
            </Select>
            <IconButton label="Next chapter" icon={ChevronRight} disabled={chapter === book.chapters.length - 1} onClick={() => go(chapter + 1)} />
            <Button
              icon={here ? BookmarkCheck : Bookmark}
              aria-pressed={!!here}
              onClick={() => update((now) => ({ bookmarks: here ? now.bookmarks.filter((b) => b.chapter !== here.chapter || b.at !== here.at) : [...now.bookmarks, { chapter, at: now.at }] }))}
            >
              Bookmark
            </Button>
            <Button icon={Highlighter} onMouseDown={(e) => e.preventDefault()} onClick={highlight}>
              Highlight
            </Button>
            <Select className="input" aria-label="Highlight color" value={color} onChange={(e) => setColor(e.target.value)}>
              {COLORS.map((c) => (
                <option key={c} value={c}>
                  {c[0]!.toUpperCase() + c.slice(1)}
                </option>
              ))}
            </Select>
            <Button icon={List} aria-expanded={panel} onClick={() => setPanel(!panel)}>
              Saved ({reading.bookmarks.length + reading.highlights.length})
            </Button>
          </div>
          {panel && (
            <section className="er-saved" aria-label="Bookmarks and highlights">
              {!reading.bookmarks.length && !reading.highlights.length && <p className="caption">Nothing saved yet. Bookmark a place, or select words and press Highlight.</p>}
              <ul>
                {reading.bookmarks.map((b, i) => (
                  <li key={`b${i}`}>
                    <button type="button" onClick={() => go(b.chapter, b.at)}>
                      <Bookmark aria-hidden /> {book.chapters[b.chapter]?.title}, {Math.round(b.at * 100)}%
                    </button>
                    <IconButton label="Remove bookmark" icon={Trash2} onClick={() => update((now) => ({ bookmarks: now.bookmarks.filter((_, n) => n !== i) }))} />
                  </li>
                ))}
                {reading.highlights.map((h, i) => (
                  <li key={`h${i}`}>
                    <button type="button" onClick={() => go(h.chapter)}>
                      <mark data-color={h.color}>{h.text.slice(0, 160)}</mark>
                      <span className="caption">{book.chapters[h.chapter]?.title}</span>
                    </button>
                    <Input
                      aria-label={`Note on ${h.text.slice(0, 40)}`}
                      placeholder="Note"
                      value={h.note}
                      onChange={(e) => update((now) => ({ highlights: now.highlights.map((m, n) => (n === i ? { ...m, note: e.target.value } : m)) }))}
                    />
                    <IconButton label="Remove highlight" icon={Trash2} onClick={() => update((now) => ({ highlights: now.highlights.filter((_, n) => n !== i) }))} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <article
            key={chapter}
            ref={page}
            className="er-page"
            data-theme-page={look.theme}
            data-font={look.font}
            style={{ "--er-size": `${look.size}px` } as CSSProperties}
            tabIndex={0}
            aria-label={current.title}
            onScroll={scrolled}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") go(chapter + 1);
              else if (e.key === "ArrowLeft") go(chapter - 1);
            }}
          >
            <div className="er-column">
              {current.blocks.slice(0, 3000).map((block, i) => (
                <Part key={i} block={block} index={i} marks={reading.highlights.filter((h) => h.chapter === chapter && h.block === i)} />
              ))}
            </div>
          </article>
          <div className="er-bar">
            <progress className="er-progress" value={reading.progress} aria-label="Read so far" />
            <span className="caption">{Math.round(reading.progress * 100)}%</span>
            <span className="grow" />
            <Button variant="ghost" icon={Download} onClick={() => save("text", "txt")}>
              Text
            </Button>
            <Button variant="ghost" icon={Download} onClick={() => save("markdown", "md")}>
              Markdown
            </Button>
          </div>
          <details>
            <summary>About this book</summary>
            <dl className="view-facts">
              {book.details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
    </div>
  );
}
