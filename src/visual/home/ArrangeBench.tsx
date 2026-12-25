"use client";
import { ChevronDown, ChevronUp, PanelTop, Plus, X } from "lucide-react";
import { getTool, tools } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { addBlock } from "@/visual/lib/homeLayout";
import { currentLibrary, isPinned, pin, unpin, updateLibrary } from "@/visual/lib/library";
import { palette, toast } from "@/visual/lib/ui";
import { moveItem, useDragOrder } from "@/visual/lib/useDragOrder";

/** Chooses which tools have a tab, and their order. */
export function ArrangeBench({ bench }: { bench: string[] }) {
  // Pinned tools with their own panel are not listed here, so the places differ from those in the library.
  const move = (from: number, to: number) =>
    updateLibrary((l) => ({ ...l, bench: moveItem(l.bench, l.bench.indexOf(bench[from]), l.bench.indexOf(bench[to])) }));
  const drag = useDragOrder(move);
  const add = () => palette.set({ title: "Add a tab", from: tools.filter((tool) => !isPinned(tool.slug)), pick: (tool) => pin(tool.slug) });
  return (
    <div className="arrange">
      <ol aria-label="Tools on your bench">
        {bench.map((slug, i) => {
          const { name } = getTool(slug)!;
          return (
            <li key={slug} {...drag(i)}>
              <Glyph tool={slug} />
              <span className="name grow clip">{name}</span>
              <IconButton icon={ChevronUp} label={`Move ${name} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)} />
              <IconButton icon={ChevronDown} label={`Move ${name} later`} disabled={i === bench.length - 1} onClick={() => move(i, i + 1)} />
              <IconButton icon={PanelTop} label={`Give ${name} its own panel`} onClick={() => addBlock(slug)} />
              <IconButton
                icon={X}
                label={`Remove ${name}`}
                onClick={() => {
                  const at = currentLibrary().bench.indexOf(slug);
                  unpin(slug);
                  toast(`${name} removed from your bench`, () => pin(slug, at));
                }}
              />
            </li>
          );
        })}
      </ol>
      <div className="row">
        <Button icon={Plus} onClick={add} disabled={tools.every((tool) => isPinned(tool.slug))}>
          Add a tab
        </Button>
      </div>
    </div>
  );
}
