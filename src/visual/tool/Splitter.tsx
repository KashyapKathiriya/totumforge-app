"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/visual/lib/cn";
import { library, MIN_SPLIT, saveSplit } from "@/visual/lib/library";
import { useStore } from "@/visual/lib/useStore";

const clamp = (value: number) => Math.min(100 - MIN_SPLIT, Math.max(MIN_SPLIT, Math.round(value)));

/** Input and output side by side, or stacked when narrow. The bar between them can be dragged or moved with arrow keys, and stays there. */
export function SplitPanes({ slug, input, output }: { slug: string; input: ReactNode; output: ReactNode }) {
  const panes = useRef<HTMLDivElement>(null);
  const saved = useStore(library, null)?.splits[slug] ?? 50;
  /** The place of the bar while it is dragged. */
  const [dragged, setDragged] = useState<number | null>(null);
  const share = dragged ?? saved;
  const dragging = dragged !== null;
  const drop = () => {
    if (dragging) saveSplit(slug, dragged);
    setDragged(null);
  };

  const follow = (x: number, y: number) => {
    const box = panes.current!.getBoundingClientRect();
    const stacked = getComputedStyle(panes.current!).gridTemplateRows.split(" ").length > 1;
    setDragged(clamp(100 * (stacked ? (y - box.top) / box.height : (x - box.left) / box.width)));
  };
  return (
    <div ref={panes} className={cn("panes", !input && "solo")} style={{ "--split": `${share}fr`, "--rest": `${100 - share}fr` } as CSSProperties}>
      {input && (
        <>
          <div className="inputs">{input}</div>
          <div
            className={cn("splitter", dragging && "on")}
            role="separator"
            tabIndex={0}
            aria-label="Resize panes"
            aria-valuemin={20}
            aria-valuemax={80}
            aria-valuenow={Math.round(share)}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragged(share);
            }}
            onPointerMove={(event) => dragging && follow(event.clientX, event.clientY)}
            onPointerUp={drop}
            onPointerCancel={() => setDragged(null)}
            onDoubleClick={() => saveSplit(slug, 50)}
            onKeyDown={(event) => {
              const step = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[event.key];
              if (!step) return;
              event.preventDefault();
              saveSplit(slug, clamp(share + step));
            }}
          />
        </>
      )}
      {output}
    </div>
  );
}
