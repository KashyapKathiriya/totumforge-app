"use client";
import { ArrowDown, ArrowUp, FoldHorizontal, FoldVertical, GripVertical, MoveDiagonal2, UnfoldHorizontal, UnfoldVertical, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { IconButton } from "@/visual/components/controls";
import { cn } from "@/visual/lib/cn";
import { moveBlock, moveBlockBy, placeOf, removeBlock, resizeBlock, resizeBlockBy } from "@/visual/lib/homeLayout";
import { blockName, canSetHeight, COLUMNS, MAX_HEIGHT, MIN_HEIGHT, MIN_WIDTH, type Block } from "@/visual/lib/layout";

const EDGE = 90;
const MAX_SCROLL = 16;
const panelHeight = (block: Element) => block.querySelector(".on-bench")?.getBoundingClientRect().height ?? 0;

/** Where a dragged block would land. */
interface Landing {
  id: string;
  after: boolean;
}

/** Dragging by the handle, with a mouse, a pen or a finger. Nothing moves until the block is dropped. */
function useBlockDrag(id: string, onLanding: (landing: Landing | null) => void) {
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = (event: PointerEvent<HTMLElement>) => {
    if (event.button) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const from = { x: event.pageX, y: event.pageY };
    const pointer = { x: event.clientX, y: event.clientY };
    let landing: Landing | null = null;
    let frame = 0;
    const update = () => {
      setOffset({ x: pointer.x + scrollX - from.x, y: pointer.y + scrollY - from.y });
      const target = document
        .elementsFromPoint(pointer.x, pointer.y)
        .map((element) => element.closest<HTMLElement>("[data-block]"))
        .find((block) => block && block.dataset.block !== id);
      if (target) {
        const box = target.getBoundingClientRect();
        const beside = box.width < target.parentElement!.clientWidth * 0.8;
        landing = { id: target.dataset.block!, after: beside ? pointer.x > box.left + box.width / 2 : pointer.y > box.top + box.height / 2 };
      } else landing = null;
      onLanding(landing);
    };
    // Near the top or the bottom of the window, the page scrolls along.
    const scroll = () => {
      const past = pointer.y < EDGE ? pointer.y - EDGE : Math.max(0, pointer.y - innerHeight + EDGE);
      if (past) {
        scrollBy({ top: (past / EDGE) * MAX_SCROLL, behavior: "instant" });
        update();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (event: globalThis.PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      update();
    };
    const end = (event?: Event) => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", onKey, true);
      stop.current = null;
      setOffset(null);
      onLanding(null);
      if (event?.type !== "pointerup" || !landing) return;
      const to = placeOf(landing.id) + (landing.after ? 1 : 0);
      moveBlock(id, to > placeOf(id) ? to - 1 : to);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      end();
    };
    stop.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", onKey, true);
    frame = requestAnimationFrame(scroll);
  };
  return { offset, start };
}

interface Props {
  block: Block;
  place: number;
  count: number;
  editing: boolean;
  /** Rows that this block takes in a page with blocks side by side. */
  rows?: number;
  landing: Landing | null;
  onLanding: (landing: Landing | null) => void;
  children: ReactNode;
}

/** The place of one part on the home page, with the controls to move and resize it. */
export function BlockFrame({ block, place, count, editing, rows, landing, onLanding, children }: Props) {
  const { id, w, h } = block;
  const name = blockName(id);
  const element = useRef<HTMLDivElement>(null);
  const drag = useBlockDrag(id, onLanding);
  const tall = canSetHeight(id);

  const height = () => h ?? panelHeight(element.current!);
  const resize = (columns: number, steps: number) => resizeBlockBy(id, columns, tall ? steps : 0, height());
  const onKeyDown = (event: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!way) return;
    event.preventDefault();
    if (event.shiftKey) resize(way[0], way[1]);
    else moveBlockBy(id, way[0] + way[1]);
  };
  const startResize = (event: PointerEvent<HTMLElement>) => {
    if (event.button) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const from = { x: event.pageX, y: event.pageY, h: height() };
    const column = element.current!.parentElement!.clientWidth / COLUMNS;
    const follow = (event: globalThis.PointerEvent) => {
      const size = { w: w + (event.pageX - from.x) / column, ...(tall ? { h: from.h + event.pageY - from.y } : {}) };
      resizeBlock(id, size, false);
    };
    const end = () => {
      handle.removeEventListener("pointermove", follow);
      handle.removeEventListener("lostpointercapture", end);
    };
    handle.addEventListener("pointermove", follow);
    handle.addEventListener("lostpointercapture", end);
  };

  const style = {
    "--w": w,
    ...(h ? { "--height": `${h}px` } : {}),
    ...(rows ? { gridRowEnd: `span ${rows}` } : {}),
    ...(drag.offset ? { translate: `${drag.offset.x}px ${drag.offset.y}px` } : {}),
    ...(editing ? { viewTransitionName: `block-${id}` } : {}),
  } as CSSProperties;
  return (
    <div
      ref={element}
      className={cn("block", editing && "editing", drag.offset && "dragged")}
      data-block={id}
      data-kind={id.startsWith("band-") ? "band" : tall ? "panel" : id}
      data-full={w === COLUMNS || undefined}
      data-landing={landing?.id === id ? (landing.after ? "after" : "before") : undefined}
      style={style}
    >
      <div className="block-body">
        {editing && (
          <div className="block-bar" role="group" aria-label={`Arrange ${name}`}>
            <button
              type="button"
              className="grip clip"
              aria-label={`${name}, ${place + 1} of ${count}, ${w} of ${COLUMNS} columns wide`}
              data-tip="Drag to move. Arrow keys move, Shift and arrow keys resize."
              onPointerDown={drag.start}
              onKeyDown={onKeyDown}
            >
              <GripVertical aria-hidden />
              <span className="clip">{name}</span>
            </button>
            <IconButton icon={ArrowUp} label={`Move ${name} earlier`} disabled={!place} onClick={() => moveBlockBy(id, -1)} />
            <IconButton icon={ArrowDown} label={`Move ${name} later`} disabled={place === count - 1} onClick={() => moveBlockBy(id, 1)} />
            <span className="sizes">
              <IconButton icon={FoldHorizontal} label={`Make ${name} narrower`} disabled={w === MIN_WIDTH} onClick={() => resize(-1, 0)} />
              <IconButton icon={UnfoldHorizontal} label={`Make ${name} wider`} disabled={w === COLUMNS} onClick={() => resize(1, 0)} />
              {tall && (
                <>
                  <IconButton icon={FoldVertical} label={`Make ${name} shorter`} disabled={h === MIN_HEIGHT} onClick={() => resize(0, -1)} />
                  <IconButton icon={UnfoldVertical} label={`Make ${name} taller`} disabled={h === MAX_HEIGHT} onClick={() => resize(0, 1)} />
                </>
              )}
            </span>
            <IconButton icon={X} label={`Remove ${name} from the page`} onClick={() => removeBlock(id)} />
          </div>
        )}
        <div className="block-content" inert={editing && id !== "tabs"}>
          {children}
        </div>
        {editing && (
          <span className="corner" onPointerDown={startResize} aria-hidden>
            <MoveDiagonal2 />
          </span>
        )}
      </div>
    </div>
  );
}
