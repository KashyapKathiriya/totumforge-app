"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { keepTool, keepUrls, slugOf, startOffline } from "@/visual/lib/offline";

/** Registers the service worker, and tells it which pages were opened. */
export function Offline() {
  const pathname = usePathname();
  useEffect(() => startOffline(), []);
  // Moving inside the app does not load a page, so the service worker is asked to fetch it.
  useEffect(() => {
    keepUrls([pathname]);
    const slug = slugOf(pathname);
    if (slug) void keepTool(slug);
  }, [pathname]);
  return null;
}
