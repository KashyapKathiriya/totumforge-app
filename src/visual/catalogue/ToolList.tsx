"use client";
import { Pin } from "lucide-react";
import Link from "next/link";
import type { ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { IconButton } from "@/visual/components/controls";
import { cn } from "@/visual/lib/cn";
import { DEFAULT_LIBRARY, isPinned, library, pin, unpin } from "@/visual/lib/library";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";

/** Marks the part of a text that was typed. */
function Marked({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/** Tools as rows or as small tiles, each with its pin. */
export function ToolList({ tools, query = "", tiles = false }: { tools: ToolDeclaration[]; query?: string; tiles?: boolean }) {
  const { bench } = useStore(library, null) ?? DEFAULT_LIBRARY;
  return (
    <ul className={cn("tool-list", tiles && "tiles")}>
      {tools.map((tool) => {
        const pinned = isPinned(tool.slug, bench);
        const toggle = () => {
          if (!pinned) {
            pin(tool.slug);
            return toast(`${tool.name} is on your bench`);
          }
          unpin(tool.slug);
          toast(`${tool.name} removed from your bench`, () => pin(tool.slug, bench.indexOf(tool.slug)));
        };
        return (
          <li key={tool.slug}>
            <Link href={`/tools/${tool.slug}`}>
              <Glyph tool={tool.slug} />
              <span className="tool-text">
                <b className="tool-name">
                  <Marked text={tool.name} query={query} />
                </b>
                <span className="tool-description">
                  <Marked text={tool.description} query={query} />
                </span>
              </span>
            </Link>
            <IconButton icon={Pin} label={`Pin ${tool.name}`} aria-pressed={pinned} className={pinned ? "on" : undefined} onClick={toggle} />
          </li>
        );
      })}
    </ul>
  );
}
