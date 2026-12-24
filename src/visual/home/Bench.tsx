"use client";
import { ArrowRight, LayoutList, Pin } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { detect, getTool, toolsForFiles, type EngineFile, type Suggestion } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { shortName } from "@/visual/lib/categories";
import { DEFAULT_LIBRARY, isPinned, library, pin } from "@/visual/lib/library";
import { getSession, prepare, useSession } from "@/visual/lib/sessions";
import { smartInput } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { ToolBody } from "@/visual/tool/ToolPage";
import { ArrangeBench } from "./ArrangeBench";

const FALLBACK = "word-counter";
const MAX_OFFERS = 3;
const DETECT_DELAY = 250;

/** Tools made for these files come before the ones that take any file at all. */
const fitting = (files: EngineFile[]) => {
  const fits = toolsForFiles(files);
  const made = fits.filter((tool) => tool.inputs[0]?.kind === "files");
  return [...made, ...fits.filter((tool) => !made.includes(tool))];
};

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

/** The pinned tools, one tab each, ready to use. Text and files that arrive go to the tool that fits them. */
export function Bench() {
  const saved = useStore(library, null) ?? DEFAULT_LIBRARY;
  const incoming = useStore(smartInput, { text: "", files: [] });
  const [chosen, setChosen] = useState<string | null>(null);
  const [arranging, setArranging] = useState(false);
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<EngineFile[]>([]);
  const panel = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const { bench } = saved;
  const slug = chosen ?? bench[0] ?? FALLBACK;
  const tool = getTool(slug)!;
  const shown = bench.includes(slug) ? bench : [...bench, slug];
  const { text, offers } = useOffers(slug, files);

  const open = useCallback((next: string) => {
    setChosen(next);
    setArranging(false);
    setFiles([]);
    setMessage("");
  }, []);
  const latest = useRef(slug);
  useEffect(() => {
    latest.current = slug;
  }, [slug]);

  const takeText = useCallback(
    async (text: string) => {
      const [best] = await detect(text).catch(() => []);
      const takesText = getTool(latest.current)?.inputs[0]?.kind === "text";
      const target = best?.slug ?? (takesText ? latest.current : FALLBACK);
      prepare(target, { text, options: best?.options });
      open(target);
    },
    [open],
  );
  const takeFiles = useCallback(
    (files: EngineFile[]) => {
      const fits = fitting(files);
      const target = fits.find((other) => other.slug === latest.current) ?? fits[0];
      if (!target) return setMessage(`No tool here takes ${files.length === 1 ? "this kind of file" : "all of these files"} yet.`);
      prepare(target.slug, { files });
      open(target.slug);
      setFiles(files);
    },
    [open],
  );
  // A drop or a paste can happen on any page. It waits in the store until this panel is on screen.
  useEffect(() => {
    const { text, files } = incoming;
    if (!text && !files.length) return;
    smartInput.set({ text: "", files: [] });
    const take = async () => (files.length ? takeFiles(files) : takeText(text));
    void take();
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [incoming, takeText, takeFiles]);

  // Pasting over everything in the box means something new, so it may belong in another tool.
  const onPaste = (event: ClipboardEvent) => {
    const area = event.target;
    const pasted = event.clipboardData.getData("text");
    if (!(area instanceof HTMLTextAreaElement) || !pasted || event.clipboardData.files.length) return;
    if (area.selectionEnd - area.selectionStart < area.value.length) return;
    event.preventDefault();
    void takeText(pasted);
  };
  const accept = (offer: Suggestion) => {
    const given = files.length ? { files } : { text, options: offer.options };
    // The files may already be there from an earlier look.
    const has = getSession(offer.slug).files.some((entry) => files.includes(entry.file));
    if (!has) prepare(offer.slug, given);
    const kept = files;
    open(offer.slug);
    setFiles(kept);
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
    open(shown[target]);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[target].focus({ preventScroll: true });
  };

  return (
    <section className="bench" aria-label="Bench" ref={panel} onPaste={onPaste}>
      <div className="tabs" role="tablist" aria-label="Tools on your bench" ref={tabs} onKeyDown={onTabKey}>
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
      <div className="tool on-bench" id="bench-tool" role="tabpanel" aria-labelledby={`tab-${slug}`}>
        {arranging ? <ArrangeBench bench={bench} onDone={() => setArranging(false)} /> : <ToolBody key={slug} tool={tool} onBench />}
      </div>
      <footer>
        {offers.length > 0 && !arranging ? (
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
        {!arranging && (
          <Button variant="ghost" icon={LayoutList} onClick={() => setArranging(true)}>
            Arrange
          </Button>
        )}
        <Link className="button ghost" href={`/tools/${slug}`}>
          All options
          <ArrowRight aria-hidden />
        </Link>
      </footer>
    </section>
  );
}
