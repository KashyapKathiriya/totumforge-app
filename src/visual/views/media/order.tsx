"use client";
/** The list of files to join, in the order they will play. */
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { formatBytes } from "@/bridge";
import { IconButton } from "@/visual/components/controls";
import type { Files } from "./kit";

export function OrderList({ files }: { files: Files }) {
  const move = (at: number, by: number) => {
    const next = [...files.files];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    files.setFiles(next);
  };
  const remove = (id: number) => {
    URL.revokeObjectURL(files.files.find((f) => f.id === id)!.url);
    files.setFiles(files.files.filter((f) => f.id !== id));
  };
  return (
    <ol className="view-list" aria-label="Files in order">
      {files.files.map(({ id, file }, i) => (
        <li key={id}>
          <span className="clip grow">
            {i + 1}. {file.name}, {formatBytes(file.size)}
          </span>
          <span className="row">
            <IconButton icon={ArrowUp} label={`Move ${file.name} up`} disabled={!i} onClick={() => move(i, -1)} />
            <IconButton icon={ArrowDown} label={`Move ${file.name} down`} disabled={i === files.files.length - 1} onClick={() => move(i, 1)} />
            <IconButton icon={X} label={`Remove ${file.name}`} onClick={() => remove(id)} />
          </span>
        </li>
      ))}
    </ol>
  );
}
