"use client";
import { ChevronDown, ChevronUp, Circle, Copy, Download, FilePlus, ImagePlus, Play, Plus, Redo2, Square, Trash2, Type, Undo2, Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal, flushSync } from "react-dom";
import { cleanDeck, fitBox, MOST_BOXES, deckPptx, fitSize, HEIGHT, LAYOUTS, LINE, MOST_SLIDES, newSlide, PLACES, points, readDeck, THEMES, themeOf, WIDTH, type Box, type Deck, type Layout, type Place, type Slide, type Theme, type ThemeId } from "@/bridge/slides";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { fileStore, onRename, openAsNew, slot } from "@/visual/workspace/files";
import { measured } from "./slide-measure";
import { Boxes, type BoxEditing } from "./slide-boxes";
import "./presentation.css";

const sample = (): Deck => ({
  name: "Workshop plan",
  theme: "paper",
  slides: [
    newSlide("title", { title: "Workshop plan", body: "What we will build this spring", notes: "Welcome everyone and say how long this takes." }),
    newSlide("content", { title: "Three goals", body: "Clear the space\n\tOne bench, good light\nSharpen the tools\nBuild a first stool" }),
    newSlide("two", { title: "Before and after", body: "Tools in boxes\nOne weak lamp", aside: "Tools on the wall\nTwo bright lamps" }),
    newSlide("quote", { body: "Measure twice, cut once.", title: "Every carpenter" }),
  ],
});

const files = fileStore<Deck>(
  "deck",
  (value) => cleanDeck(value) ?? sample(),
  () => ({ name: "Untitled presentation", theme: "paper", slides: [newSlide("title")] }),
);
onRename.set("deck", (name) => {
  if (slot("deck").get()) store({ ...files.get(), name });
});

/** The deck's title is the file's name. */
function store(deck: Deck) {
  const open = slot("deck").get();
  if (open) open.name = deck.name;
  files.set(deck);
}

const style = (at: Place, theme: Theme, text: string): CSSProperties => ({
  left: at.x,
  top: at.y,
  width: at.width,
  height: at.height,
  fontSize: fitSize(text, at),
  lineHeight: LINE,
  textAlign: at.align,
  justifyContent: at.anchor === "top" ? "flex-start" : at.anchor === "middle" ? "center" : "flex-end",
  color: theme[at.color],
  fontWeight: at.bold ? 700 : 400,
});

function Words({ at, text }: { at: Place; text: string }) {
  if (!at.bullets) return <>{points(text).map((point, i) => <div key={i}>{point.text || " "}</div>)}</>;
  return (
    <>
      {points(text).map((point, i) =>
        point.text ? (
          <div key={i} className="sl-point" style={{ marginLeft: `${point.depth * 1.1}em` }}>
            {point.text}
          </div>
        ) : (
          <div key={i}> </div>
        ),
      )}
    </>
  );
}

interface Editing {
  edit: (part: "title" | "body" | "aside", text: string) => void;
  pick: () => void;
  open: Place["part"] | null;
  setOpen: (part: Place["part"] | null) => void;
  boxes: BoxEditing;
}

