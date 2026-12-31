"use client";
import { Bookmark, Download, RotateCcw, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { atOfOffset, defaultLook, FONTS, LEADING, MARGINS, SIZE, THEMES, type Look, type Reading } from "@/bridge/books";
import { Button, IconButton } from "@/visual/components/controls";
import { Slider } from "@/visual/components/ui/slider";
import { Switch } from "@/visual/components/ui/switch";
import { Textarea } from "@/visual/components/ui/textarea";
import type { Book } from "./types";

const title = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** A panel over the page: a sheet from the bottom on a phone, a card or side panel on a desktop. */
export function Sheet({ kind, label, onClose, children }: { kind: "look" | "contents" | "note"; label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const [first, last] = [all[0], all[all.length - 1]];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="rd-layer" data-kind={kind} onKeyDown={keys}>
      <div className="rd-backdrop" onClick={onClose} aria-hidden />
      <div className="rd-sheet" role="dialog" aria-modal="true" aria-label={label} ref={box}>
        <div className="rd-grab" aria-hidden />
        <header className="rd-sheet-head">
          <h2>{label}</h2>
          <IconButton label="Close" icon={X} onClick={onClose} data-first={kind === "look" ? "" : undefined} />
        </header>
        <div className="rd-sheet-body">{children}</div>
      </div>
    </div>
  );
}

function Segment<T extends string>({ label, value, options, onChange, render }: { label: string; value: T; options: readonly T[]; onChange: (next: T) => void; render?: (option: T) => ReactNode }) {
  return (
    <div className="rd-segment" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={value === option} data-option={option} onClick={() => onChange(option)}>
          {render ? render(option) : title(option)}
        </button>
      ))}
    </div>
  );
}

const Row = ({ label, children, value }: { label: string; children: ReactNode; value?: string }) => (
  <div className="rd-row">
    <div className="rd-row-head">
      <span>{label}</span>
      {value && <span className="rd-value">{value}</span>}
    </div>
    {children}
  </div>
);

export function LookSheet({ look, onLook, onClose }: { look: Look; onLook: (change: Partial<Look>) => void; onClose: () => void }) {
  return (
    <Sheet kind="look" label="Appearance" onClose={onClose}>
      <Row label="Theme">
        <div className="rd-themes" role="group" aria-label="Theme">
          {THEMES.map((theme) => (
            <button key={theme} type="button" className="rd-theme" data-swatch={theme} aria-pressed={look.theme === theme} onClick={() => onLook({ theme })}>
              <span aria-hidden>Aa</span>
              <small>{title(theme)}</small>
            </button>
          ))}
        </div>
      </Row>
      <Row label="Text size" value={`${look.size}`}>
        <div className="rd-slide">
          <span className="rd-a rd-a-small" aria-hidden>
            A
          </span>
          <Slider aria-label="Text size" min={SIZE.min} max={SIZE.max} step={1} value={look.size} onValueChange={(size) => onLook({ size })} />
          <span className="rd-a rd-a-large" aria-hidden>
            A
          </span>
        </div>
      </Row>
      <Row label="Typeface">
        <Segment label="Typeface" value={look.font} options={FONTS} onChange={(font) => onLook({ font })} render={(f) => <span data-face={f}>{f === "book" ? "Book" : title(f)}</span>} />
      </Row>
      <Row label="Line spacing" value={look.leading.toFixed(2)}>
        <div className="rd-slide">
          <span className="rd-lines rd-lines-tight" aria-hidden />
          <Slider aria-label="Line spacing" min={LEADING.min} max={LEADING.max} step={LEADING.step} value={look.leading} onValueChange={(leading) => onLook({ leading: Math.round(leading * 100) / 100 })} />
          <span className="rd-lines rd-lines-loose" aria-hidden />
        </div>
      </Row>
      <Row label="Margins">
        <Segment label="Margins" value={look.margins} options={MARGINS} onChange={(margins) => onLook({ margins })} />
      </Row>
      <Row label="Layout">
        <Segment label="Layout" value={look.mode} options={["paged", "scroll"] as const} onChange={(mode) => onLook({ mode })} render={(m) => (m === "paged" ? "Pages" : "Scroll")} />
      </Row>
      <label className="rd-switch">
        <span>Justify text</span>
        <Switch checked={look.justify} onCheckedChange={(justify) => onLook({ justify })} aria-label="Justify text" />
      </label>
      <div className="rd-foot">
        <Button variant="ghost" icon={RotateCcw} onClick={() => onLook(defaultLook())}>
          Reset
        </Button>
      </div>
    </Sheet>
  );
}

