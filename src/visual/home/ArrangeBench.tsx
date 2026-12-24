"use client";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { getTool, tools } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { isPinned, pin, unpin, updateLibrary } from "@/visual/lib/library";
import { palette, toast } from "@/visual/lib/ui";
import { moveItem, useDragOrder } from "@/visual/lib/useDragOrder";

/** Chooses which tools are on the bench, and their order. */
export function ArrangeBench({ bench, onDone }: { bench: string[]; onDone: () => void }) {
  const move = (from: number, to: number) => updateLibrary((l) => ({ ...l, bench: moveItem(bench, from, to) }));
  const drag = useDragOrder(move);
  const add = () => palette.set({ title: "Add to bench", from: tools.filter((tool) => !isPinned(tool.slug, bench)), pick: (tool) => pin(tool.slug) });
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
              <IconButton
                icon={X}
                label={`Remove ${name}`}
                onClick={() => {
                  unpin(slug);
                  toast(`${name} removed from your bench`, () => pin(slug, i));
                }}
              />
            </li>
          );
        })}
      </ol>
      <div className="row">
        <Button icon={Plus} onClick={add} disabled={bench.length === tools.length}>
          Add tool
        </Button>
        <Button variant="primary" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
