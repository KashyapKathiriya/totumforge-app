"use client";
import { Suspense, useEffect, type ReactNode } from "react";
import { startLibrary } from "@/visual/lib/library";
import { startPrefs } from "@/visual/lib/prefs";
import { Customize } from "./Customize";
import { Footer } from "./Footer";
import { Offline } from "./Offline";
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
      <TopNav />
      <main tabIndex={-1}>{children}</main>
      <Footer />
      <Customize />
      <Palette />
      <ShortcutsDialog />
      <Toast />
      <Tooltip />
      {/* Reading the address needs a boundary on routes that are not known in advance. */}
      <Suspense>
        <Offline />
      </Suspense>
      {dragging && <div className="drop-overlay">Drop to open</div>}
    </>
  );
}
