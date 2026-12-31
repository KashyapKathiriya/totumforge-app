"use client";
import { ArrowLeft, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Copy, List, MessageSquareText, Trash2, TypeOutline } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { addMark, atOfPage, COLORS, minutesLeft, pageOf, placeAt, progressOf, type Look, type Reading } from "@/bridge/books";
import { IconButton } from "@/visual/components/controls";
import { toast } from "@/visual/lib/ui";
import { Part, selected } from "./book-page";
import { ContentsSheet, LookSheet, NoteSheet } from "./sheets";
import type { Book } from "./types";
import "./reader.css";

export interface ReaderProps {
  book: Book;
  title: string;
  chapter: number;
  reading: Reading;
  look: Look;
  onPlace: (chapter: number, at: number) => void;
  onLook: (change: Partial<Look>) => void;
  onReading: (change: (now: Reading) => Partial<Reading>) => void;
  onSave: (kind: "text" | "markdown") => void;
  onClose: () => void;
}

const MARGIN = { narrow: { share: 0.035, least: 14, line: 46 }, normal: { share: 0.07, least: 24, line: 36 }, wide: { share: 0.12, least: 36, line: 30 } } as const;
const SPREAD_FROM = 960;
const THEME_COLOR = { paper: "#fbf8f1", sepia: "#f4ecd8", night: "#121316", black: "#000000" } as const;

interface Geometry {
  columns: number;
  width: number;
  gap: number;
  height: number;
}
interface Floating {
  x: number;
  y: number;
  /** An existing highlight, when the menu is for one. */
  at?: { block: number; start: number };
}

