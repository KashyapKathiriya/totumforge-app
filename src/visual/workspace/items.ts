"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { KINDS, workspace, type AppId, type FileMeta } from "@/bridge/workspace";
import { fileHref, SHARED, type SharedKind } from "./apps";
import { changes } from "./files";
import { bringOldSaves } from "./migrate";

/** One row in a list of files, whichever engine keeps it. */
export interface Item {
  id: string;
  kind: string;
  app: AppId;
  name: string;
  folder: string;
  updated: number;
  size?: number;
  starred: boolean;
  trashed?: number;
  /** A document or board: kept by the collaboration engine, which has no folders or trash. */
  shared?: SharedKind;
  href: string;
}

const fromFile = (file: FileMeta): Item => ({ ...file, app: KINDS[file.kind]!.app, href: fileHref(file.kind, file.id) });

async function sharedItems(query: string): Promise<Item[]> {
  const { collab } = await import("@/bridge/collab");
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (await collab.list())
    .filter((doc) => terms.every((term) => doc.title.toLowerCase().includes(term)))
    .map((doc) => ({ id: doc.id, kind: doc.kind, shared: doc.kind, app: SHARED[doc.kind].app, name: doc.title, folder: "", updated: doc.updated, starred: false, href: fileHref(doc.kind, doc.id) }));
}

export async function loadItems({ query = "", trashed = false } = {}) {
  await bringOldSaves();
  const files = trashed ? await workspace.list({ trashed }) : await workspace.search(query);
  const shared = trashed ? [] : await sharedItems(query).catch(() => []);
  return [...files.map(fromFile), ...shared].sort((a, b) => b.updated - a.updated);
}

/** Null until read. Reads again whenever a file changes, here or in another tab. */
export function useItems(query = "", trashed = false) {
  const version = useSyncExternalStore(changes.subscribe, changes.get, changes.get);
  const [state, setState] = useState<{ items: Item[]; folders: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([loadItems({ query, trashed }), workspace.folders()]).then(
      ([items, folders]) => live && setState({ items, folders }),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [query, trashed, version]);
  return { ...state, failed };
}

export function when(at: number, now = Date.now()) {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(new Date(at).getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}
export const bytes = (size: number) => (size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`);
