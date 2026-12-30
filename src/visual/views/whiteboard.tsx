"use client";
import { fileStore } from "@/visual/workspace/files";
import { Input } from "@/visual/components/ui/input";
import { ArrowUpRight, Circle, Copy, Diamond, Download, MousePointer2, Pencil, Redo2, Square, Trash2, Type, Undo2, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { downloadFile, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { isRecord, newId } from "./saved";
import { bounds, boardSvg, clean, shapeAt, shapeSvg, type Point, type Shape } from "./whiteboard-shapes";
import "./p4calc.css";

const board = fileStore(
  "sketch",
  (value): Shape[] => (Array.isArray(value) ? value.filter((s) => isRecord(s) && clean(s)) : []) as Shape[],
  (): Shape[] => [],
);

const TOOLS = [
  ["select", "Select and move", MousePointer2],
  ["rect", "Rectangle", Square],
  ["ellipse", "Ellipse", Circle],
  ["diamond", "Diamond", Diamond],
  ["connector", "Arrow or connector", ArrowUpRight],
  ["pen", "Draw freehand", Pencil],
  ["text", "Text", Type],
] as const;
type Tool = (typeof TOOLS)[number][0];
const [WIDTH, HEIGHT] = [1200, 750];

/** Moves a shape. An end that is tied to another shape stays tied. */
function moved(shape: Shape, dx: number, dy: number): Shape {
  const shift = ([x, y]: Point): Point => [x + dx, y + dy];
  return { ...shape, x: shape.x + dx, y: shape.y + dy, points: shape.points?.map(shift) };
}

type Drag = { start: Point; before: Shape[]; id: string; mode: "move" | "size" | "draw" };

export default function Whiteboard() {
  const shapes = useStore(board);
  const [tool, setTool] = useState<Tool>("rect");
  const [picked, setPicked] = useState("");
  const [color, setColor] = useState("#1f2937");
  const [fill, setFill] = useState("");
  const [past, setPast] = useState<Shape[][]>([]);
  const [future, setFuture] = useState<Shape[][]>([]);
  const drag = useRef<Drag | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const label = useRef<HTMLInputElement>(null);
  const selected = shapes.find((shape) => shape.id === picked);

  const remember = (before: Shape[]) => {
    setPast((old) => [...old.slice(-99), before]);
    setFuture([]);
  };
  const commit = (next: Shape[]) => {
    remember(shapes);
    board.set(next);
  };
  const edit = (change: Partial<Shape>) => selected && commit(shapes.map((s) => (s.id === selected.id ? { ...s, ...change } : s)));
  const undo = () => {
    if (!past.length) return;
    setFuture([shapes, ...future]);
    board.set(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast([...past, shapes]);
    board.set(future[0]);
    setFuture(future.slice(1));
  };
  const remove = () => {
    if (!selected) return;
    // Connectors keep their place when the shape they held goes.
    commit(
      shapes
        .filter((s) => s.id !== selected.id)
        .map((s) => ({ ...s, from: s.from === selected.id ? undefined : s.from, to: s.to === selected.id ? undefined : s.to })),
    );
    setPicked("");
  };

  const where = (event: PointerEvent): Point => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return [Math.round(point.x), Math.round(point.y)];
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    svg.current!.focus({ preventScroll: true });
    svg.current!.setPointerCapture(event.pointerId);
    const at = where(event);
    const under = shapeAt(shapes, at);
    if (tool === "select") {
      if (selected && selected.type !== "connector" && selected.type !== "pen") {
        const box = bounds(selected, shapes);
        if (Math.hypot(at[0] - box.x - box.w, at[1] - box.y - box.h) < 14) {
          drag.current = { start: at, before: shapes, id: selected.id, mode: "size" };
          return;
        }
      }
      setPicked(under?.id ?? "");
      if (under) drag.current = { start: at, before: shapes, id: under.id, mode: "move" };
      return;
    }
    const shape: Shape = { id: newId(), type: tool, x: at[0], y: at[1], w: 0, h: 0, text: "", color, fill };
    if (tool === "pen") shape.points = [at];
    if (tool === "connector") {
      shape.points = [at, at];
      shape.from = under && under.type !== "connector" && under.type !== "pen" ? under.id : undefined;
    }
    if (tool === "text") {
      commit([...shapes, { ...shape, text: "Text", w: 120, h: 32 }]);
      setPicked(shape.id);
      setTool("select");
      requestAnimationFrame(() => label.current?.select());
      return;
    }
    drag.current = { start: at, before: shapes, id: shape.id, mode: "draw" };
    setPicked(shape.id);
    board.set([...shapes, shape]);
  };

  const move = (event: PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    const at = where(event);
    const [dx, dy] = [at[0] - current.start[0], at[1] - current.start[1]];
    board.set(
      board.get().map((shape) => {
        if (shape.id !== current.id) return shape;
        const before = current.before.find((s) => s.id === current.id);
        if (current.mode === "move") return moved(before!, dx, dy);
        if (current.mode === "size") return { ...before!, w: Math.max(20, before!.w + dx), h: Math.max(20, before!.h + dy) };
        if (shape.type === "pen") return { ...shape, points: [...shape.points!, at] };
        if (shape.type === "connector") return { ...shape, points: [shape.points![0], at] };
        return { ...shape, x: Math.min(at[0], current.start[0]), y: Math.min(at[1], current.start[1]), w: Math.abs(dx), h: Math.abs(dy) };
      }),
    );
  };

  const up = (event: PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    const at = where(event);
    let next = board.get();
    if (current.mode === "draw") {
      next = next.map((shape) => {
        if (shape.id !== current.id) return shape;
        if (shape.type === "connector") {
          const under = shapeAt(current.before, at);
          const to = under && under.type !== "connector" && under.type !== "pen" && under.id !== shape.from ? under.id : undefined;
          return { ...shape, to };
        }
        // A click without a drag makes a shape of a usual size.
        if (shape.type !== "pen" && (shape.w < 8 || shape.h < 8)) return { ...shape, w: 160, h: 90 };
        return shape;
      });
      const made = next.find((s) => s.id === current.id)!;
      const tiny = made.type === "connector" && Math.hypot(at[0] - current.start[0], at[1] - current.start[1]) < 8;
      if (tiny) return board.set(current.before);
      board.set(next);
      if (made.type !== "pen") setTool("select");
    }
    if (JSON.stringify(next) !== JSON.stringify(current.before)) remember(current.before);
  };

  const keys = (event: KeyboardEvent) => {
    const command = event.ctrlKey || event.metaKey;
    const step = event.shiftKey ? 20 : 2;
    const arrows: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (command && event.key.toLowerCase() === "z") (event.shiftKey ? redo : undo)();
    else if (command && event.key.toLowerCase() === "y") redo();
    else if (event.key === "Delete" || event.key === "Backspace") remove();
    else if (event.key === "Escape") setPicked("");
    else if (event.key === "Enter" && selected) label.current?.focus();
    else if (arrows[event.key] && selected) commit(shapes.map((s) => (s.id === selected.id ? moved(s, ...arrows[event.key]) : s)));
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const png = () => {
    const { markup, width, height } = boardSvg(shapes);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
    const failed = () => toast("The PNG could not be made. Try the SVG.");
    image.onload = () => {
      // Twice the size for sharpness, within what canvases allow.
      const scale = Math.min(2, 8000 / Math.max(width, height));
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [Math.round(width * scale), Math.round(height * scale)];
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? downloadFile({ name: "whiteboard.png", blob }) : failed()), "image/png");
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      failed();
    };
    image.src = url;
  };

  const box = selected && bounds(selected, shapes);
  return (
    <div className="view">
      <div className="row wrap" role="toolbar" aria-label="Drawing tools">
        {TOOLS.map(([name, title, Icon]) => (
          <IconButton
            key={name}
            icon={Icon}
            label={title}
            aria-pressed={tool === name}
            className={tool === name ? "on" : undefined}
            onClick={() => setTool(name)}
          />
        ))}
        <Input
          type="color"
          className="color-input"
          aria-label="Line color"
          value={selected?.color ?? color}
          onChange={(event) => {
            setColor(event.target.value);
            edit({ color: event.target.value });
          }}
        />
        <Input
          type="color"
          className="color-input"
          aria-label="Fill color"
          value={(selected ? selected.fill : fill) || "#ffffff"}
          onChange={(event) => {
            setFill(event.target.value);
            edit({ fill: event.target.value });
          }}
        />
        <Button
          variant="ghost"
          icon={X}
          onClick={() => {
            setFill("");
            edit({ fill: "" });
          }}
        >
          No fill
        </Button>
        <IconButton icon={Undo2} label="Undo" disabled={!past.length} onClick={undo} />
        <IconButton icon={Redo2} label="Redo" disabled={!future.length} onClick={redo} />
        <IconButton
          icon={Copy}
          label="Duplicate"
          disabled={!selected}
          onClick={() => {
            const copy = { ...moved(selected!, 24, 24), id: newId(), from: undefined, to: undefined };
            commit([...shapes, copy]);
            setPicked(copy.id);
          }}
        />
        <IconButton icon={Trash2} label="Delete shape" disabled={!selected} onClick={remove} />
      </div>
      <label className="field">
        <span className="field-label">Label of the selected shape</span>
        <Input
          ref={label}

          value={selected?.text ?? ""}
          disabled={!selected || selected.type === "pen"}
          onChange={(event) => edit({ text: event.target.value.slice(0, 500) })}
        />
      </label>

      <svg
        ref={svg}
        className="p4-board"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        tabIndex={0}
        role="application"
        aria-label={`Whiteboard with ${shapes.length} shapes. Arrow keys move the selected shape and Delete removes it.`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={() => label.current?.select()}
        onKeyDown={keys}
      >
        {/* The same markup is used for the screen and the files. All text in it is escaped. */}
        <g dangerouslySetInnerHTML={{ __html: shapes.map((shape) => shapeSvg(shape, shapes)).join("") }} />
        {box && (
          <>
            <rect x={box.x - 4} y={box.y - 4} width={box.w + 8} height={box.h + 8} fill="none" stroke="#2563eb" strokeDasharray="6 4" />
            {selected.type !== "connector" && selected.type !== "pen" && (
              <rect x={box.x + box.w - 6} y={box.y + box.h - 6} width={12} height={12} fill="#2563eb" />
            )}
          </>
        )}
      </svg>

      <div className="row wrap">
        <Button icon={Download} disabled={!shapes.length} onClick={() => downloadText(boardSvg(shapes).markup, "whiteboard.svg")}>
          SVG
        </Button>
        <Button icon={Download} disabled={!shapes.length} onClick={png}>
          PNG
        </Button>
        <Button
          icon={Trash2}
          disabled={!shapes.length}
          onClick={() => {
            commit([]);
            setPicked("");
            toast("Board cleared", () => board.set(shapes));
          }}
        >
          Clear board
        </Button>
        <span className="caption">Saved on this device. Drag an arrow from one shape to another to connect them.</span>
      </div>
    </div>
  );
}