const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const quiet = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** The book, full screen: the page and nothing else until a tap asks for more. */
export function Reader({ book, title, chapter, reading, look, onPlace, onLook, onReading, onSave, onClose }: ReaderProps) {
  const current = book.chapters[chapter]!;
  const last = book.chapters.length - 1;
  const sizes = useMemo(() => book.chapters.map((c) => c.text.length + c.blocks.length * 20), [book]);

  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** How far into the chapter, 0 to 1. The one place that knows, whatever the layout. */
  const at = useRef(reading.at);
  /** Where to go when the chapter next lays out; null keeps the current place. */
  const goal = useRef<number | null>(reading.at);
  const save = useRef<{ chapter: number; at: number; timer?: number } | null>(null);

  const paged = look.mode === "paged";
  const [chrome, setChrome] = useState(true);
  const [sheet, setSheet] = useState<null | "look" | "contents" | "note">(null);
  const [tab, setTab] = useState<"contents" | "notes" | "search" | "about">("contents");
  const [geo, setGeo] = useState<Geometry | null>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);
  const [place, setPlace] = useState(reading.at);
  const [floating, setFloating] = useState<Floating | null>(null);
  const [noting, setNoting] = useState<{ block: number; start: number } | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const progress = progressOf(sizes, chapter, place);
  const open = (name: "look" | "contents") => {
    setFloating(null);
    setSheet(name);
    setChrome(false);
  };

  /* ---- Keeping the place ---- */
  const flush = useCallback(() => {
    const s = save.current;
    if (!s) return;
    window.clearTimeout(s.timer);
    save.current = null;
    onPlace(s.chapter, s.at);
  }, [onPlace]);
  const remember = useCallback(
    (to: number, where: number, now = false) => {
      at.current = where;
      setPlace(where);
      window.clearTimeout(save.current?.timer);
      save.current = { chapter: to, at: where };
      if (now) flush();
      else save.current.timer = window.setTimeout(flush, 400);
    },
    [flush],
  );
  useEffect(() => {
    const out = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", out);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", out);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  /* ---- The room around the book ---- */
  useEffect(() => {
    document.documentElement.classList.add("rd-open");
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const was = meta?.content;
    const color = look.theme === "auto" ? getComputedStyle(root.current!).backgroundColor : THEME_COLOR[look.theme];
    if (meta) meta.content = color;
    return () => {
      document.documentElement.classList.remove("rd-open");
      if (meta && was !== undefined) meta.content = was;
    };
  }, [look.theme]);

  // The back button of a phone closes the book, not the page behind it.
  const token = useRef("");
  useEffect(() => {
    token.current ||= Math.random().toString(36).slice(2);
    if (history.state?.reader !== token.current) history.pushState({ ...(history.state ?? {}), reader: token.current }, "");
    const back = () => onClose();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [onClose]);
  const leave = () => (history.state?.reader === token.current ? history.back() : onClose());

  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!chrome) return;
    const timer = window.setTimeout(() => !sheet && setChrome(false), 3200);
    return () => window.clearTimeout(timer);
  }, [chrome, sheet]);

  /* ---- Cutting the chapter into pages ---- */
  const measure = useCallback(() => {
    const box = stage.current;
    if (!box || !paged) return;
    const css = getComputedStyle(box);
    const room = { w: box.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), h: box.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) };
    const m = MARGIN[look.margins];
    const side = Math.max(m.least, Math.min(room.w * m.share, 160));
    const avail = Math.max(120, room.w - side * 2);
    const gap = Math.round(Math.max(36, look.size * 2));
    const columns = box.clientWidth >= SPREAD_FROM ? 2 : 1;
    const width = Math.floor(Math.min((avail - (columns - 1) * gap) / columns, m.line * look.size));
    const line = look.size * look.leading;
    const height = Math.max(line * 4, Math.floor(room.h / line) * line);
    setGeo((was) => (was && was.columns === columns && was.width === width && was.gap === gap && was.height === height ? was : { columns, width, gap, height }));
  }, [paged, look.margins, look.size, look.leading]);
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [measure]);

  const shift = useCallback((to: number, animate: boolean, extra = 0) => {
    const el = flow.current;
    const g = view.current;
    if (!el || !g) return;
    el.style.transition = animate && !quiet() ? "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    el.style.transform = `translate3d(${-to * g.clientWidth - to * (parseFloat(el.dataset.gap ?? "0") || 0) + extra}px, 0, 0)`;
  }, []);

  // After any change to the layout: count the pages again and stay on the same words.
  const lay = useCallback(() => {
    const el = flow.current;
    const g = view.current;
    if (!el || !g || !geo) return;
    const one = geo.width + geo.gap;
    const total = Math.max(1, Math.round((el.scrollWidth + geo.gap) / one));
    const count = Math.max(1, Math.ceil(total / geo.columns));
    const target = goal.current ?? at.current;
    goal.current = null;
    const now = pageOf(target, count);
    setPages(count);
    setPage(now);
    shift(now, false);
  }, [geo, shift]);
  useLayoutEffect(() => {
    if (paged) lay();
  }, [paged, lay, chapter, reading.highlights.length, look.font, look.justify]);
  useEffect(() => {
    if (paged) void document.fonts?.ready.then(lay);
  }, [paged, lay, chapter, look.font]);
  useEffect(() => {
    if (paged) shift(page, true);
  }, [page, paged, shift]);

  // Scrolling mode: back to the place, and keep it as the page moves.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (paged || !el) return;
    const target = goal.current ?? at.current;
    goal.current = null;
    el.scrollTop = target * Math.max(0, el.scrollHeight - el.clientHeight);
  }, [paged, chapter, look.size, look.leading, look.margins, look.font]);
  const scrolled = () => {
    const el = scroller.current;
    if (!el) return;
    const room = el.scrollHeight - el.clientHeight;
    const now = room > 0 ? Math.min(1, el.scrollTop / room) : 1;
    if (Math.abs(now - at.current) < 0.002) return;
    if (Math.abs(now - at.current) > 0.004) setChrome(false);
    remember(chapter, now);
  };

  /* ---- Moving ---- */
  const go = useCallback(
    (to: number, where = 0) => {
      if (to < 0 || to > last) return;
      setFloating(null);
      goal.current = where;
      if (to === chapter) {
        at.current = where;
        if (paged) {
          const now = pageOf(where, pages);
          setPage(now);
          remember(to, atOfPage(now, pages), true);
        } else {
          const el = scroller.current;
          if (el) el.scrollTop = where * Math.max(0, el.scrollHeight - el.clientHeight);
          remember(to, where, true);
        }
        return;
      }
      at.current = where;
      setPlace(where);
      save.current = { chapter: to, at: where };
      flush();
    },
    [chapter, flush, last, pages, paged, remember],
  );
  const turn = useCallback(
    (by: 1 | -1) => {
      setFloating(null);
      window.getSelection()?.removeAllRanges();
      if (!paged) {
        const el = scroller.current;
        if (el) el.scrollBy({ top: by * el.clientHeight * 0.88, behavior: quiet() ? "auto" : "smooth" });
        return;
      }
      const next = page + by;
      if (next < 0) return chapter > 0 ? go(chapter - 1, 1) : shift(page, true);
      if (next >= pages) return chapter < last ? go(chapter + 1, 0) : shift(page, true);
      setPage(next);
      remember(chapter, atOfPage(next, pages), true);
    },
    [chapter, go, last, page, pages, paged, remember, shift],
  );

  /* ---- Fingers, taps and the mouse ---- */
  const drag = useRef<{ x: number; y: number; t: number; live: boolean; touch: boolean; dx: number } | null>(null);
  const down = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, live: false, touch: e.pointerType !== "mouse", dx: 0 };
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.live && paged && d.touch && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4 && window.getSelection()?.isCollapsed !== false) {
      d.live = true;
      stage.current?.setPointerCapture(e.pointerId);
      setChrome(false);
    }
    if (!d.live) return;
    const edge = (dx > 0 && page === 0 && chapter === 0) || (dx < 0 && page === pages - 1 && chapter === last);
    d.dx = edge ? dx / 4 : dx;
    shift(page, false, d.dx);
  };
  const up = (e: ReactPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (d.live) {
      const fast = Math.abs(d.dx) / Math.max(1, e.timeStamp - d.t) > 0.45;
      if (Math.abs(d.dx) > (stage.current?.clientWidth ?? 400) * 0.18 || fast) turn(d.dx < 0 ? 1 : -1);
      else shift(page, true);
      return;
    }
    if (Math.hypot(dx, dy) > 8) return;
    const target = e.target as HTMLElement;
    if (target.closest("a, button, input, textarea")) return;
    const mark = target.closest<HTMLElement>("mark");
    if (mark && flow.current?.contains(mark)) return openMark(mark);
    if (window.getSelection() && !window.getSelection()!.isCollapsed) return;
    if (floating) return setFloating(null);
    if (sheet) return;
    const share = (e.clientX - (stage.current?.getBoundingClientRect().left ?? 0)) / (stage.current?.clientWidth || 1);
    if (paged && share < 0.28) turn(-1);
    else if (paged && share > 0.72) turn(1);
    else if (d.touch) setChrome((on) => !on);
    if (!d.touch || (paged && (share < 0.28 || share > 0.72))) setChrome(false);
  };

  // A mouse near the top or bottom edge brings the controls.
  const hover = useRef<number>(0);
  const mouse = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse" || sheet) return;
    const h = root.current?.clientHeight ?? 0;
    const near = e.clientY < 72 || e.clientY > h - 96;
    window.clearTimeout(hover.current);
    if (near) setChrome(true);
    else if (chrome) hover.current = window.setTimeout(() => setChrome(false), 900);
  };

  /* ---- Highlights ---- */
  const addHighlight = (color: string) => {
    const marks = stage.current ? selected(stage.current, chapter, color) : [];
    if (!marks.length) return null;
    onReading((now) => ({ highlights: marks.reduce(addMark, now.highlights) }));
    window.getSelection()?.removeAllRanges();
    setFloating(null);
    return marks[0]!;
  };
  const openMark = (el: HTMLElement) => {
    const [block, start] = (el.dataset.at ?? "").split(":").map(Number);
    const r = el.getBoundingClientRect();
    setFloating({ x: r.left + r.width / 2, y: coarse() ? r.bottom + 10 : r.top - 10, at: { block: block!, start: start! } });
  };
  const mine = floating?.at ? reading.highlights.find((h) => h.chapter === chapter && h.block === floating.at!.block && h.start === floating.at!.start) : undefined;

  useEffect(() => {
    let timer = 0;
    const check = () => {
      const s = window.getSelection();
      const el = flow.current ?? scroller.current;
      if (!s || s.isCollapsed || !s.rangeCount || !el || !el.contains(s.getRangeAt(0).commonAncestorContainer)) return setFloating((f) => (f?.at ? f : null));
      const r = s.getRangeAt(0).getBoundingClientRect();
      setChrome(false);
      setFloating({ x: r.left + r.width / 2, y: coarse() ? r.bottom + 14 : r.top - 10 });
    };
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(check, 140);
    };
    document.addEventListener("selectionchange", soon);
    return () => {
      document.removeEventListener("selectionchange", soon);
      window.clearTimeout(timer);
    };
  }, []);

  /* ---- Keys ---- */
  const bookmarkHere = useMemo(
    () => reading.bookmarks.find((b) => b.chapter === chapter && (paged ? pageOf(b.at, pages) === page : Math.abs(b.at - place) < 0.02)),
    [reading.bookmarks, chapter, paged, pages, page, place],
  );
  const mark = () =>
    onReading((now) => ({ bookmarks: bookmarkHere ? now.bookmarks.filter((b) => b !== bookmarkHere) : [...now.bookmarks, { chapter, at: paged ? atOfPage(page, pages) : place }] }));
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") {
      if (sheet) return; // The panel closes itself.
      if (floating) setFloating(null);
      else if (window.getSelection() && !window.getSelection()!.isCollapsed) window.getSelection()!.removeAllRanges();
      else if (chrome) setChrome(false);
      else leave();
      return;
    }
    if (sheet || typing(e.target)) return;
    // Inside the book, these keys are the book's and not the site's.
    const stop = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    switch (e.key) {
      case "ArrowRight":
        stop();
        return paged ? turn(1) : go(chapter + 1);
      case "ArrowLeft":
        stop();
        return paged ? turn(-1) : go(chapter - 1);
      case "PageDown":
      case " ":
        if (!paged && !e.shiftKey) return;
        stop();
        return turn(e.shiftKey ? -1 : 1);
      case "PageUp":
        if (!paged) return;
        stop();
        return turn(-1);
      case "]":
        return go(chapter + 1);
      case "[":
        return go(chapter - 1);
      case "c":
      case "C":
        stop();
        setTab("contents");
        return open("contents");
      case "a":
      case "A":
        stop();
        return open("look");
      case "/":
        stop();
        setTab("search");
        return open("contents");
      case "b":
      case "B":
        stop();
        mark();
        return toast(bookmarkHere ? "Bookmark removed" : "Bookmarked");
      case "m":
      case "M":
        stop();
        return setChrome((on) => !on);
      case "+":
      case "=":
        stop();
        return onLook({ size: Math.min(32, look.size + 1) });
      case "-":
      case "_":
        stop();
        return onLook({ size: Math.max(14, look.size - 1) });
      case "Tab":
        if (!chrome) {
          stop();
          setChrome(true);
          requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(".rd-top button")?.focus());
        }
    }
  };
  useEffect(() => {
    keys.current = onKey;
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, []);

  const minutes = minutesLeft(current.text.length, place);
  const label = paged ? `${page + 1} of ${pages}` : `${Math.round(progress * 100)}%`;
  const scrubbed = scrub ?? progress;
  const scrubTo = (value: number) => {
    const { chapter: c, at: a } = placeAt(sizes, value);
    setScrub(null);
    go(c, a);
  };
  const where = scrub === null ? null : book.chapters[placeAt(sizes, scrub).chapter];

  const view$ = (
    <div ref={root} className="rd" data-theme={look.theme} data-font={look.font} data-mode={look.mode} data-chrome={chrome && !sheet ? "on" : "off"} data-justify={look.justify || undefined} onPointerMove={mouse}>
      <div
        className="rd-stage"
        ref={stage}
        tabIndex={-1}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          shift(page, true);
        }}
        style={{ "--rd-size": `${look.size}px`, "--rd-leading": look.leading } as React.CSSProperties}
      >
        {paged ? (
          <div className="rd-view" ref={view} style={geo ? { width: geo.columns * geo.width + (geo.columns - 1) * geo.gap, height: geo.height } : { visibility: "hidden" }}>
            <article
              key={`page-${chapter}`}
              ref={flow}
              className="rd-flow"
              aria-label={current.title}
              lang="en"
              data-gap={geo?.gap}
              onLoadCapture={lay}
              style={geo ? { width: geo.columns * geo.width + (geo.columns - 1) * geo.gap, height: geo.height, columnCount: geo.columns, columnGap: geo.gap } : undefined}
            >
              {current.blocks.slice(0, 3000).map((block, i) => (
                <Part key={i} block={block} index={i} marks={reading.highlights.filter((h) => h.chapter === chapter && h.block === i)} />
              ))}
            </article>
          </div>
        ) : (
          <div className="rd-scroll" ref={scroller} onScroll={scrolled} tabIndex={0} aria-label="Page">
            <article key={`scroll-${chapter}`} ref={flow} className="rd-flow rd-flow-scroll" aria-label={current.title} lang="en" data-margins={look.margins}>
              {current.blocks.slice(0, 3000).map((block, i) => (
                <Part key={i} block={block} index={i} marks={reading.highlights.filter((h) => h.chapter === chapter && h.block === i)} />
              ))}
              {chapter < last && (
                <button type="button" className="rd-next" onClick={() => go(chapter + 1)}>
                  <small>Next chapter</small>
                  {book.chapters[chapter + 1]?.title}
                  <ChevronRight aria-hidden />
                </button>
              )}
            </article>
          </div>
        )}
        {bookmarkHere && <Bookmark className="rd-ribbon" aria-label="Bookmarked" role="img" />}
      </div>

      <div className="rd-foot-line" aria-hidden={chrome && !sheet}>
        <span className="rd-foot-chapter">{current.title}</span>
        <span>{label}</span>
      </div>
      <div className="rd-hair" aria-hidden>
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <header className="rd-top" inert={!chrome || !!sheet}>
        <IconButton label="Library" icon={ArrowLeft} onClick={leave} />
        <div className="rd-titles">
          <strong>{title}</strong>
          <span>{current.title}</span>
        </div>
        <IconButton
          label="Contents"
          icon={List}
          onClick={() => {
            setTab("contents");
            open("contents");
          }}
        />
        <IconButton label="Appearance" icon={TypeOutline} onClick={() => open("look")} />
        <IconButton label="Bookmark" icon={bookmarkHere ? BookmarkCheck : Bookmark} aria-pressed={!!bookmarkHere} onClick={mark} />
      </header>
      <footer className="rd-bottom" inert={!chrome || !!sheet}>
        <div className="rd-where">
          <span>{where?.title ?? current.title}</span>
          <span>{scrub === null ? `${label} · ${minutes < 1 ? "Under a minute" : `${minutes} min`} left` : `${Math.round(scrub * 100)}%`}</span>
        </div>
        <div className="rd-scrubber">
          <IconButton label="Previous chapter" icon={ChevronLeft} disabled={!chapter} onClick={() => go(chapter - 1)} />
          <input
            type="range"
            className="rd-scrub"
            aria-label="Position in book"
            aria-valuetext={`${Math.round(scrubbed * 100)} percent`}
            min={0}
            max={1000}
            value={Math.round(scrubbed * 1000)}
            style={{ "--fill": `${scrubbed * 100}%` } as React.CSSProperties}
            onChange={(e) => setScrub(Number(e.target.value) / 1000)}
            onPointerUp={(e) => scrubTo(Number((e.target as HTMLInputElement).value) / 1000)}
            onKeyUp={(e) => scrub !== null && scrubTo(Number((e.target as HTMLInputElement).value) / 1000)}
            onBlur={() => scrub !== null && setScrub(null)}
          />
          <IconButton label="Next chapter" icon={ChevronRight} disabled={chapter === last} onClick={() => go(chapter + 1)} />
        </div>
      </footer>

      {floating && (
        <div className="rd-menu" role="toolbar" aria-label={floating.at ? "Highlight" : "Selection"} data-below={coarse() ? "" : undefined} style={{ left: floating.x, top: floating.y }} onPointerDown={(e) => e.preventDefault()}>
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className="rd-dot"
              data-color={c}
              aria-label={floating.at ? `Change to ${c}` : `Highlight ${c}`}
              aria-pressed={mine?.color === c}
              onClick={() => {
                if (!floating.at) return void addHighlight(c);
                onReading((now) => ({ highlights: now.highlights.map((h) => (h === mine ? { ...h, color: c } : h)) }));
                setFloating(null);
              }}
            />
          ))}
          <button
            type="button"
            className="rd-tool"
            onClick={() => {
              if (floating.at) {
                setNoting(floating.at);
                setFloating(null);
                return setSheet("note");
              }
              const made = addHighlight("yellow");
              if (!made) return;
              setNoting({ block: made.block, start: made.start });
              setSheet("note");
            }}
          >
            <MessageSquareText aria-hidden /> Note
          </button>
          {floating.at ? (
            <button
              type="button"
              className="rd-tool"
              aria-label="Remove highlight"
              onClick={() => {
                onReading((now) => ({ highlights: now.highlights.filter((h) => h !== mine) }));
                setFloating(null);
              }}
            >
              <Trash2 aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              className="rd-tool"
              aria-label="Copy"
              onClick={() => {
                void navigator.clipboard?.writeText(window.getSelection()?.toString() ?? "");
                window.getSelection()?.removeAllRanges();
                setFloating(null);
                toast("Copied");
              }}
            >
              <Copy aria-hidden />
            </button>
          )}
        </div>
      )}

      {sheet === "look" && <LookSheet look={look} onLook={onLook} onClose={() => setSheet(null)} />}
      {sheet === "contents" && (
        <ContentsSheet
          book={book}
          chapter={chapter}
          reading={reading}
          tab={tab}
          onTab={setTab}
          onGo={go}
          onReading={onReading}
          onSave={onSave}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "note" &&
        noting &&
        (() => {
          const h = reading.highlights.find((m) => m.chapter === chapter && m.block === noting.block && m.start === noting.start);
          if (!h) return null;
          return (
            <NoteSheet
              text={h.text}
              note={h.note}
              onSave={(note) => onReading((now) => ({ highlights: now.highlights.map((m) => (m === h ? { ...m, note } : m)) }))}
              onRemove={() => {
                onReading((now) => ({ highlights: now.highlights.filter((m) => m !== h) }));
                setSheet(null);
              }}
              onClose={() => {
                setSheet(null);
                setNoting(null);
              }}
            />
          );
        })()}
    </div>
  );
  return createPortal(view$, document.body);
}