/** A slide at its true size of 960 by 540. With `editing`, its boxes can be typed into. */
function Sheet({ slide, theme, editing }: { slide: Slide; theme: Theme; editing?: Editing }) {
  return (
    <div className={`sl-sheet ${theme.font}`} style={{ width: WIDTH, height: HEIGHT, background: theme.bg, color: theme.ink, "--accent-ink": theme.accent, "--soft-ink": theme.soft } as CSSProperties}>
      {PLACES[slide.layout].map((at) => {
        if (at.part === "picture") {
          const image = slide.picture && (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL held in the deck
            <img src={slide.picture.src} alt="" />
          );
          return editing ? (
            <button key={at.part} type="button" className={slide.picture ? "sl-box sl-picture" : "sl-box sl-picture empty"} style={{ left: at.x, top: at.y, width: at.width, height: at.height }} aria-label={slide.picture ? "Change picture" : "Add picture"} onClick={editing.pick}>
              {image || <span>Add a picture</span>}
            </button>
          ) : (
            <div key={at.part} className="sl-box sl-picture" style={{ left: at.x, top: at.y, width: at.width, height: at.height }}>
              {image}
            </div>
          );
        }
        const part = at.part;
        const text = slide[part];
        if (!editing)
          return (
            <div key={part} className="sl-box" style={style(at, theme, text)}>
              <Words at={at} text={text} />
            </div>
          );
        if (editing.open === part)
          return (
            <textarea
              key={part}
              className="sl-box sl-typing"
              aria-label={at.hint}
              autoFocus
              maxLength={5000}
              value={text}
              style={{ ...style(at, theme, text), paddingTop: at.anchor === "top" ? 0 : Math.max(0, (at.height - points(text).length * fitSize(text, at) * LINE) / (at.anchor === "middle" ? 2 : 1)) }}
              onChange={(event) => editing.edit(part, event.target.value)}
              onBlur={() => editing.setOpen(null)}
              onKeyDown={(event) => {
                event.stopPropagation();
                const area = event.currentTarget;
                if (event.key === "Escape") editing.setOpen(null);
                // Tab sets a point in or out. Escape leaves the box.
                else if (event.key === "Tab" && at.bullets) {
                  event.preventDefault();
                  const from = area.value.lastIndexOf("\n", area.selectionStart - 1) + 1;
                  const caret = area.selectionStart;
                  if (event.shiftKey && area.value[from] !== "\t") return;
                  const next = event.shiftKey ? area.value.slice(0, from) + area.value.slice(from + 1) : `${area.value.slice(0, from)}\t${area.value.slice(from)}`;
                  flushSync(() => editing.edit(part, next));
                  area.selectionStart = area.selectionEnd = Math.max(from, caret + (event.shiftKey ? -1 : 1));
                }
              }}
            />
          );
        return (
          <div
            key={part}
            className={text ? "sl-box sl-editable" : "sl-box sl-editable empty"}
            role="button"
            tabIndex={0}
            aria-label={`${at.hint}: ${text || "empty"}. Press Enter to type.`}
            style={style(at, theme, text)}
            onClick={() => editing.setOpen(part)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                editing.setOpen(part);
              }
            }}
          >
            {text ? <Words at={at} text={text} /> : <div className="sl-hint">{at.hint}</div>}
          </div>
        );
      })}
      <Boxes boxes={slide.boxes ?? []} editing={editing?.boxes} />
    </div>
  );
}

/** A slide shrunk or grown to the space it is in. */
function Scaled({ children, className }: { children: React.ReactNode; className: string }) {
  const [scale, setScale] = useState(0);
  const watch = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(entry.contentRect.width / WIDTH, entry.contentRect.height / HEIGHT)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={watch} className={className}>
      <div className="sl-scaler" style={{ width: WIDTH * scale, height: HEIGHT * scale }}>
        <div style={{ transform: `scale(${scale})`, visibility: scale ? undefined : "hidden" }}>{children}</div>
      </div>
    </div>
  );
}

function Show({ deck, from, close }: { deck: Deck; from: number; close: () => void }) {
  const [at, setAt] = useState(from);
  const ref = useRef<HTMLDivElement>(null);
  const go = (step: number) => setAt((now) => Math.max(0, Math.min(deck.slides.length - 1, now + step)));
  useEffect(() => {
    const element = ref.current!;
    element.focus();
    // Full screen where the browser allows it, and a full window where it does not.
    element.requestFullscreen?.().catch(() => {});
    const left = () => !document.fullscreenElement && close();
    document.addEventListener("fullscreenchange", left);
    return () => {
      document.removeEventListener("fullscreenchange", left);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [close]);
  return createPortal(
    <div
      ref={ref}
      className="sl-show"
      role="dialog"
      aria-modal="true"
      aria-label="Slideshow"
      tabIndex={-1}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") close();
        else if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) go(1);
        else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)) go(-1);
        else if (event.key === "Home") setAt(0);
        else if (event.key === "End") setAt(deck.slides.length - 1);
        else return;
        event.preventDefault();
      }}
      onClick={(event) => go(event.clientX < window.innerWidth / 3 ? -1 : 1)}
    >
      <Scaled className="sl-screen">
        <Sheet slide={deck.slides[at]} theme={themeOf(deck)} />
      </Scaled>
      <div className="sl-controls" onClick={(event) => event.stopPropagation()}>
        <span aria-live="polite">
          {at + 1} / {deck.slides.length}
        </span>
        <IconButton label="End show" icon={X} onClick={close} />
      </div>
    </div>,
    document.body,
  );
}

