"use client";
import { FileRows } from "./FileRows";
import { useItems } from "./items";

/** The last few files, on the home page. */
export function Recent() {
  const { items, folders, failed } = useItems();
  if (failed) return <p className="ws-empty">This browser is not letting the site save anything, so files cannot be kept.</p>;
  if (!items)
    return (
      <p className="ws-empty" role="status">
        Opening your files
      </p>
    );
  if (!items.length) return <p className="ws-empty">Files you make are listed here. They stay in this browser.</p>;
  return <FileRows items={items.slice(0, 6)} folders={folders} label="Recent files" compact />;
}
