"use client";
import { Zap } from "lucide-react";
import { DEFAULT_PREFS, prefs, togglePower } from "@/visual/lib/prefs";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";

/** Turns power mode on and off. Its look follows data-power on the page, so it is right before React starts. */
export function PowerButton({ className = "" }: { className?: string }) {
  const { power } = useStore(prefs, DEFAULT_PREFS);
  return (
    <button
      type="button"
      className={`power-button ${className}`}
      aria-label="Power mode"
      aria-pressed={power}
      data-tip={power ? "Power mode is on" : "Power mode: more settings and tools"}
      onClick={() => {
        const on = togglePower();
        toast(on ? "Power mode on: presets, pipelines, arranging and every setting" : "Simple mode: only what most people need", togglePower);
      }}
    >
      <Zap aria-hidden />
      <span>Power</span>
    </button>
  );
}
