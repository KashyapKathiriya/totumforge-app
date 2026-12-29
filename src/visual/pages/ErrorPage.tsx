"use client";
import { buttonVariants } from "@/visual/components/ui/button";
import { useEffect } from "react";
import { Button } from "@/visual/components/controls";

/** A tab left open across a new release asks for files that are gone. Loading the page again fetches the new ones. */
const OUTDATED = /ChunkLoadError|Loading chunk|Failed to load chunk|dynamically imported module|importing a module script failed/i;
const RELOADED = "totumforge-reloaded";

export function ErrorPage({ error, retry }: { error: Error; retry: () => void }) {
  const outdated = OUTDATED.test(`${error.name} ${error.message}`);
  useEffect(() => {
    if (!outdated || !navigator.onLine) return;
    try {
      // Once a minute at most, so a lasting fault cannot reload for ever.
      if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < 60_000) return;
      sessionStorage.setItem(RELOADED, String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  }, [outdated]);
  return (
    <div className="empty-state" role="alert">
      <h1>Something went wrong</h1>
      <p>{outdated ? "This tab is older than the site. Reload to get the new version." : "Your saved work is safe on this device."}</p>
      <div className="row">
        <Button variant="default" onClick={outdated ? () => location.reload() : retry}>
          {outdated ? "Reload" : "Try again"}
        </Button>
        {/* A full page load, so that nothing of the failed state is carried over. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className={buttonVariants()} href="/">
          Home
        </a>
      </div>
    </div>
  );
}
