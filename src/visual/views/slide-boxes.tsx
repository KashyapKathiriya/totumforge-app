"use client";
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { boxPlace, fitBox, fitSize, LINE, type Box } from "@/bridge/slides";

export interface BoxEditing {
  chosen: string | null;
  typing: string | null;
  choose: (id: string | null) => void;
  type: (id: string | null) => void;
  /** `group` joins a drag or a run of typing into one thing to undo. */
  change: (box: Box, group: string) => void;
  remove: (id: string) => void;
}

const NAMES = { text: "Text box", rect: "Rectangle", ellipse: "Oval" };

/** The boxes a person placed. With `editing`, they can be dragged, resized, typed into and removed. */
export function Boxes({ boxes, editing }: { boxes: Box[]; editing?: BoxEditing }) {
  // Where a drag began: the pointer, the box, and how large a slide's pixel is on screen.
  const drag = useRef<{ x: number; y: number; box: Box; scale: number; sizing: boolean; group: string } | null>(null);
  const turn = useRef(0);

  const start = (box: Box, sizing: boolean) => (event: PointerEvent<HTMLElement>) => {
    if (!editing || event.button !== 0) return;
    event.stopPropagation();
    const element = (event.currentTarget as HTMLElement).closest<HTMLElement>(".sl-free")!;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, box, scale: element.getBoundingClientRect().width / box.width || 1, sizing, group: `drag${++turn.current}` };
    editing.choose(box.id);
  };
  const move = (event: PointerEvent) => {
    const from = drag.current;
    if (!from || !editing) return;
    const [dx, dy] = [(event.clientX - from.x) / from.scale, (event.clientY - from.y) / from.scale];
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    const { box } = from;
    editing.change(fitBox(from.sizing ? { ...box, width: box.width + dx, height: box.height + dy } : { ...box, x: box.x + dx, y: box.y + dy }), from.group);
  };
  const stop = () => {
    drag.current = null;
  };

  const keys = (box: Box) => (event: KeyboardEvent) => {
    if (!editing) return;
    const step = event.altKey ? 1 : 10;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (by) {
      const [dx, dy] = by as [number, number];
      editing.change(fitBox(event.shiftKey ? { ...box, width: box.width + dx, height: box.height + dy } : { ...box, x: box.x + dx, y: box.y + dy }), `keys${box.id}`);
    } else if (event.key === "Enter") editing.type(box.id);
    else if (event.key === "Delete" || event.key === "Backspace") editing.remove(box.id);
    else if (event.key === "Escape") editing.choose(null);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return boxes.map((box) => {
    const at = boxPlace(box);
    const style: CSSProperties = {
      left: box.x,
      top: box.y,
      width: box.width,
      height: box.height,
      fontSize: fitSize(box.text, at),
      lineHeight: LINE,
      textAlign: at.align,
      justifyContent: at.anchor === "top" ? "flex-start" : "center",
    };
    const words = box.text.split("\n").map((line, i) => <div key={i}>{line || " "}</div>);
    if (!editing)
      return (
        <div key={box.id} className={`sl-box sl-free ${box.shape}`} style={style}>
          {words}
        </div>
      );
    if (editing.typing === box.id)
      return (
        <textarea
          key={box.id}
          className={`sl-box sl-typing sl-free ${box.shape}`}
          aria-label={NAMES[box.shape]}
          autoFocus
          maxLength={5000}
          value={box.text}
          style={style}
          onChange={(event) => editing.change({ ...box, text: event.target.value }, `text${box.id}`)}
          onBlur={() => editing.type(null)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") editing.type(null);
          }}
        />
      );
    const chosen = editing.chosen === box.id;
    return (
      <div
        key={box.id}
        className={`sl-box sl-free sl-movable ${box.shape}${chosen ? " chosen" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={`${NAMES[box.shape]}: ${box.text || "empty"}. Arrows move it, with Shift they resize it. Enter types, Delete removes.`}
        style={style}
        onPointerDown={start(box, false)}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        onFocus={() => editing.choose(box.id)}
        onDoubleClick={() => editing.type(box.id)}
        onKeyDown={keys(box)}
      >
        {words}
        {chosen && <span className="sl-grip" aria-hidden="true" onPointerDown={start(box, true)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} />}
      </div>
    );
  });
}
