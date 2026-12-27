"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ClipboardEvent } from "react";
import { isOver, lineCount, partBefore, partFrom, PLAIN, tooLongToWrap, type Limit, type Part } from "@/visual/lib/bigText";
import { IconButton } from "./controls";

/**
 * For a text box that may be handed more than a browser can lay out. Short text goes into the box as it
 * is. Long text is edited one part at a time, and `onChange` always gets the whole of it.
 */
export function useLongText(text: string, onChange: (next: string) => void, limit: Limit = PLAIN) {
  const [held, setHeld] = useState<(Part & { of: string }) | null>(null);
  // Once in parts it stays so while there is more than one, or the box would jump to the whole text mid-edit.
  const stillParted = held !== null && held.of === text && (held.start > 0 || held.end < text.length);
  const parted = stillParted || isOver(text, limit);
  let part = held;
  if (parted && held?.of !== text) {
    // The text was replaced from outside, such as by opening a file, so it is shown from its start.
    part = { of: text, ...partFrom(text, 0) };
    setHeld(part);
  }
  const { start, end } = parted && part ? part : { start: 0, end: text.length };
  const shown = parted ? text.slice(start, end) : text;
  const total = parted ? lineCount(text) : 0;
  const first = parted ? lineCount(text.slice(0, start)) : 1;

  const move = (to: Part) => setHeld({ of: text, ...to });
  const change = (next: string) => {
    if (!parted) return onChange(next);
    const whole = text.slice(0, start) + next + text.slice(end);
    setHeld({ of: whole, start, end: start + next.length });
    onChange(whole);
  };

  return {
    /** The number of the first line in the box. */
    first,
    box: {
      value: shown,
      wrap: parted || tooLongToWrap(shown) ? ("off" as const) : undefined,
      onChange: (event: { target: HTMLTextAreaElement }) => change(event.target.value),
      // Left to the box, a very long paste would freeze the page.
      onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => {
        const box = event.currentTarget;
        const next = box.value.slice(0, box.selectionStart) + event.clipboardData.getData("text") + box.value.slice(box.selectionEnd);
        if (!isOver(next, limit)) return;
        event.preventDefault();
        setHeld(null);
        onChange(text.slice(0, start) + next + text.slice(end));
      },
    },
    pager: parted ? (
      <div className="pager" role="group" aria-label="Parts of the text">
        <IconButton icon={ChevronLeft} label="Previous part" disabled={start === 0} onClick={() => move(partBefore(text, start))} />
        <span className="caption num" role="status">
          Lines {first.toLocaleString("en")} to {(first + lineCount(shown) - 1).toLocaleString("en")} of {total.toLocaleString("en")}
        </span>
        <IconButton icon={ChevronRight} label="Next part" disabled={end >= text.length} onClick={() => move(partFrom(text, end + 1))} />
      </div>
    ) : null,
  };
}
