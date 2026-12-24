"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/visual/lib/cn";

const clamp = (value: number) => Math.min(80, Math.max(20, value));

/** Input and output side by side, or stacked when narrow. The bar between them can be dragged or moved with arrow keys. */
export function SplitPanes({ input, output }: { input: ReactNode; output: ReactNode }) {
  const panes = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState(50);
  const [dragging, setDragging] = useState(false);

  const follow = (x: number, y: number) => {
    const box = panes.current!.getBoundingClientRect();
    const stacked = getComputedStyle(panes.current!).gridTemplateRows.split(" ").length > 1;
    setShare(clamp(100 * (stacked ? (y - box.top) / box.height : (x - box.left) / box.width)));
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
              setDragging(true);
            }}
            onPointerMove={(event) => dragging && follow(event.clientX, event.clientY)}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onDoubleClick={() => setShare(50)}
            onKeyDown={(event) => {
              const step = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[event.key];
              if (!step) return;
              event.preventDefault();
              setShare(clamp(share + step));
            }}
          />
        </>
      )}
      {output}
    </div>
  );
}
