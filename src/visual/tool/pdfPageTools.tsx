"use client";
import { ChevronLeft, ChevronRight, RotateCw, Trash2, Undo2 } from "lucide-react";
import { parsePages, type EngineFile, type OptionValues } from "@/bridge";
import { IconButton } from "@/visual/components/controls";
import { PdfPages } from "@/visual/components/PdfPages";
import { toast } from "@/visual/lib/ui";

/** "1-3, 8" for 1, 2, 3 and 8, in the order given. */
export function toRanges(pages: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; ) {
    let end = i;
    while (pages[end + 1] === pages[end] + 1) end++;
    parts.push(end - i > 1 ? `${pages[i]}-${pages[end]}` : pages.slice(i, end + 1).join(", "));
    i = end + 1;
  }
  return parts.join(", ");
}

/** The pages an option names, from 1. Null while what is typed there is not yet a range. */
function named(value: unknown, total: number): number[] | null {
  try {
    return parsePages(String(value ?? ""), total, "this file").map((index) => index + 1);
  } catch {
    return null;
  }
}

interface Props {
  file: EngineFile;
  password?: string;
  options: OptionValues;
  onOptions: (options: OptionValues) => void;
}

/** Pick the pages to keep or remove by clicking them. */
export function PickPages({ file, password, options, onOptions }: Props) {
  const chosen = (total: number) => new Set(named(options.pages, total) ?? []);
  return (
    <PdfPages
      file={file}
      password={password}
      label={`Pages of ${file.name}. The marked ones will be ${options.mode === "remove" ? "removed" : "kept"}.`}
      look={(page, _, total) => {
        const selected = chosen(total).has(page);
        return { selected, removed: selected && options.mode === "remove" };
      }}
      onToggle={(page, total) => {
        const next = chosen(total);
        if (!next.delete(page)) next.add(page);
        // An empty box means every page, so the last mark stays.
        if (!next.size) return toast("Keep at least one page marked.");
        onOptions({ ...options, pages: toRanges([...next].sort((a, b) => a - b)) });
      }}
    />
  );
}

/** Move, turn and drop pages on their pictures. Each change is written into the options. */
export function ArrangePages({ file, password, options, onOptions }: Props) {
  const natural = (total: number) => Array.from({ length: total }, (_, i) => i + 1);
  const order = (total: number) => named(options.order, total) ?? natural(total);
  /** A page left out of a typed order is dropped too, so it is shown at the end, struck out. */
  const shown = (total: number) => [...order(total), ...natural(total).filter((page) => !order(total).includes(page))];
  const list = (id: string, total: number) => new Set(String(options[id] ?? "").trim() ? (named(options[id], total) ?? []) : []);
  const write = (id: string, pages: Set<number>) => onOptions({ ...options, [id]: toRanges([...pages].sort((a, b) => a - b)) });
  return (
    <PdfPages
      file={file}
      password={password}
      label={`Pages of ${file.name}`}
      order={shown}
      look={(page, index, total) => {
        const current = order(total);
        const dropped = list("delete", total);
        const turned = list("rotate", total);
        const removed = dropped.has(page) || !current.includes(page);
        const move = (by: number) => {
          const next = [...current];
          [next[index], next[index + by]] = [next[index + by], next[index]];
          onOptions({ ...options, order: next.join() === natural(total).join() ? "" : toRanges(next) });
        };
        const toggle = (id: "delete" | "rotate", set: Set<number>) => {
          if (!set.delete(page)) set.add(page);
          write(id, set);
        };
        return {
          removed,
          turn: turned.has(page) ? Number(options.angle) : 0,
          actions: (
            <span className="page-actions">
              <IconButton icon={ChevronLeft} label={`Move page ${page} earlier`} disabled={!index || index >= current.length} onClick={() => move(-1)} />
              <IconButton icon={RotateCw} label={`Turn page ${page}`} aria-pressed={turned.has(page)} onClick={() => toggle("rotate", turned)} />
              <IconButton
                icon={removed ? Undo2 : Trash2}
                label={removed ? `Bring page ${page} back` : `Delete page ${page}`}
                onClick={() => (current.includes(page) ? toggle("delete", dropped) : onOptions({ ...options, order: toRanges([...current, page]) }))}
              />
              <IconButton icon={ChevronRight} label={`Move page ${page} later`} disabled={index >= current.length - 1} onClick={() => move(1)} />
            </span>
          ),
        };
      }}
    />
  );
}
