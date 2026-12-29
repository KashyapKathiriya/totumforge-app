"use client";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { startLibrary } from "@/visual/lib/library";
import { startPrefs } from "@/visual/lib/prefs";
import { Footer } from "./Footer";
import { Offline } from "./Offline";
import { Palette } from "./Palette";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Sidebar } from "./Sidebar";
import { Toast } from "./Toast";
import { KeepFocus } from "./KeepFocus";
import { ConsoleBar, Explorer, FootLine, Rail, StatusBar, TabBar } from "./Layouts";
import { Tooltip } from "./Tooltip";
import { TopNav } from "./TopNav";
import { useIncoming } from "./useIncoming";
import { useShortcuts } from "./useShortcuts";

/** After a link in the page takes focus with it, the new page gets it, so the next Tab starts there. */
function FollowFocus() {
  const path = usePathname();
  const last = useRef(path);
  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    if (document.activeElement === document.body) document.getElementById("main")?.focus({ preventScroll: true });
  }, [path]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const dragging = useIncoming();
  useShortcuts();
  useEffect(() => startPrefs(), []);
  useEffect(() => startLibrary(), []);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <TopNav />
      <ConsoleBar />
      <div className="shell">
        <Sidebar />
        <Rail />
        <Explorer />
        <div className="column">
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <FootLine />
        </div>
      </div>
      <StatusBar />
      <TabBar />
      <Palette />
      <ShortcutsDialog />
      <Toast />
      <KeepFocus />
      <Tooltip />
      {/* Reading the address needs a boundary on routes that are not known in advance. */}
      <Suspense>
        <FollowFocus />
        <Offline />
      </Suspense>
      {dragging && <div className="drop-overlay">Drop to open</div>}
    </>
  );
}
