"use client";
import { useEffect, useRef } from "react";
import { DEFAULT_PREFS, flowOf, prefs } from "@/visual/lib/prefs";
import { startSilk, type SilkKind } from "@/visual/lib/silk";
import { useIsDark } from "@/visual/lib/useIsDark";
import { useStore } from "@/visual/lib/useStore";

/** Moving color behind a page or a panel. It holds still while someone works, or when they prefer less motion. */
export function Silk({ kind, startAt = 0, still = false }: { kind: SilkKind; startAt?: number; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { accent, motion } = useStore(prefs, DEFAULT_PREFS);
  const dark = useIsDark();
  const look = { colors: flowOf(accent, dark), dark, still: still || !motion };
  const latest = useRef(look);
  const silk = useRef<ReturnType<typeof startSilk>>(null);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const started = startSilk(canvas.current!, kind, startAt, () => ({ ...latest.current, still: latest.current.still || calm.matches }));
    silk.current = started;
    if (!started) return void canvas.current!.classList.add("flat");
    calm.addEventListener("change", started.update);
    return () => {
      calm.removeEventListener("change", started.update);
      started.stop();
      silk.current = null;
    };
  }, [kind, startAt]);
  useEffect(() => {
    latest.current = { colors: flowOf(accent, dark), dark, still: still || !motion };
    silk.current?.update();
  }, [accent, dark, still, motion]);

  return <canvas ref={canvas} className={`silk ${kind}`} aria-hidden />;
}