type Tab = "contents" | "notes" | "search" | "about";
const TABS: [Tab, string][] = [
  ["contents", "Contents"],
  ["notes", "Notes"],
  ["search", "Search"],
  ["about", "About"],
];

export function ContentsSheet({
  book,
  chapter,
  reading,
  tab,
  onTab,
  onGo,
  onReading,
  onSave,
  onClose,
}: {
  book: Book;
  chapter: number;
  reading: Reading;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onGo: (chapter: number, at?: number) => void;
  onReading: (change: (now: Reading) => Partial<Reading>) => void;
  onSave: (kind: "text" | "markdown") => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    here.current?.scrollIntoView({ block: "center" });
  }, [tab]);
  const found = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    const hits: { chapter: number; at: number; before: string; word: string; after: string }[] = [];
    for (let c = 0; c < book.chapters.length && hits.length < 120; c++) {
      const text = book.chapters[c]!.text;
      const lower = text.toLowerCase();
      let from = 0;
      for (let n = 0; n < 12 && hits.length < 120; n++) {
        const i = lower.indexOf(needle, from);
        if (i < 0) break;
        hits.push({ chapter: c, at: atOfOffset(i, text.length), before: text.slice(Math.max(0, i - 36), i), word: text.slice(i, i + needle.length), after: text.slice(i + needle.length, i + needle.length + 56) });
        from = i + needle.length;
      }
    }
    return hits;
  }, [query, book]);
  const count = reading.bookmarks.length + reading.highlights.length;
  const go = (c: number, at = 0) => {
    onGo(c, at);
    onClose();
  };
  return (
    <Sheet kind="contents" label={book.details.find(([k]) => k === "Title")?.[1] || "Book"} onClose={onClose}>
      <div className="rd-tabs" role="tablist" aria-label="Book">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" id={`rd-tab-${id}`} aria-selected={tab === id} aria-controls="rd-tabpanel" tabIndex={tab === id ? 0 : -1} data-first={tab === id && tab !== "search" ? "" : undefined} onClick={() => onTab(id)}>
            {name}
            {id === "notes" && count > 0 && <span className="rd-count">{count}</span>}
          </button>
        ))}
      </div>
      <div id="rd-tabpanel" role="tabpanel" aria-labelledby={`rd-tab-${tab}`} className="rd-panel">
        {tab === "contents" && (
          <ol className="rd-toc">
            {book.chapters.map((c, i) => (
              <li key={i}>
                <button type="button" ref={i === chapter ? here : undefined} aria-current={i === chapter ? "location" : undefined} onClick={() => go(i)}>
                  {c.title || `Section ${i + 1}`}
                </button>
              </li>
            ))}
          </ol>
        )}
        {tab === "notes" && (
          <>
            {!count && <p className="rd-empty">Nothing saved yet. Select words to highlight them, or use the bookmark button.</p>}
            <ul className="rd-notes">
              {reading.bookmarks.map((b, i) => (
                <li key={`b${i}`}>
                  <button type="button" className="rd-note-go" onClick={() => go(b.chapter, b.at)}>
                    <Bookmark aria-hidden />
                    <span>
                      {book.chapters[b.chapter]?.title}
                      <small>{Math.round(b.at * 100)}% through the chapter</small>
                    </span>
                  </button>
                  <IconButton label="Remove bookmark" icon={Trash2} onClick={() => onReading((now) => ({ bookmarks: now.bookmarks.filter((_, n) => n !== i) }))} />
                </li>
              ))}
              {reading.highlights.map((h, i) => (
                <li key={`h${i}`}>
                  <button type="button" className="rd-note-go" onClick={() => go(h.chapter, atOfOffset(h.block, Math.max(1, book.chapters[h.chapter]?.blocks.length ?? 1)))}>
                    <mark data-color={h.color}>{h.text.slice(0, 180)}</mark>
                    <small>{book.chapters[h.chapter]?.title}</small>
                  </button>
                  <IconButton label="Remove highlight" icon={Trash2} onClick={() => onReading((now) => ({ highlights: now.highlights.filter((_, n) => n !== i) }))} />
                  <Textarea
                    rows={1}
                    aria-label={`Note on ${h.text.slice(0, 40)}`}
                    placeholder="Add a note"
                    value={h.note}
                    onChange={(e) => onReading((now) => ({ highlights: now.highlights.map((m, n) => (n === i ? { ...m, note: e.target.value } : m)) }))}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
        {tab === "search" && (
          <>
            <label className="rd-search">
              <Search aria-hidden />
              <input type="search" enterKeyHint="search" placeholder="Search this book" aria-label="Search this book" value={query} onChange={(e) => setQuery(e.target.value)} data-first={tab === "search" ? "" : undefined} />
            </label>
            {query.trim().length >= 2 && (
              <p className="rd-empty" role="status">
                {found.length ? `${found.length >= 120 ? "120+" : found.length} results` : "Nothing found."}
              </p>
            )}
            <ul className="rd-hits">
              {found.map((hit, i) => (
                <li key={i}>
                  <button type="button" onClick={() => go(hit.chapter, hit.at)}>
                    <small>{book.chapters[hit.chapter]?.title}</small>
                    <span>
                      …{hit.before}
                      <mark data-color="yellow">{hit.word}</mark>
                      {hit.after}…
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {tab === "about" && (
          <>
            <dl className="rd-facts">
              {book.details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="rd-foot">
              <Button icon={Download} onClick={() => onSave("text")}>
                Save as text
              </Button>
              <Button icon={Download} onClick={() => onSave("markdown")}>
                Save as Markdown
              </Button>
            </div>
            <details className="rd-keys">
              <summary>Keyboard shortcuts</summary>
              <dl>
                {SHORTCUTS.map(([keys, what]) => (
                  <div key={what}>
                    <dt>{keys}</dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </>
        )}
      </div>
    </Sheet>
  );
}

export const SHORTCUTS: [string, string][] = [
  ["← →, Space, Page Up/Down", "Turn the page"],
  ["[  ]", "Previous or next chapter"],
  ["C", "Contents"],
  ["A", "Appearance"],
  ["B", "Bookmark this page"],
  ["/", "Search the book"],
  ["+  −", "Larger or smaller text"],
  ["M", "Show or hide the controls"],
  ["Esc", "Close a panel, then the controls"],
];

export function NoteSheet({ text, note, onSave, onRemove, onClose }: { text: string; note: string; onSave: (note: string) => void; onRemove: () => void; onClose: () => void }) {
  const [value, setValue] = useState(note);
  return (
    <Sheet kind="note" label="Note" onClose={onClose}>
      <blockquote className="rd-quote">{text.slice(0, 220)}</blockquote>
      <Textarea rows={4} aria-label="Note" placeholder="Write a note" value={value} onChange={(e) => setValue(e.target.value)} data-first="" />
      <div className="rd-foot">
        <Button variant="ghost" icon={Trash2} onClick={onRemove}>
          Remove highlight
        </Button>
        <span className="grow" />
        <Button
          variant="default"
          onClick={() => {
            onSave(value);
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}
