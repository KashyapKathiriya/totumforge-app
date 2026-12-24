import { useState, type DragEvent } from "react";

/** Drag to reorder. Always offer buttons as well, because dragging needs a mouse. */
export function useDragOrder(move: (from: number, to: number) => void, enabled = true) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const end = () => {
    setFrom(null);
    setOver(null);
  };
  return (index: number) => ({
    draggable: enabled,
    "data-drag": from === index ? "from" : over === index ? "over" : undefined,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = "move";
      // Firefox only starts a drag that carries data.
      event.dataTransfer.setData("text/x-order", String(index));
      setFrom(index);
    },
    onDragOver: (event: DragEvent) => {
      if (from === null) return;
      event.preventDefault();
      setOver(index);
    },
    onDrop: (event: DragEvent) => {
      if (from === null) return;
      event.preventDefault();
      if (from !== index) move(from, index);
      end();
    },
    onDragEnd: end,
  });
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
