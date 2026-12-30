"use client";
import { buttonVariants } from "@/visual/components/ui/button";
import { ArrowRight, ChevronDown, LayoutList, Pin } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { detect, getTool, type EngineFile, type Suggestion } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { shortName } from "@/visual/lib/categories";
import { DEFAULT_LIBRARY, isPinned, library, pin } from "@/visual/lib/library";
import { getSession, prepare, useSession } from "@/visual/lib/sessions";
import { arranging } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { ToolBody } from "@/visual/tool/ToolPage";
import { ArrangeBench } from "./ArrangeBench";
import { FALLBACK, fitting, reveal, takeText, useArrivals } from "./useArrivals";

const MAX_OFFERS = 3;
const DETECT_DELAY = 250;
/** The same number as in home.css. */
const PHONE_TABS = 3;

/** Other tools that suit what is in the open tool. */
function useOffers(slug: string, files: EngineFile[]) {
  const input = getTool(slug)!.inputs[0];
  const [session] = useSession(slug);
  const text = input?.kind === "text" && typeof session.inputs[input.id] === "string" ? (session.inputs[input.id] as string) : "";
  const [found, setFound] = useState<{ text: string; list: Suggestion[] }>({ text: "", list: [] });
  useEffect(() => {
    if (!text.trim()) return;
    let current = true;
    const timer = setTimeout(() => {
      detect(text).then(
        (list) => current && setFound({ text, list }),
        () => {
          // Without a suggestion the open tool still works.
        },
      );
    }, DETECT_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text]);
  // Offers for older text would be wrong. When the open tool already fits best, there is nothing to offer.
  const forText = text.trim() && found.text === text && found.list[0]?.slug !== slug ? found.list : [];
  const forFiles: Suggestion[] = files.length ? fitting(files).map((tool) => ({ slug: tool.slug, why: "" })) : [];
  return { text, offers: [...forText, ...forFiles].filter((offer) => offer.slug !== slug).slice(0, MAX_OFFERS) };
}

/** The pinned tools, one tab each, ready to use. Tools in `own` have a panel of their own on the page, so they are not here. */
export function Bench({ own }: { own: string[] }) {
  const saved = useStore(library, null) ?? DEFAULT_LIBRARY;
  const editing = useStore(arranging);
  const [chosen, setChosen] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<EngineFile[]>([]);
  /** A phone has room for three tabs until the rest are asked for. */
  const [allTabs, setAllTabs] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const bench = saved.bench.filter((id) => !own.includes(id));
  const slug = (chosen && !own.includes(chosen) ? chosen : bench[0]) ?? FALLBACK;
  const tool = getTool(slug)!;
  const shown = bench.includes(slug) ? bench : [...bench, slug];
  const { text, offers } = useOffers(slug, files);
  const folded = shown.filter((id, i) => i >= PHONE_TABS && id !== slug).length;

  const open = useCallback((next: string) => {
    setChosen(next);
    setFiles([]);
    setMessage("");
  }, []);
  const place = {
    current: slug,
    show: (target: string, files: EngineFile[]) => {
      if (own.includes(target)) return reveal(target);
      open(target);
      setFiles(files);
      panel.current?.scrollIntoView({ block: "nearest" });
    },
    say: setMessage,
  };
  useArrivals(place);

  // Pasting over everything in the box means something new, so it may belong in another tool.
  const onPaste = (event: ClipboardEvent) => {
    const area = event.target;
    const pasted = event.clipboardData.getData("text");
    if (!(area instanceof HTMLTextAreaElement) || !pasted || event.clipboardData.files.length) return;
    if (area.selectionEnd - area.selectionStart < area.value.length) return;
    event.preventDefault();
    void takeText(pasted, place);
  };
  const accept = (offer: Suggestion) => {
    const given = files.length ? { files } : { text, options: offer.options };
    // The files may already be there from an earlier look.
    const has = getSession(offer.slug).files.some((entry) => files.includes(entry.file));
    if (!has) prepare(offer.slug, given);
    place.show(offer.slug, files);
  };

  useEffect(() => {
    const tab = tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab) tabs.current!.scrollTo({ left: tab.offsetLeft - (tabs.current!.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [slug]);
  const onTabKey = (event: KeyboardEvent) => {
    const at = shown.indexOf(slug);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: shown.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + shown.length) % shown.length;
    // A folded tab can only take the focus once it is the open one.
    flushSync(() => open(shown[target]));
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[target].focus({ preventScroll: true });
  };

  return (
    <section className="bench" aria-label="Bench" ref={panel} onPaste={onPaste}>
      <div className="tab-bar">
        <div className="tabs" data-all={allTabs || undefined} role="tablist" aria-label="Tools on your bench" ref={tabs} onKeyDown={onTabKey}>
          {shown.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={id === slug}
              aria-controls="bench-tool"
              tabIndex={id === slug ? 0 : -1}
              onClick={() => open(id)}
            >
              <Glyph tool={id} />
              {shortName(getTool(id)!)}
            </button>
          ))}
        </div>
        {(folded > 0 || allTabs) && (
          <button type="button" className="tabs-more" aria-expanded={allTabs} onClick={() => setAllTabs((all) => !all)}>
            {allTabs ? "Fewer" : `+${folded}`}
            <ChevronDown aria-hidden />
          </button>
        )}
      </div>
      <div className="tool on-bench" data-tool={slug} id="bench-tool" role="tabpanel" aria-labelledby={`tab-${slug}`}>
        {editing ? <ArrangeBench bench={bench} /> : <ToolBody key={slug} tool={tool} onBench />}
      </div>
      <footer>
        {offers.length > 0 && !editing ? (
          <div className="offers" role="group" aria-label="Matching tools">
            {offers.map((offer) => (
              <Button key={offer.slug} onClick={() => accept(offer)}>
                <Glyph tool={offer.slug} />
                Open in {getTool(offer.slug)!.name}
              </Button>
            ))}
          </div>
        ) : (
          <p className="caption grow" role="status">
            {message || "Paste or drop anything on this page. It opens in the tool that fits."}
          </p>
        )}
        <span className="grow" />
        {!isPinned(slug, bench) && (
          <Button variant="ghost" icon={Pin} onClick={() => pin(slug)}>
            Pin to bench
          </Button>
        )}
        {!editing && (
          <Button variant="ghost" className="power-only" icon={LayoutList} onClick={() => arranging.set(true)}>
            Arrange
          </Button>
        )}
        <Link className={buttonVariants({ variant: "ghost" })} href={`/tools/${slug}`}>
          All options
          <ArrowRight aria-hidden />
        </Link>
      </footer>
    </section>
  );
}
