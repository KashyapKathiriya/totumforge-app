"use client";
import { ChevronDown, ChevronUp, CornerDownRight, Download, FilePlus, FoldHorizontal, List, Maximize, Plus, Redo2, Trash2, Undo2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent as ReactKey, type PointerEvent as ReactPointer } from "react";
import {
  addChild,
  addSibling,
  BRANCH_COLORS,
  cleanTree,
  find,
  fontSize,
  fromOutline,
  layoutMap,
  LINE,
  MAP_FORMATS,
  mapSvg,
  MOST_TEXT,
  move,
  newTopic,
  readMap,
  remove,
  toOutline,
  update,
  writeMap,
  type Box,
  type MapFormat,
  type Measure,
  type Topic,
} from "@/bridge/mindmap";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { savedStore } from "./saved";
import "./mind-map.css";

const sample = (): Topic =>
  fromOutline("# Plan the workshop\n- Space\n  - Clear the bench\n  - Better light\n- Tools\n  - Sharpen chisels\n  - Buy a plane\n- First project\n  - Stool\n  - Sketch it\n- Budget\n  - Wood\n  - Finish")!;

const saved = savedStore<Topic>("totumforge.mindmap", (value) => cleanTree(value) ?? sample());

function useMeasure(): Measure | undefined {
  return useMemo(() => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return undefined;
    const family = getComputedStyle(document.body).fontFamily;
    return (text, size) => {
      context.font = `${size}px ${family}`;
      return context.measureText(text).width;
    };
  }, []);
}

