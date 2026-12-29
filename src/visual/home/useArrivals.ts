import { useEffect, useRef } from "react";
import { detect, getTool, toolsForFiles, type EngineFile } from "@/bridge";
import { rank } from "@/visual/lib/categories";
import { prepare } from "@/visual/lib/sessions";
import { NOTHING, smartInput } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";

export const FALLBACK = "word-counter";

/** Tools made for these files come before the ones that take any file at all. */
export const fitting = (files: EngineFile[]) => {
  const fits = toolsForFiles(files);
  // Among those, the ones people reach for most come first, so a new tool does not take a drop from them.
  // The converter for any file is the fallback: a tool made for this kind of file does more with it.
  const general = (slug: string) => Number(slug === "convert-anything");
  const made = fits
    .filter((tool) => tool.inputs[0]?.kind === "files")
    .sort((a, b) => general(a.slug) - general(b.slug) || (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
  return [...made, ...fits.filter((tool) => !made.includes(tool))];
};

interface Place {
  /** The tool that is open now, which keeps text and files that no other tool fits better. */
  current: string | null;
  /** Shows a tool that already holds what arrived. */
  show: (slug: string, files: EngineFile[]) => void;
  say: (message: string) => void;
}

/** Sends text to the tool that fits it. */
export async function takeText(text: string, { current, show }: Place) {
  const [best] = await detect(text).catch(() => []);
  const takesText = current && getTool(current)?.inputs[0]?.kind === "text";
  const target = best?.slug ?? (takesText ? current : FALLBACK);
  prepare(target, { text, options: best?.options });
  show(target, []);
}
function takeFiles(files: EngineFile[], { current, show, say }: Place, at?: string) {
  const fits = fitting(files);
  const target = fits.find((tool) => tool.slug === at) ?? fits.find((tool) => tool.slug === current) ?? fits[0];
  if (!target) return say(`No tool here takes ${files.length === 1 ? "this kind of file" : "all of these files"} yet.`);
  prepare(target.slug, { files });
  show(target.slug, files);
}

/** A drop or a paste can happen on any page. It waits in the store until the home page is on screen. */
export function useArrivals(place: Place) {
  const incoming = useStore(smartInput, NOTHING);
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  });
  useEffect(() => {
    const { text, files, at } = incoming;
    if (!text && !files.length) return;
    smartInput.set(NOTHING);
    if (files.length) takeFiles(files, latest.current, at);
    else if (at && getTool(at)?.inputs[0]?.kind === "text") {
      prepare(at, { text });
      latest.current.show(at, []);
    } else void takeText(text, latest.current);
  }, [incoming]);
}

/** Brings a tool with its own panel into view and marks it for a moment. */
export function reveal(slug: string) {
  const panel = document.querySelector<HTMLElement>(`[data-block="${slug}"]`);
  panel?.scrollIntoView({ block: "nearest" });
  panel?.querySelector<HTMLElement>("textarea, .output, .drop-area button")?.focus({ preventScroll: true });
}
