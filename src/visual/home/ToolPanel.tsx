"use client";
import { buttonVariants } from "@/visual/components/ui/button";
import { Maximize2 } from "lucide-react";
import Link from "next/link";
import type { ToolDeclaration } from "@/bridge";
import { Glyph } from "@/visual/components/Glyph";
import { ToolBody } from "@/visual/tool/ToolPage";
import { activate } from "@/visual/tool/useActiveTool";

/** A tool with its own place on the home page. */
export function ToolPanel({ tool }: { tool: ToolDeclaration }) {
  const use = () => activate(tool.slug);
  return (
    <section className="bench own" aria-label={tool.name} data-tool={tool.slug} onFocusCapture={use} onPointerDownCapture={use}>
      <header>
        <Glyph tool={tool.slug} />
        <h2 className="clip">{tool.name}</h2>
        <Link
          className={buttonVariants({ variant: "ghost", size: "icon" })}
          href={`/tools/${tool.slug}`}
          aria-label={`Open ${tool.name} with all options`}
          data-tip="All options"
        >
          <Maximize2 aria-hidden />
        </Link>
      </header>
      <div className="tool on-bench">
        <ToolBody tool={tool} onBench />
      </div>
    </section>
  );
}
