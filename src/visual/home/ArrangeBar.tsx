"use client";
import { Check, Plus, Undo2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { tools } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { addBlock, layoutMessage, replaceHome } from "@/visual/lib/homeLayout";
import { blockName, DEFAULT_HOME, isDefaultHome, LAYOUTS, sectionIds, type Block } from "@/visual/lib/layout";
import { currentLibrary } from "@/visual/lib/library";
import { arranging, palette } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { Workspaces } from "./Workspaces";

/** Stays at the bottom of the window while the page is arranged. */
export function ArrangeBar({ home }: { home: Block[] }) {
  const bar = useRef<HTMLElement>(null);
  const message = useStore(layoutMessage);
  const has = (id: string) => home.some((block) => block.id === id);
  const hidden = sectionIds.filter((id) => !has(id));
  const free = tools.filter((tool) => !has(tool.slug));
  useEffect(() => bar.current?.focus({ preventScroll: true }), []);
  return (
    <section className="arrange-bar" aria-label="Arrange the page" ref={bar} tabIndex={-1}>
      <div className="row">
        <p className="caption grow">
          <span className="hide-s">Drag a part by its name to move it, or by its corner to resize it. </span>Your layout is saved on this device.
        </p>
        <Button
          variant="ghost"
          icon={Undo2}
          disabled={isDefaultHome(home)}
          onClick={() => replaceHome(DEFAULT_HOME, "The page is back to how it came")}
        >
          Reset layout
        </Button>
        <Button variant="default" icon={Check} onClick={() => arranging.set(false)}>
          Done
        </Button>
      </div>
      <div className="row choices">
        {Object.entries(LAYOUTS).map(([key, { name, make }]) => (
          <Button key={key} variant="ghost" onClick={() => replaceHome(make(currentLibrary().bench), `Layout changed to ${name}`)}>
            {name}
          </Button>
        ))}
        <span className="divider" />
        <Button
          icon={Plus}
          disabled={!free.length}
          onClick={() => palette.set({ title: "Give a tool its own panel", from: free, pick: (tool) => addBlock(tool.slug) })}
        >
          Tool panel
        </Button>
        {hidden.map((id) => (
          <Button key={id} icon={Plus} onClick={() => addBlock(id)}>
            {blockName(id)}
          </Button>
        ))}
      </div>
      <Workspaces home={home} />
      <p className="sr-only" role="status">
        {message}
      </p>
    </section>
  );
}
