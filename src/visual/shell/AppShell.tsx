"use client";
import { useEffect, type ReactNode } from "react";
import { GlyphColors } from "@/visual/components/Glyph";
import { startLibrary } from "@/visual/lib/library";
import { startPrefs } from "@/visual/lib/prefs";
import { Customize } from "./Customize";
import { Palette } from "./Palette";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Toast } from "./Toast";
import { Tooltip } from "./Tooltip";
import { TopNav } from "./TopNav";
import { useIncoming } from "./useIncoming";
import { useShortcuts } from "./useShortcuts";

export function AppShell({ children }: { children: ReactNode }) {
  const dragging = useIncoming();
  useShortcuts();
  useEffect(() => startPrefs(), []);
  useEffect(() => startLibrary(), []);
  return (
    <>
      <GlyphColors />
      <TopNav />
      <main tabIndex={-1}>{children}</main>
      <Customize />
      <Palette />
      <ShortcutsDialog />
      <Toast />
      <Tooltip />
      {dragging && <div className="drop-overlay">Drop to open</div>}
    </>
  );
}
