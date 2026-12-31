"use client";
import { Slider } from "@/visual/components/ui/slider";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Circle,
  Copy,
  Crop,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Minus,
  MousePointer2,
  Redo2,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { defaultOptions, getTool, run, type EngineFile } from "@/bridge";
import { agree, hasAgreed } from "@/visual/lib/consent";
import { Dialog, DialogContent, DialogTitle } from "@/visual/components/ui/dialog";
import { Button, IconButton } from "@/visual/components/controls";
import { chooseFiles, downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import {
  base,
  bounds,
  cropped,
  fitSize,
  FONTS,
  loadPicture,
  MAX_AREA,
  MAX_SIDE,
  newLayerId,
  readProject,
  render,
  writeProject,
  type Doc,
  type Layer,
  type Pictures,
} from "./photo-doc";
import "./photo-editor.css";
import { Select } from "@/visual/components/Select";

type ToolName = "move" | "brush" | "eraser" | "rect" | "ellipse" | "line" | "text" | "crop";
const TOOLS: [ToolName, string, LucideIcon][] = [
  ["move", "Move", MousePointer2],
  ["brush", "Brush", Brush],
  ["eraser", "Eraser", Eraser],
  ["rect", "Rectangle", Square],
  ["ellipse", "Ellipse", Circle],
  ["line", "Line", Minus],
  ["text", "Text", Type],
  ["crop", "Crop", Crop],
];
const BLANK: Doc = { width: 1200, height: 800, background: "#ffffff", layers: [] };
const HISTORY = 100;
const CUTOUT = "background-remover";
/** Sizes that sites ask for, in pixels. */
const SIZES: [string, number, number][] = [
  ["Square post", 1080, 1080],
  ["Portrait post", 1080, 1350],
  ["Story or reel", 1080, 1920],
  ["Landscape post", 1200, 630],
  ["Video thumbnail", 1280, 720],
  ["Profile banner", 1500, 500],
  ["A4 at 300 dpi", 2480, 3508],
];

interface History {
  past: Doc[];
  now: Doc;
  future: Doc[];
  /** Changes with the same key, one after another, count as one step. */
  key: string;
}
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Kept while the page is open, so leaving the tool and coming back loses nothing.
let kept: History = { past: [], now: BLANK, future: [], key: "" };
const pictures: Pictures = new Map();

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export default function PhotoEditor({ onBench }: ViewProps) {
  const [history, setHistory] = useState(kept);
  const [tool, setTool] = useState<ToolName>("move");
  const [chosen, setChosen] = useState("");
  const [color, setColor] = useState("#f2401f");
  const [size, setSize] = useState(12);
  const [filled, setFilled] = useState(false);
  const [crop, setCrop] = useState<Box | null>(null);
  const [draft, setDraft] = useState<Doc | null>(null);
  const [loaded, setLoaded] = useState(0);
  /** Which subject is being cut out, while the download is asked about or the work runs. */
  const [asking, setAsking] = useState<"person" | "object" | null>(null);
  const [cutting, setCutting] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; doc: Doc; next: Doc | null } | null>(null);

  /** The layer a drag changes. */
  const moving = useRef("");
  const doc = history.now;
  const shown = draft ?? doc;
  const layer = doc.layers.find((l) => l.id === chosen);

  useEffect(() => {
    kept = history;
  }, [history]);
  useEffect(() => {
    if (canvas.current) render(canvas.current, shown, pictures);
  }, [shown, loaded]);
  useEffect(() => {
    if (!history.past.length) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [history.past.length]);

  const commit = useCallback((next: Doc | ((doc: Doc) => Doc), key = "") => {
    setHistory((h) => {
      const now = typeof next === "function" ? next(h.now) : next;
      if (now === h.now) return h;
      const merge = key && key === h.key;
      return { past: merge ? h.past : [...h.past.slice(-HISTORY), h.now], now, future: [], key };
    });
  }, []);
  const undo = () =>
    setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], key: "" } : h));
  const redo = () => setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), key: "" } : h));

  const change = (id: string, part: Partial<Layer>, key = "") =>
    commit((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? ({ ...l, ...part } as Layer) : l)) }), key && `${id} ${key}`);
  const addLayer = (next: Layer) => {
    commit((d) => ({ ...d, layers: [...d.layers, next] }));
    setChosen(next.id);
  };

  const cutOut = async (subject: "person" | "object") => {
    if (layer?.type !== "image") return;
    if (!hasAgreed(CUTOUT)) return setAsking(subject);
    const { id, src, name } = layer;
    setCutting("Removing the background…");
    try {
      const blob = await (await fetch(src)).blob();
      const { output } = await run(
        CUTOUT,
        { files: [{ name, blob }] },
        { ...defaultOptions(getTool(CUTOUT)!), subject, fill: "clear" },
        { onProgress: (_, label) => label && setCutting(`${label}…`) },
      );
      if (output.kind !== "file") throw new Error();
      const cut = await asDataUrl(output.file.blob);
      await loadPicture(pictures, cut);
      // Only if the layer still holds the picture that was worked on.
      commit((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id && l.type === "image" && l.src === src ? { ...l, src: cut } : l)) }));
      toast("Background removed", undo);
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : "The background could not be removed");
    } finally {
      setCutting("");
    }
  };

  const addPictures = async (files: EngineFile[]) => {
    for (const file of files) {
      if (file.name.toLowerCase().endsWith(".json")) {
        await openProject(file);
        continue;
      }
      try {
        const src = await asDataUrl(file.blob);
        await loadPicture(pictures, src);
        const image = pictures.get(src)!;
        const id = newLayerId();
        commit((d) => {
          // The first picture sets the size. Later ones are made to fit inside.
          const first = !d.layers.length;
          const canvasSize = first ? fitSize(image.naturalWidth, image.naturalHeight) : d;
          const scale = Math.min(1, canvasSize.width / image.naturalWidth, canvasSize.height / image.naturalHeight);
          const width = Math.max(1, Math.round(image.naturalWidth * scale));
          const height = Math.max(1, Math.round(image.naturalHeight * scale));
          const next: Layer = {
            ...base(file.name, Math.round((canvasSize.width - width) / 2), Math.round((canvasSize.height - height) / 2)),
            id,
            type: "image",
            src,
            width,
            height,
            adjust: { brightness: 0, contrast: 0, saturation: 0 },
          };
          return { width: canvasSize.width, height: canvasSize.height, background: first ? "" : d.background, layers: [...d.layers, next] };
        });
        setChosen(id);
        setTool("move");
      } catch {
        toast(`${file.name} cannot be opened as a picture`);
      }
    }
  };
  const openProject = async (file: EngineFile) => {
    const next = file.blob.size < 200 * 1024 ** 2 ? readProject(await file.blob.text()) : null;
    if (!next) return toast(`${file.name} is not a photo editor project`);
    try {
      await Promise.all(next.layers.map((l) => (l.type === "image" ? loadPicture(pictures, l.src) : null)));
    } catch {
      return toast(`A picture inside ${file.name} is damaged`);
    }
    commit(next);
    setChosen("");
    setLoaded((n) => n + 1);
  };
  const saveProject = () => downloadFile({ name: "picture.photo.json", blob: new Blob([writeProject(doc)], { type: "application/json" }) });
  const exportAs = (type: "png" | "jpeg") => {
    const out = document.createElement("canvas");
    // JPEG has no see-through areas.
    render(out, type === "jpeg" && !doc.background ? { ...doc, background: "#ffffff" } : doc, pictures);
    out.toBlob(
      (blob) => (blob ? downloadFile({ name: `picture.${type === "jpeg" ? "jpg" : "png"}`, blob }) : toast("This picture is too large to save")),
      `image/${type}`,
      0.92,
    );
  };

  useActiveTool({
    slug: "photo-editor",
    download: () => exportAs("png"),
    addFiles: onBench
      ? undefined
      : (files) => {
          void addPictures(files);
          return true;
        },
  });

  const point = (event: PointerEvent) => {
    const rect = canvas.current!.getBoundingClientRect();
    return {
      x: Math.round(((event.clientX - rect.left) / rect.width) * doc.width),
      y: Math.round(((event.clientY - rect.top) / rect.height) * doc.height),
    };
  };
  const contains = (l: Layer, x: number, y: number) => {
    const box = bounds(l, doc);
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    const turn = (-l.angle * Math.PI) / 180;
    const px = cx + (x - cx) * Math.cos(turn) - (y - cy) * Math.sin(turn);
    const py = cy + (x - cx) * Math.sin(turn) + (y - cy) * Math.cos(turn);
    const [left, right] = [Math.min(box.x, box.x + box.width), Math.max(box.x, box.x + box.width)];
    const [top, bottom] = [Math.min(box.y, box.y + box.height), Math.max(box.y, box.y + box.height)];
    return px >= left - 6 && px <= right + 6 && py >= top - 6 && py <= bottom + 6;
  };

  /** The picture as it will be if the pointer is let go now. */
  const during = (from: { x: number; y: number; doc: Doc }, x: number, y: number, square: boolean): Doc => {
    const start = from.doc;
    let [width, height] = [x - from.x, y - from.y];
    if (square) [width, height] = [Math.sign(width || 1), Math.sign(height || 1)].map((s) => s * Math.max(Math.abs(width), Math.abs(height)));
    const shape = tool as "rect" | "ellipse" | "line";
    const area =
      shape === "line"
        ? { x: from.x, y: from.y, width, height }
        : { x: Math.min(from.x, from.x + width), y: Math.min(from.y, from.y + height), width: Math.abs(width), height: Math.abs(height) };
    const next: Layer = {
      ...base(TOOLS.find(([name]) => name === tool)![1]),
      ...area,
      id: "draft",
      type: "shape",
      shape,
      color,
      filled,
      line: size,
    };
    return { ...start, layers: [...start.layers, next] };
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button) return;
    const { x, y } = point(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
    if (tool === "text") {
      addLayer({ ...base("Text", x, y), type: "text", text: "Text", size: Math.max(12, Math.round(doc.height / 14)), color, font: FONTS[0] });
      setTool("move");
      return;
    }
    let start = doc;
    if (tool === "move") {
      const hit = [...doc.layers].reverse().find((l) => l.visible && l.type !== "paint" && contains(l, x, y));
      // The chosen layer keeps the drag when the pointer is on it, even under others.
      const target = layer && contains(layer, x, y) ? layer : (hit ?? layer);
      if (!target) return;
      setChosen(target.id);
      drag.current = { x, y, doc, next: null };
      moving.current = target.id;
      return;
    }
    if (tool === "brush" || tool === "eraser") {
      let target = layer?.type === "paint" ? layer : undefined;
      if (!target) {
        if (tool === "eraser") return void toast("Choose a paint layer to erase from");
        target = { ...base("Paint"), type: "paint", strokes: [] };
        start = { ...doc, layers: [...doc.layers, target] };
        setChosen(target.id);
      }
      const stroke = { color, size, erase: tool === "eraser", points: [x - target.x, y - target.y] };
      const id = target.id;
      start = { ...start, layers: start.layers.map((l) => (l.id === id && l.type === "paint" ? { ...l, strokes: [...l.strokes, stroke] } : l)) };
      moving.current = id;
      drag.current = { x, y, doc: start, next: start };
      setDraft(start);
      return;
    }
    if (tool === "crop") setCrop({ x, y, width: 0, height: 0 });
    drag.current = { x, y, doc, next: null };
  };
  const onPointerMove = (event: PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    const { x, y } = point(event);
    if (tool === "crop") {
      const clamp = (v: number, most: number) => Math.min(most, Math.max(0, v));
      const [ax, ay, bx, by] = [clamp(from.x, doc.width), clamp(from.y, doc.height), clamp(x, doc.width), clamp(y, doc.height)];
      return setCrop({ x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) });
    }
    if (tool === "brush" || tool === "eraser") {
      const previous = from.next!;
      const next = {
        ...previous,
        layers: previous.layers.map((l) => {
          if (l.id !== moving.current || l.type !== "paint") return l;
          const last = l.strokes.at(-1)!;
          return { ...l, strokes: [...l.strokes.slice(0, -1), { ...last, points: [...last.points, x - l.x, y - l.y] }] };
        }),
      };
      from.next = next;
    } else if (tool === "move") {
      const id = moving.current;
      from.next = { ...from.doc, layers: from.doc.layers.map((l) => (l.id === id ? { ...l, x: l.x + x - from.x, y: l.y + y - from.y } : l)) };
    } else from.next = during(from, x, y, event.shiftKey);
    setDraft(from.next);
  };
  const onPointerUp = () => {
    const from = drag.current;
    drag.current = null;
    setDraft(null);
    if (!from?.next) return;
    const next = from.next;
    const last = next.layers.at(-1);
    if (last?.id === "draft") {
      if (last.type === "shape" && Math.hypot(last.width, last.height) < 3) return;
      const id = newLayerId();
      commit({ ...next, layers: [...next.layers.slice(0, -1), { ...last, id }] });
      setChosen(id);
      return;
    }
    commit(next);
  };

  const remove = () => {
    if (!layer) return;
    commit((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== layer.id) }));
    setChosen("");
  };
  const reorder = (by: number) => {
    const at = doc.layers.findIndex((l) => l.id === chosen);
    const to = at + by;
    if (at < 0 || to < 0 || to >= doc.layers.length) return;
    const layers = [...doc.layers];
    [layers[at], layers[to]] = [layers[to], layers[at]];
    commit({ ...doc, layers });
  };
  const duplicate = () => layer && addLayer({ ...layer, id: newLayerId(), name: `${layer.name} copy`, x: layer.x + 20, y: layer.y + 20 });
  const applyCrop = () => {
    if (!crop || crop.width < 1 || crop.height < 1) return;
    commit(cropped(doc, crop.x, crop.y, crop.width, crop.height));
    setCrop(null);
    setTool("move");
  };
  const resize = (key: "width" | "height", value: number) => {
    if (!Number.isFinite(value) || value < 1) return;
    const next = { ...doc, [key]: Math.min(MAX_SIDE, Math.round(value)) };
    if (next.width * next.height <= MAX_AREA) commit(next, `canvas ${key}`);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const typing = (event.target as HTMLElement).matches("input:not([type=range]):not([type=checkbox]):not([type=color]), textarea");
    const mod = event.ctrlKey || event.metaKey;
    if (mod && !typing && ["z", "y"].includes(event.key.toLowerCase())) {
      event.preventDefault();
      if (event.key.toLowerCase() === "y" || event.shiftKey) redo();
      else undo();
      return;
    }
    if (event.target !== canvas.current || !layer) return;
    const step = event.shiftKey ? 10 : 1;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (move) change(layer.id, { x: layer.x + move[0], y: layer.y + move[1] }, "nudge");
    else if (event.key === "Delete" || event.key === "Backspace") remove();
    else return;
    event.preventDefault();
  };

  const slider = (label: string, value: number, min: number, max: number, set: (value: number) => void) => (
    <label className="photo-field">
      <span className="caption">
        {label} <span className="num">{value}</span>
      </span>
      <Slider min={min} max={max} value={value} onValueChange={(next) => set(next)} />
    </label>
  );
  const selection = layer && layer.type !== "paint" && tool === "move" ? shown.layers.find((l) => l.id === layer.id) : undefined;
  const frame = (box: Box, angle = 0) => ({
    left: `${(Math.min(box.x, box.x + box.width) / shown.width) * 100}%`,
    top: `${(Math.min(box.y, box.y + box.height) / shown.height) * 100}%`,
    width: `${(Math.abs(box.width) / shown.width) * 100}%`,
    height: `${(Math.abs(box.height) / shown.height) * 100}%`,
    rotate: `${angle}deg`,
  });

  return (
    <div className="view fill photo" onKeyDown={onKeyDown}>
      <div className="row wrap">
        <Button icon={ImagePlus} onClick={() => chooseFiles({ multiple: true, accept: "image/*" }, addPictures)}>
          Add picture
        </Button>
        <Button
          variant="ghost"
          icon={FolderOpen}
          onClick={() => chooseFiles({ accept: ".json,application/json" }, (files) => void openProject(files[0]))}
        >
          Open project
        </Button>
        <Button variant="ghost" icon={Save} onClick={saveProject}>
          Save project
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            commit(BLANK);
            setChosen("");
            toast("New picture started", undo);
          }}
        >
          New
        </Button>
        <span className="grow" />
        <IconButton icon={Undo2} label="Undo" disabled={!history.past.length} onClick={undo} />
        <IconButton icon={Redo2} label="Redo" disabled={!history.future.length} onClick={redo} />
        <Button icon={Download} onClick={() => exportAs("jpeg")}>
          JPEG
        </Button>
        <Button variant="default" icon={Download} onClick={() => exportAs("png")}>
          PNG
        </Button>
      </div>

      <div className="row wrap" role="toolbar" aria-label="Drawing tools">
        {TOOLS.map(([name, label, icon]) => (
          <IconButton
            key={name}
            icon={icon}
            label={label}
            aria-pressed={tool === name}
            className={tool === name ? "on" : undefined}
            onClick={() => {
              setTool(name);
              setCrop(null);
            }}
          />
        ))}
        {!["move", "crop", "eraser"].includes(tool) && (
          <input type="color" aria-label="Color" value={color} onChange={(event) => setColor(event.target.value)} />
        )}
        {!["move", "crop", "text"].includes(tool) && slider(tool === "brush" || tool === "eraser" ? "Size" : "Line", size, 1, 200, setSize)}
        {(tool === "rect" || tool === "ellipse") && (
          <label className="row caption">
            <Checkbox checked={filled} onCheckedChange={(checked) => setFilled(checked)} /> Filled
          </label>
        )}
        {tool === "crop" && (
          <>
            <Button variant="default" disabled={!crop?.width || !crop.height} onClick={applyCrop}>
              Crop
            </Button>
            <span className="caption num">{crop?.width ? `${crop.width} × ${crop.height}` : "Drag over the part to keep"}</span>
          </>
        )}
      </div>

      <div className="photo-body">
        <div className="photo-stage">
          <div
            className="photo-sheet"
            style={{ aspectRatio: `${shown.width} / ${shown.height}`, width: `min(100%, ${(60 * shown.width) / shown.height}vh)` }}
          >
            <canvas
              ref={canvas}
              tabIndex={0}
              role="img"
              aria-label={`Picture, ${shown.width} by ${shown.height} pixels, ${shown.layers.length} layers. Arrow keys move the chosen layer.`}
              data-tool={tool}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
            {selection && <span className="photo-mark" style={frame(bounds(selection, shown), selection.angle)} />}
            {tool === "crop" && crop && <span className="photo-mark crop" style={frame(crop)} />}
          </div>
        </div>

        <div className="photo-side">
          <ul className="photo-layers" aria-label="Layers, top first">
            {[...doc.layers].reverse().map((l) => (
              <li key={l.id}>
                <IconButton
                  icon={l.visible ? Eye : EyeOff}
                  label={`${l.visible ? "Hide" : "Show"} ${l.name}`}
                  onClick={() => change(l.id, { visible: !l.visible })}
                />
                <Button type="button" variant="ghost" className="grow" aria-pressed={l.id === chosen} onClick={() => setChosen(l.id)}>
                  <span className="clip">{l.name}</span>
                </Button>
              </li>
            ))}
            {!doc.layers.length && <li className="caption">Add a picture, or draw on the blank page.</li>}
          </ul>

          {layer ? (
            <>
              <div className="row">
                <IconButton icon={ArrowUp} label="Bring layer up" disabled={doc.layers.at(-1) === layer} onClick={() => reorder(1)} />
                <IconButton icon={ArrowDown} label="Send layer down" disabled={doc.layers[0] === layer} onClick={() => reorder(-1)} />
                <IconButton icon={Copy} label="Duplicate layer" onClick={duplicate} />
                <IconButton icon={Trash2} label="Delete layer" onClick={remove} />
              </div>
              {slider("Opacity", layer.opacity, 0, 100, (opacity) => change(layer.id, { opacity }, "opacity"))}
              {layer.type !== "paint" && slider("Turn", layer.angle, -180, 180, (angle) => change(layer.id, { angle }, "angle"))}
              {layer.type === "image" && (
                <>
                  {slider("Width", layer.width, 1, Math.max(doc.width * 2, layer.width), (width) =>
                    change(layer.id, { width, height: Math.max(1, Math.round((width * layer.height) / layer.width)) }, "width"),
                  )}
                  <div className="row wrap photo-cut" role="group" aria-label="Remove background">
                    <span className="caption">Remove background</span>
                    <Button disabled={!!cutting} onClick={() => void cutOut("person")}>
                      Person
                    </Button>
                    <Button disabled={!!cutting} onClick={() => void cutOut("object")}>
                      Object
                    </Button>
                  </div>
                  {cutting && (
                    <p className="caption" role="status">
                      {cutting}
                    </p>
                  )}
                  {(["brightness", "contrast", "saturation"] as const).map((key) => (
                    <div key={key}>
                      {slider(key[0].toUpperCase() + key.slice(1), layer.adjust[key], -100, 100, (value) =>
                        change(layer.id, { adjust: { ...layer.adjust, [key]: value } }, key),
                      )}
                    </div>
                  ))}
                </>
              )}
              {layer.type === "text" && (
                <>
                  <Textarea
                    className="input"
                    rows={2}
                    aria-label="Words"
                    value={layer.text}
                    onChange={(event) => change(layer.id, { text: event.target.value }, "text")}
                  />
                  {slider("Text size", layer.size, 6, 600, (value) => change(layer.id, { size: value }, "size"))}
                  <Select className="input" aria-label="Font" value={layer.font} onChange={(event) => change(layer.id, { font: event.target.value })}>
                    {FONTS.map((font) => (
                      <option key={font}>{font}</option>
                    ))}
                  </Select>
                </>
              )}
              {(layer.type === "text" || layer.type === "shape") && (
                <label className="row caption">
                  <input type="color" value={layer.color} onChange={(event) => change(layer.id, { color: event.target.value }, "color")} /> Color
                </label>
              )}
              {layer.type === "shape" && slider("Line width", layer.line, 1, 200, (line) => change(layer.id, { line }, "line"))}
            </>
          ) : (
            <>
              <Select
                className="input"
                aria-label="Page size"
                value={SIZES.find(([, w, h]) => w === doc.width && h === doc.height)?.[0] ?? ""}
                onChange={(event) => {
                  const found = SIZES.find(([name]) => name === event.target.value);
                  if (found) commit({ ...doc, width: found[1], height: found[2] });
                }}
              >
                <option value="">Own size</option>
                {SIZES.map(([name, w, h]) => (
                  <option key={name} value={name}>
                    {`${name} (${w} × ${h})`}
                  </option>
                ))}
              </Select>
              <div className="row">
                {(["width", "height"] as const).map((key) => (
                  <label key={key} className="photo-field">
                    <span className="caption">Page {key}</span>
                    <Input
                      className="num"
                      type="number"
                      min={1}
                      max={MAX_SIDE}
                      value={doc[key]}
                      onChange={(event) => resize(key, event.target.valueAsNumber)}
                    />
                  </label>
                ))}
              </div>
              <label className="row caption">
                <Checkbox checked={!doc.background} onCheckedChange={(checked) => commit({ ...doc, background: checked ? "" : "#ffffff" })} />{" "}
                See-through page
              </label>
              {doc.background && (
                <label className="row caption">
                  <input type="color" value={doc.background} onChange={(event) => commit({ ...doc, background: event.target.value }, "background")} />{" "}
                  Page color
                </label>
              )}
            </>
          )}
        </div>
      </div>
      {asking && (
        <Dialog open onOpenChange={(open) => !open && setAsking(null)}>
          <DialogContent>
            <DialogTitle>This needs one download</DialogTitle>
            <p>
              {getTool(CUTOUT)!.asset!.name}, {getTool(CUTOUT)!.asset!.size}, from {getTool(CUTOUT)!.asset!.from}. Your picture stays on this device.
            </p>
            <div className="row">
              <Button
                variant="default"
                onClick={() => {
                  const subject = asking;
                  agree(CUTOUT);
                  setAsking(null);
                  void cutOut(subject);
                }}
              >
                Download and continue
              </Button>
              <Button onClick={() => setAsking(null)}>Not now</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