/** Shrinks a chosen picture so that the deck stays quick to save and share. */
async function readPicture(file: File): Promise<Slide["picture"]> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale))];
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // PNG keeps see-through parts. A photograph is far smaller as JPEG.
  return { src: canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.85), width: canvas.width, height: canvas.height };
}

function choose(accept: string, then: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.onchange = () => input.files?.[0] && then(input.files[0]);
  input.click();
}

export default function Presentation(props: ViewProps) {
  const deck = useSyncExternalStore(files.subscribe, files.get, files.get);
  return <Editor deck={deck} {...props} />;
}

function Editor({ deck, onBench }: ViewProps & { deck: Deck }) {
  const [selected, setSelected] = useState(deck.slides[0].id);
  const [open, setOpen] = useState<Place["part"] | null>(null);
  const [past, setPast] = useState<Deck[]>([]);
  const [future, setFuture] = useState<Deck[]>([]);
  const [showing, setShowing] = useState<number | null>(null);
  const [printing, setPrinting] = useState(false);
  const [format, setFormat] = useState("pptx");
  const lastTyped = useRef("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [typing, setTyping] = useState<string | null>(null);

  const index = Math.max(0, deck.slides.findIndex((one) => one.id === selected));
  const slide = deck.slides[index];
  const theme = themeOf(deck);

  /** `group` joins a run of typing into one thing to undo. */
  const change = (next: Deck, group = "") => {
    const before = files.get();
    if (!group || lastTyped.current !== group) setPast((list) => [...list.slice(-59), before]);
    lastTyped.current = group;
    setFuture([]);
    store(next);
  };
  const patch = (part: Partial<Slide>, group = "") => change({ ...files.get(), slides: files.get().slides.map((one) => (one.id === slide.id ? { ...one, ...part } : one)) }, group);
  const travel = (from: Deck[], setFrom: (list: Deck[]) => void, setTo: (update: (list: Deck[]) => Deck[]) => void) => {
    const next = from.at(-1);
    if (!next) return;
    setFrom(from.slice(0, -1));
    setTo((list) => [...list, deck]);
    lastTyped.current = "";
    setOpen(null);
    store(next);
  };
  const undo = () => travel(past, setPast, setFuture);
  const redo = () => travel(future, setFuture, setPast);

  /** The open slide as it is now, which a drag may have changed since this render. */
  const boxesNow = () => files.get().slides.find((one) => one.id === slide.id)?.boxes ?? [];
  const boxes: BoxEditing = {
    chosen,
    typing,
    choose: setChosen,
    type: setTyping,
    change: (box, group) => patch({ boxes: boxesNow().map((one) => (one.id === box.id ? box : one)) }, group),
    remove: (id) => {
      const before = boxesNow();
      patch({ boxes: before.filter((one) => one.id !== id) });
      setChosen(null);
      toast("Removed", () => patch({ boxes: before }));
    },
  };
  const addBox = (shape: Box["shape"]) => {
    const list = boxesNow();
    if (list.length >= MOST_BOXES) return toast("This slide is as full as it can be.");
    // Each new one a little further down, so it does not hide the last.
    const step = (list.length % 6) * 36 - 60;
    const box = fitBox({ id: `b${Math.random().toString(36).slice(2, 9)}`, shape, text: shape === "text" ? "Text" : "", x: 330 + step, y: 200 + step, width: shape === "text" ? 300 : 200, height: shape === "text" ? 60 : 140 });
    patch({ boxes: [...list, box] });
    setChosen(box.id);
  };

  const insert = (next: Slide) => {
    if (deck.slides.length >= MOST_SLIDES) return toast("This deck is as long as it can be.");
    change({ ...deck, slides: [...deck.slides.slice(0, index + 1), next, ...deck.slides.slice(index + 1)] });
    setSelected(next.id);
    setOpen(null);
  };
  const remove = () => {
    if (deck.slides.length < 2) return;
    change({ ...deck, slides: deck.slides.filter((one) => one.id !== slide.id) });
    setSelected((deck.slides[index + 1] ?? deck.slides[index - 1]).id);
    toast("Slide deleted", () => {
      change(deck);
      setSelected(slide.id);
    });
  };
  const shift = (by: number) => {
    const to = index + by;
    if (to < 0 || to >= deck.slides.length) return;
    const slides = [...deck.slides];
    slides.splice(to, 0, ...slides.splice(index, 1));
    change({ ...deck, slides });
  };
  const addPicture = () =>
    choose("image/png,image/jpeg,image/webp,image/gif", (file) => {
      if (file.size > 20 * 1024 * 1024) return toast("That picture is over 20 MB.");
      readPicture(file).then(
        (picture) => patch({ picture }),
        () => toast("That picture could not be read."),
      );
    });

  const replace = (next: Deck) => {
    change(next);
    setSelected(next.slides[0].id);
    setOpen(null);
  };
  const openDeck = () =>
    choose(".pptx,.md,.txt,.json", async (file) => {
      if (file.size > 20 * 1024 * 1024) return toast("That file is over 20 MB.");
      const read = await readDeck({ name: file.name, type: file.type, blob: file });
      if (!read) return toast("That file holds no slides this can read. Try .pptx, Markdown or JSON.");
      const next = await measured(read);
      try {
        await openAsNew("deck", next.name || file.name.replace(/\.[^.]+$/, ""), next);
        toast(`Opened ${file.name}`);
      } catch {
        toast("This browser could not save. Its storage may be full or turned off.");
      }
    });

  const name = () => deck.name.replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "slides";
  const save = () => {
    if (format === "pdf") {
      // The browser prints to PDF with real text in every language.
      flushSync(() => setPrinting(true));
      const title = document.title;
      document.title = name();
      const done = () => {
        window.removeEventListener("afterprint", done);
        document.title = title;
        setPrinting(false);
      };
      window.addEventListener("afterprint", done);
      // Pictures must be decoded before the pages are drawn.
      void Promise.all([...document.querySelectorAll<HTMLImageElement>(".sl-print img")].map((image) => image.decode().catch(() => {}))).then(() => window.print());
      return;
    }
    if (format === "json") return downloadFile({ name: `${name()}.json`, blob: new Blob([JSON.stringify(deck)], { type: "application/json" }) });
    downloadFile({ name: `${name()}.pptx`, blob: new Blob([deckPptx(deck)], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }) });
  };

  const close = useCallback(() => setShowing(null), []);

  return (
    <div
      className={onBench ? "view sl on-bench" : "view sl"}
      onKeyDown={(event) => {
        if ((event.target as Element).closest("textarea, input")) return;
        const command = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (command && key === "z") (event.shiftKey ? redo : undo)();
        else if (command && key === "y") redo();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="sl-bar" role="toolbar" aria-label="Presentation">
        <input className="sl-name" aria-label="Presentation name" maxLength={120} value={deck.name} onChange={(event) => change({ ...deck, name: event.target.value }, "name")} />
        <IconButton label="Undo" icon={Undo2} disabled={!past.length} onClick={undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!future.length} onClick={redo} />
        <span className="grow" />
        <Button icon={Upload} variant="ghost" onClick={openDeck}>
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            replace({ name: "Untitled", theme: deck.theme, slides: [newSlide("title")] });
            toast("New presentation", () => replace(deck));
          }}
        >
          New
        </Button>
        <Button icon={Play} onClick={() => setShowing(index)}>
          Present
        </Button>
        <div className="sl-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="pptx">PowerPoint</option>
            <option value="pdf">PDF (print)</option>
            <option value="json">JSON</option>
          </Select>
          <Button variant="default" icon={Download} onClick={save}>
            Save
          </Button>
        </div>
      </div>
      <div className="sl-body">
        <div className="sl-side">
          <ol className="sl-list" aria-label="Slides">
            {deck.slides.map((one, i) => (
              <li key={one.id}>
                <span aria-hidden="true">{i + 1}</span>
                <div className="sl-card">
                  {/* A picture of the slide, under a button that names it. */}
                  <div aria-hidden="true" inert>
                    <Scaled className="sl-thumb">
                      <Sheet slide={one} theme={theme} />
                    </Scaled>
                  </div>
                  <button
                    type="button"
                    aria-label={`Slide ${i + 1}: ${one.title || "no title"}`}
                    aria-current={one.id === slide.id ? "true" : undefined}
                    onClick={() => {
                      setSelected(one.id);
                      setOpen(null);
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
          <Button icon={Plus} onClick={() => insert(newSlide(slide.layout === "title" ? "content" : slide.layout))}>
            Add slide
          </Button>
        </div>
        <div className="sl-main">
          <div className="sl-tools" role="toolbar" aria-label="Slide">
            <Select aria-label="Layout" value={slide.layout} onChange={(event) => patch({ layout: event.target.value as Layout })}>
              {LAYOUTS.map((one) => (
                <option key={one.id} value={one.id}>
                  {one.name}
                </option>
              ))}
            </Select>
            <Select aria-label="Theme" value={deck.theme} onChange={(event) => change({ ...deck, theme: event.target.value as ThemeId })}>
              {THEMES.map((one) => (
                <option key={one.id} value={one.id}>
                  {one.name}
                </option>
              ))}
            </Select>
            <IconButton label="Add text box" icon={Type} onClick={() => addBox("text")} />
            <IconButton label="Add rectangle" icon={Square} onClick={() => addBox("rect")} />
            <IconButton label="Add oval" icon={Circle} onClick={() => addBox("ellipse")} />
            {chosen && slide.boxes?.some((one) => one.id === chosen) && (
              <Button variant="ghost" onClick={() => boxes.remove(chosen)}>
                Remove box
              </Button>
            )}
            <IconButton label="Move slide up" icon={ChevronUp} disabled={!index} onClick={() => shift(-1)} />
            <IconButton label="Move slide down" icon={ChevronDown} disabled={index === deck.slides.length - 1} onClick={() => shift(1)} />
            <IconButton label="Duplicate slide" icon={Copy} onClick={() => insert(newSlide(slide.layout, { ...slide, id: newSlide().id }))} />
            <IconButton label="Delete slide" icon={Trash2} disabled={deck.slides.length < 2} onClick={remove} />
            {PLACES[slide.layout].some((at) => at.part === "picture") && (
              <>
                <IconButton label="Choose picture" icon={ImagePlus} onClick={addPicture} />
                {slide.picture && (
                  <Button variant="ghost" onClick={() => patch({ picture: undefined })}>
                    Remove picture
                  </Button>
                )}
              </>
            )}
          </div>
          <Scaled className="sl-stage">
            <Sheet slide={slide} theme={theme} editing={{ open, setOpen, boxes, pick: addPicture, edit: (part, text) => patch({ [part]: text }, `${slide.id} ${part}`) }} />
          </Scaled>
          <textarea className="sl-notes" aria-label="Speaker notes" placeholder="Notes for yourself. They are not shown in the show." maxLength={5000} value={slide.notes} onChange={(event) => patch({ notes: event.target.value }, `${slide.id} notes`)} />
        </div>
      </div>
      {showing !== null && <Show deck={deck} from={showing} close={close} />}
      {printing &&
        createPortal(
          <div className="sl-print">
            {/* Only while printing, so that no other page takes this size. */}
            <style>{`@page { size: ${WIDTH}px ${HEIGHT}px; margin: 0; }`}</style>
            {deck.slides.map((one) => (
              <Sheet key={one.id} slide={one} theme={theme} />
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
