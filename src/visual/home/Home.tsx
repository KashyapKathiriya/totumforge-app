"use client";
import { LayoutDashboard, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getTool } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { ColorSets, LookControl } from "@/visual/components/LookControls";
import { Silk } from "@/visual/components/Silk";
import { jobs } from "@/visual/lib/categories";
import { cn } from "@/visual/lib/cn";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { COLUMNS, isTool, type Block } from "@/visual/lib/layout";
import { DEFAULT_PREFS, prefs as prefsStore, type Prefs } from "@/visual/lib/prefs";
import { arranging, customizeOpen, toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { Logo } from "@/visual/shell/Logo";
import { ArrangeBar } from "./ArrangeBar";
import { Band } from "./Band";
import { Bench } from "./Bench";
import { BlockFrame } from "./BlockFrame";
import { ToolPanel } from "./ToolPanel";
import { reveal, useArrivals } from "./useArrivals";

/** Height of one grid row in home.css. Blocks side by side span as many as they need, so short ones stack beside tall ones. */
const ROW = 8;

const Yours = ({ prefs }: { prefs: Prefs }) => (
  <section className="yours" id="yours" aria-labelledby="yours-title">
    <h2 id="yours-title">
      Make it yours. <span>Every change applies to the whole site and stays on this device.</span>
    </h2>
    <ColorSets accent={prefs.accent} />
    <LookControl name="theme" prefs={prefs} />
    <LookControl name="font" prefs={prefs} />
    <LookControl name="size" prefs={prefs} />
    <LookControl name="radius" prefs={prefs} />
    <div className="row">
      <Button icon={LayoutDashboard} onClick={() => arranging.set(true)}>
        Arrange this page
      </Button>
      <Button icon={SlidersHorizontal} onClick={() => customizeOpen.set(true)}>
        All settings
      </Button>
    </div>
  </section>
);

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
    const observer = new ResizeObserver((entries) => {
      const sizes = entries.map(({ target, borderBoxSize }) => [target.parentElement!.dataset.block!, Math.ceil(borderBoxSize[0].blockSize / ROW)]);
      setRows((current) => ({ ...current, ...Object.fromEntries(sizes) }));
    });
    grid.current!.querySelectorAll(".block-body").forEach((body) => observer.observe(body));
    return () => observer.disconnect();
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
        <h1>
          Small jobs, finished fast. <span>Paste, drop or type, and the result is ready before you look for a tool.</span>
        </h1>
      );
    if (id === "tabs") return <Bench own={own} />;
    if (id === "yours") return <Yours prefs={prefs} />;
    const band = jobs.findIndex((job) => id === `band-${job.id}`);
    if (band >= 0) return <Band job={jobs[band]} startAt={30 + band * 23} flip={band % 2 === 1} />;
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
      <footer className="site-foot">
        <Link className="logo" href="/">
          <Logo />
          <span>TotumForge</span>
        </Link>
        <p>Your files and text stay on this device, unless you send them to a model you connect.</p>
        {!editing && (
          <Button variant="ghost" icon={LayoutDashboard} onClick={() => arranging.set(true)}>
            Arrange this page
          </Button>
        )}
      </footer>
    </div>
  );
}
