"use client";
import { LayoutDashboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getTool, tools } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { Silk } from "@/visual/components/Silk";
import { cn } from "@/visual/lib/cn";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { COLUMNS, isTool, type Block } from "@/visual/lib/layout";
import { DEFAULT_PREFS, prefs as prefsStore } from "@/visual/lib/prefs";
import { arranging, toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { ArrangeBar } from "./ArrangeBar";
import { Bench } from "./Bench";
import { BlockFrame } from "./BlockFrame";
import { Categories, GuideTeasers, Popular, Why } from "./Sections";
import { ToolPanel } from "./ToolPanel";
import { reveal, useArrivals } from "./useArrivals";

/** Height of one grid row in home.css. Blocks side by side span as many as they need, so short ones stack beside tall ones. */
const ROW = 8;

/** Takes text and files when the page has no tabs. */
function Receiver({ own }: { own: string[] }) {
  const router = useRouter();
  useArrivals({
    current: null,
    show: (slug) => (own.includes(slug) ? reveal(slug) : router.push(`/tools/${slug}`)),
    say: toast,
  });
  return null;
}

/** Counts the rows each block needs. Only a page with blocks side by side needs this. */
function useRows(active: boolean, home: Block[]) {
  const grid = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!active) return;
    const found = new Map<string, number>();
    let frame = 0;
    const observer = new ResizeObserver((entries) => {
      for (const { target, borderBoxSize } of entries) found.set(target.parentElement!.dataset.block!, Math.ceil(borderBoxSize[0].blockSize / ROW));
      // In the next frame: changing sizes while they are being reported is an error in some browsers.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setRows((current) => ({ ...current, ...Object.fromEntries(found) })));
    });
    grid.current!.querySelectorAll(".block-body").forEach((body) => observer.observe(body));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [active, home]);
  return [grid, active ? rows : {}] as const;
}

export function Home() {
  useEarlyInput();
  const prefs = useStore(prefsStore, DEFAULT_PREFS);
  const editing = useStore(arranging, false);
  const [landing, setLanding] = useState<{ id: string; after: boolean } | null>(null);
  const { home } = prefs;
  const own = home.filter((block) => isTool(block.id)).map((block) => block.id);
  const has = (id: string) => home.some((block) => block.id === id);
  const beside = home.some((block) => block.w < COLUMNS);
  const [grid, rows] = useRows(beside, home);

  useEffect(() => {
    if (!editing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) arranging.set(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);
  // Leaving the page ends arranging.
  useEffect(() => () => arranging.set(false), []);

  const part = (id: string) => {
    if (id === "headline")
      return (
        <div className="headline">
          <h1>Small jobs, finished fast.</h1>
          <p>Paste, drop or type. {tools.length} tools, all in your browser.</p>
        </div>
      );
    if (id === "tabs") return <Bench own={own} />;
    if (id === "categories") return <Categories />;
    if (id === "popular") return <Popular />;
    if (id === "why") return <Why />;
    if (id === "guides") return <GuideTeasers />;
    return <ToolPanel tool={getTool(id)!} />;
  };
  return (
    <div className="home">
      <Silk kind="ribbon" startAt={9} />
      {(editing || !has("headline")) && <h1 className="sr-only">{editing ? "Arrange your home page" : "TotumForge"}</h1>}
      {!has("tabs") && <Receiver own={own} />}
      {/* A saved layout stays hidden for the moment before it loads, so the usual one never flashes. */}
      <div className={cn("blocks", beside && "beside")} data-ready={prefs !== DEFAULT_PREFS || undefined} ref={grid}>
        {home.map((block, i) => (
          <BlockFrame
            key={block.id}
            block={block}
            place={i}
            count={home.length}
            editing={editing}
            rows={rows[block.id]}
            landing={landing}
            onLanding={setLanding}
          >
            {part(block.id)}
          </BlockFrame>
        ))}
      </div>
      {editing && <ArrangeBar home={home} />}
      {!editing && !has("tabs") && (
        <div className="arrange-again">
          <Button variant="ghost" icon={LayoutDashboard} onClick={() => arranging.set(true)}>
            Arrange this page
          </Button>
        </div>
      )}
    </div>
  );
}