/** A picture of the drawing, at twice its size so that it stays sharp. */
async function toPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // Browsers refuse canvases past about this size.
    const scale = Math.min(2, 8000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [Math.ceil(image.width * scale), Math.ceil(image.height * scale)];
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("too large"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function MindMap({ onBench }: ViewProps) {
  const root = useSyncExternalStore(saved.subscribe, saved.get, saved.get);
  const [past, setPast] = useState<Topic[]>([]);
  const [future, setFuture] = useState<Topic[]>([]);
  const [selected, setSelected] = useState(root.id);
  const [editing, setEditing] = useState<{ id: string; text: string; fresh: boolean } | null>(null);
  const [outline, setOutline] = useState<string | null>(null);
  const [view, setView] = useState<{ x: number; y: number; zoom: number } | null>(null);
  const [format, setFormat] = useState<string>("png");
  const canvas = useRef<HTMLDivElement>(null);
  const measure = useMeasure();
  const layout = useMemo(() => layoutMap(root, measure), [root, measure]);
  const current = find(root, selected)?.topic ?? root;

  const change = useCallback(
    (next: Topic) => {
      // Read now: React runs the updater later, after the new map is already stored.
      const before = saved.get();
      if (next === before) return;
      setPast((list) => [...list.slice(-99), before]);
      setFuture([]);
      saved.set(next);
    },
    [],
  );
  const undo = () => {
    const before = past.at(-1);
    if (!before) return;
    setPast(past.slice(0, -1));
    setFuture([root, ...future]);
    saved.set(before);
    setOutline((text) => (text === null ? null : toOutline(before)));
  };
  const redo = () => {
    const [after, ...rest] = future;
    if (!after) return;
    setFuture(rest);
    setPast([...past, root]);
    saved.set(after);
    setOutline((text) => (text === null ? null : toOutline(after)));
  };

  /** The map in the space there is, no larger than life. A floor keeps the words readable, around the central topic. */
  const fit = useCallback(
    (floor = 0.2) => {
      const area = canvas.current;
      if (!area) return;
      const { clientWidth: w, clientHeight: h } = area;
      const zoom = Math.max(floor, Math.min(1, w / layout.width, h / layout.height));
      const centre = layout.boxes.find((box) => box.side === 0)!;
      const x = layout.width * zoom > w ? centre.x + centre.width / 2 : layout.left + layout.width / 2;
      const y = layout.height * zoom > h ? centre.y + centre.height / 2 : layout.top + layout.height / 2;
      setView({ zoom, x: w / 2 - x * zoom, y: h / 2 - y * zoom });
    },
    [layout],
  );
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current) return;
    fitted.current = true;
    fit(0.75);
  }, [fit]);

  // Keeps the chosen topic on screen as the map grows around it.
  useEffect(() => {
    const area = canvas.current;
    const box = layout.boxes.find((one) => one.id === selected);
    if (!area || !box) return;
    setView((now) => {
      if (!now) return now;
      const shift = (from: number, size: number, room: number) => (from < 16 ? 16 - from : from + size > room - 16 ? Math.max(16 - from, room - 16 - from - size) : 0);
      const dx = shift(box.x * now.zoom + now.x, box.width * now.zoom, area.clientWidth);
      const dy = shift(box.y * now.zoom + now.y, box.height * now.zoom, area.clientHeight);
      return dx || dy ? { ...now, x: now.x + dx, y: now.y + dy } : now;
    });
  }, [selected, layout]);

  const zoomBy = useCallback((factor: number, at?: { x: number; y: number }) => {
    setView((now) => {
      const area = canvas.current;
      if (!now || !area) return now;
      const zoom = Math.max(0.2, Math.min(2.5, now.zoom * factor));
      const { x, y } = at ?? { x: area.clientWidth / 2, y: area.clientHeight / 2 };
      return { zoom, x: x - ((x - now.x) / now.zoom) * zoom, y: y - ((y - now.y) / now.zoom) * zoom };
    });
  }, []);
  // Ctrl and the wheel zoom, and the wheel alone moves. React cannot stop the page scrolling from its own handler.
  useEffect(() => {
    const area = canvas.current;
    if (!area) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = area.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) zoomBy(Math.exp(-event.deltaY / 300), { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
      else setView((now) => now && { ...now, x: now.x - event.deltaX, y: now.y - event.deltaY });
    };
    area.addEventListener("wheel", wheel, { passive: false });
    return () => area.removeEventListener("wheel", wheel);
  }, [zoomBy]);

  const focus = () => canvas.current?.focus({ preventScroll: true });
  const startEditing = (id: string, fresh = false, text?: string) => {
    const topic = find(saved.get(), id)?.topic;
    if (!topic) return;
    setSelected(id);
    setEditing({ id, text: text ?? topic.text, fresh });
  };
  const add = (how: typeof addChild) => {
    const topic = newTopic("");
    const next = how(saved.get(), selected, topic);
    if (next === saved.get()) return toast("This map is as large as it can be.");
    change(next);
    setSelected(topic.id);
    setEditing({ id: topic.id, text: "", fresh: true });
  };
  const finish = (keep: boolean) => {
    if (!editing) return;
    const { id, text, fresh } = editing;
    setEditing(null);
    if (fresh && (!keep || !text.trim())) {
      // A new topic that got no words was never wanted.
      const parent = find(saved.get(), id)?.parent;
      saved.set(remove(saved.get(), id));
      setPast((list) => list.slice(0, -1));
      if (parent) setSelected(parent.id);
    } else if (keep && text.trim()) change(update(saved.get(), id, (topic) => (topic.text === text.trim() ? topic : { ...topic, text: text.trim() })));
  };
  const drop = () => {
    const at = find(root, selected);
    if (!at?.parent) return;
    const siblings = at.parent.children;
    const i = siblings.findIndex((one) => one.id === selected);
    setSelected((siblings[i + 1] ?? siblings[i - 1] ?? at.parent).id);
    change(remove(root, selected));
  };
  const fold = () => current.children.length && change(update(root, selected, (topic) => ({ ...topic, folded: !topic.folded })));

  /** Arrows follow the picture: outward goes to a child, inward to the parent, up and down to the neighbour. */
  const travel = (key: string) => {
    const box = layout.boxes.find((one) => one.id === selected);
    if (!box) return;
    const middle = (one: Box) => one.y + one.height / 2;
    const nearest = (list: Box[]) => list.sort((a, b) => Math.abs(middle(a) - middle(box)) - Math.abs(middle(b) - middle(box)))[0];
    let next: Box | undefined;
    if (key === "ArrowUp" || key === "ArrowDown") {
      const down = key === "ArrowDown" ? 1 : -1;
      next = nearest(layout.boxes.filter((one) => one.depth === box.depth && one.side === box.side && (middle(one) - middle(box)) * down > 0));
    } else {
      const way = key === "ArrowRight" ? 1 : -1;
      if (box.side === 0) next = nearest(layout.boxes.filter((one) => one.parent === box.id && one.side === way));
      else if (way === box.side) {
        if (box.folded) return fold();
        next = nearest(layout.boxes.filter((one) => one.parent === box.id));
      } else next = layout.boxes.find((one) => one.id === box.parent);
    }
    if (next) setSelected(next.id);
  };

  const onKey = (event: ReactKey) => {
    if (editing) return;
    const command = event.ctrlKey || event.metaKey;
    const key = event.key;
    let used = true;
    if (command && key.toLowerCase() === "z") (event.shiftKey ? redo : undo)();
    else if (command && key.toLowerCase() === "y") redo();
    else if (command && (key === "ArrowUp" || key === "ArrowDown")) change(move(root, selected, key === "ArrowUp" ? -1 : 1));
    else if (command || event.altKey) used = false;
    // Shift and Tab leave the map, so that the keyboard is never caught in it.
    else if (key === "Tab" && !event.shiftKey) add(addChild);
    else if (key === "Enter") add(addSibling);
    else if (key === "F2") startEditing(selected);
    else if (key === "Delete" || key === "Backspace") drop();
    else if (key === " ") fold();
    else if (key.startsWith("Arrow")) travel(key);
    else if (key.length === 1) startEditing(selected, false, key);
    else used = false;
    if (used) {
      event.preventDefault();
      // The page's own shortcuts must not also act on these keys.
      event.stopPropagation();
    }
  };

  // One finger or the mouse moves the map, and two fingers zoom it.
  const held = useRef(new Map<number, { x: number; y: number }>());
  const pointerDown = (event: ReactPointer) => {
    const target = event.target as Element;
    if (target.closest("input, .mm-zoom")) return;
    const onTopic = target.closest("[data-topic]");
    if (onTopic && event.pointerType !== "touch") return;
    held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    // Capturing on a topic would swallow the tap that chooses it.
    if (!onTopic) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pointerMove = (event: ReactPointer) => {
    const from = held.current.get(event.pointerId);
    if (!from) return;
    const to = { x: event.clientX, y: event.clientY };
    const other = [...held.current].find(([id]) => id !== event.pointerId)?.[1];
    held.current.set(event.pointerId, to);
    const share = other ? 0.5 : 1;
    setView((now) => now && { ...now, x: now.x + (to.x - from.x) * share, y: now.y + (to.y - from.y) * share });
    if (!other) return;
    const before = Math.hypot(from.x - other.x, from.y - other.y);
    const bounds = event.currentTarget.getBoundingClientRect();
    if (before) zoomBy(Math.hypot(to.x - other.x, to.y - other.y) / before, { x: (to.x + other.x) / 2 - bounds.left, y: (to.y + other.y) / 2 - bounds.top });
  };
  const release = (event: ReactPointer) => void held.current.delete(event.pointerId);

  const open = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const map = file.size <= 2 * 1024 * 1024 ? readMap(await file.text(), file.name) : null;
    if (!map) return toast("That file holds no mind map this can read. Try OPML, FreeMind, Mermaid, Markdown or JSON.");
    change(map);
    setSelected(map.id);
    setEditing(null);
    setOutline((text) => (text === null ? null : toOutline(map)));
    fitted.current = false;
  };
  const save = async () => {
    const name = root.text.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "mind-map";
    const make = (blob: Blob, extension: string) => downloadFile({ name: `${name}.${extension}`, blob });
    if (format === "svg") return make(new Blob([mapSvg(root, measure)], { type: "image/svg+xml" }), "svg");
    if (format === "png") {
      try {
        return make(await toPng(mapSvg(root, measure)), "png");
      } catch {
        return toast("This map is too large for a PNG. Save it as SVG.");
      }
    }
    const chosen = MAP_FORMATS.find((one) => one.id === format)!;
    make(new Blob([writeMap(root, format as MapFormat)], { type: chosen.type }), chosen.extension);
  };

  const hue = (branch: number) => (branch < 0 ? "var(--text)" : BRANCH_COLORS[branch % BRANCH_COLORS.length]);
  const shown = view ?? { x: 0, y: 0, zoom: 1 };
  const editBox = editing && layout.boxes.find((box) => box.id === editing.id);

  return (
    <div className={onBench ? "view mm on-bench" : "view mm"}>
      <div className="mm-bar" role="toolbar" aria-label="Mind map">
        <Button icon={CornerDownRight} onClick={() => add(addChild)}>
          <span className="mm-word">Add branch</span>
        </Button>
        <Button icon={Plus} onClick={() => add(addSibling)}>
          <span className="mm-word">Add beside</span>
        </Button>
        <IconButton label="Fold or open" icon={FoldHorizontal} disabled={!current.children.length} onClick={fold} />
        <IconButton label="Move up" icon={ChevronUp} disabled={current === root} onClick={() => change(move(root, selected, -1))} />
        <IconButton label="Move down" icon={ChevronDown} disabled={current === root} onClick={() => change(move(root, selected, 1))} />
        <IconButton label="Delete topic" icon={Trash2} disabled={current === root} onClick={drop} />
        <IconButton label="Undo" icon={Undo2} disabled={!past.length} onClick={undo} />
        <IconButton label="Redo" icon={Redo2} disabled={!future.length} onClick={redo} />
        <span className="grow" />
        <Button icon={List} aria-pressed={outline !== null} variant={outline === null ? "ghost" : "default"} onClick={() => setOutline(outline === null ? toOutline(root) : null)}>
          <span className="mm-word">Outline</span>
        </Button>
        <Button
          icon={Upload}
          variant="ghost"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".opml,.mm,.md,.mmd,.json,.txt";
            input.onchange = () => void open(input.files);
            input.click();
          }}
        >
          <span className="mm-word">Open</span>
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          onClick={() => {
            const before = root;
            const blank = newTopic("Central idea");
            change(blank);
            setSelected(blank.id);
            setOutline((text) => (text === null ? null : toOutline(blank)));
            fitted.current = false;
            toast("New map", () => change(before));
          }}
        >
          <span className="mm-word">New</span>
        </Button>
        <div className="mm-save">
        <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="png">PNG picture</option>
          <option value="svg">SVG drawing</option>
          {MAP_FORMATS.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </Select>
        <Button variant="default" icon={Download} onClick={save}>
          Save
        </Button>
        </div>
      </div>
      <div className="mm-body">
        {outline !== null && (
          <textarea
            className="mm-outline"
            aria-label="Outline"
            spellCheck={false}
            value={outline}
            onChange={(event) => {
              setOutline(event.target.value);
              const map = fromOutline(event.target.value);
              if (map) {
                change(map);
                setSelected(map.id);
              }
            }}
          />
        )}
        <div
          ref={canvas}
          className="mm-canvas"
          role="application"
          aria-label="Mind map drawing. Tab adds a branch, Enter adds one beside, arrows move, F2 renames, Delete removes, Space folds. Shift and Tab leave the map."
          aria-activedescendant={`mm-${current.id}`}
          tabIndex={0}
          onKeyDown={onKey}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <svg width="100%" height="100%" style={{ visibility: view ? undefined : "hidden" }}>
            <g role="tree" aria-label="Topics" transform={`translate(${shown.x} ${shown.y}) scale(${shown.zoom})`}>
              {layout.links.map((link) => (
                <path key={link.to} d={link.path} className="mm-link" style={{ stroke: hue(link.branch) }} />
              ))}
              {layout.boxes.map((box) => (
                <g
                  key={box.id}
                  id={`mm-${box.id}`}
                  data-topic
                  role="treeitem"
                  aria-level={box.depth + 1}
                  aria-selected={box.id === selected}
                  aria-expanded={box.children ? !box.folded : undefined}
                  aria-label={box.lines.join(" ") || "Empty topic"}
                  className={`mm-topic d${Math.min(box.depth, 2)}`}
                  style={{ "--hue": hue(box.branch) } as CSSProperties}
                  onClick={() => {
                    setSelected(box.id);
                    focus();
                  }}
                  onDoubleClick={() => startEditing(box.id)}
                >
                  <rect x={box.x} y={box.y} width={box.width} height={box.height} rx={6} />
                  <text fontSize={fontSize(box.depth)}>
                    {box.lines.map((line, i) => (
                      <tspan key={i} x={box.x + box.width / 2} y={box.y + 8 + fontSize(box.depth) * (i * LINE + 1)}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                  {box.folded && (
                    <text className="mm-count" x={box.side === -1 ? box.x - 14 : box.x + box.width + 14} y={box.y + box.height / 2 + 4}>
                      +{box.children}
                    </text>
                  )}
                </g>
              ))}
            </g>
          </svg>
          {editing && editBox && (
            <input
              className="mm-edit"
              aria-label="Topic text"
              autoFocus
              maxLength={MOST_TEXT}
              value={editing.text}
              style={{ left: (editBox.x + editBox.width / 2) * shown.zoom + shown.x, top: (editBox.y + editBox.height / 2) * shown.zoom + shown.y }}
              onChange={(event) => setEditing({ ...editing, text: event.target.value })}
              onBlur={() => finish(true)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" || event.key === "Escape" || event.key === "Tab") {
                  event.preventDefault();
                  finish(event.key !== "Escape");
                  focus();
                }
              }}
            />
          )}
          <div className="mm-zoom">
            <IconButton label="Zoom out" icon={ZoomOut} onClick={() => zoomBy(1 / 1.25)} />
            <IconButton label="Fit the map" icon={Maximize} onClick={() => fit()} />
            <IconButton label="Zoom in" icon={ZoomIn} onClick={() => zoomBy(1.25)} />
          </div>
        </div>
      </div>
    </div>
  );
}
