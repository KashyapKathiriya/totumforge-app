"use client";
import { Copy, EllipsisVertical, FolderInput, Pencil, RotateCcw, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { workspace } from "@/bridge/workspace";
import { Button } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { toast } from "@/visual/lib/ui";
import { Dialog } from "@/visual/shell/Dialog";
import { AppIcon } from "./AppIcon";
import { appById } from "./apps";
import { changed } from "./files";
import { bytes, when, type Item } from "./items";
import { Menu, MenuItem } from "./Menu";

type Ask = { what: "rename" | "move" | "delete"; item: Item };

/** A rename, move or delete that needs a word from the person first. */
function Question({ ask, folders, done }: { ask: Ask; folders: string[]; done: () => void }) {
  const { item, what } = ask;
  const [value, setValue] = useState(what === "rename" ? item.name : item.folder);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      if (what === "delete") {
        if (item.shared) await (await import("@/bridge/collab")).collab.remove(item.id);
        else await workspace.remove(item.id);
      } else if (what === "move") await workspace.move(item.id, value);
      else if (item.shared) await (await import("@/bridge/collab")).collab.rename(item.id, value.trim() || item.name);
      else await workspace.rename(item.id, value);
    } catch {
      toast("That did not work. This browser may not be letting the site save.");
    }
    changed(item.id);
    done();
  };
  const title = what === "rename" ? "Rename" : what === "move" ? "Move to folder" : `Delete “${item.name}” for good?`;
  return (
    <Dialog className="ws-dialog" aria-labelledby="ws-ask" onClose={done}>
      <form onSubmit={(event) => void submit(event)}>
        <h2 id="ws-ask">{title}</h2>
        {what === "delete" ? (
          <p>It is removed from this device and cannot be brought back.</p>
        ) : (
          <Input autoFocus aria-label={what === "rename" ? "Name" : "Folder name"} list={what === "move" ? "ws-folders" : undefined} maxLength={what === "rename" ? 100 : 60} value={value} onChange={(event) => setValue(event.target.value)} />
        )}
        {what === "move" && (
          <>
            <datalist id="ws-folders">
              {folders.map((folder) => (
                <option key={folder} value={folder} />
              ))}
            </datalist>
            <p className="caption">Pick a folder or type a new one. Leave it empty for no folder.</p>
          </>
        )}
        <div className="row">
          <Button onClick={done}>Cancel</Button>
          <Button type="submit" variant="default">
            {what === "delete" ? "Delete" : what === "move" ? "Move" : "Rename"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

async function act(item: Item, run: () => Promise<unknown>) {
  try {
    await run();
  } catch {
    toast("That did not work. This browser may not be letting the site save.");
  }
  changed(item.id);
}

export function FileRows({ items, folders = [], label, compact, grid }: { items: Item[]; folders?: string[]; label: string; compact?: boolean; grid?: boolean }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const trash = (item: Item) =>
    act(item, () => workspace.trash(item.id)).then(() => toast(`${item.name} moved to the trash`, () => void act(item, () => workspace.restore(item.id))));
  return (
    <>
      {!compact && !grid && (
        // Each row says these for itself to a screen reader.
        <div className="ws-head" aria-hidden="true">
          <span>Name</span>
          <span>App</span>
          <span>Folder</span>
          <span>Edited</span>
          <span className="ws-size">Size</span>
        </div>
      )}
      <ul className={grid ? "ws-rows ws-grid" : "ws-rows"} data-compact={compact || undefined} aria-label={label}>
        {items.map((item) => (
          <li key={item.id} data-app={item.app}>
            {grid && (
              <span className="ws-thumb" aria-hidden="true">
                <AppIcon app={item.app} />
              </span>
            )}
            {item.trashed ? (
              <span className="ws-name">
                <AppIcon app={item.app} />
                <span>{item.name}</span>
              </span>
            ) : (
              <Link className="ws-name" href={item.href}>
                <AppIcon app={item.app} />
                <span>{item.name}</span>
                {item.starred && <Star className="ws-starred" aria-label="Starred" />}
              </Link>
            )}
            <span className="ws-meta">{appById(item.app).name}</span>
            <span className="ws-meta ws-folder">{item.folder}</span>
            <span className="ws-meta ws-when">{when(item.updated)}</span>
            <span className="ws-meta ws-size num">{item.size === undefined ? "" : bytes(item.size)}</span>
            <Menu label={`More actions for ${item.name}`} trigger={<EllipsisVertical aria-hidden />}>
              {item.trashed ? (
                <>
                  <MenuItem icon={RotateCcw} onClick={() => void act(item, () => workspace.restore(item.id))}>
                    Restore
                  </MenuItem>
                  <MenuItem icon={Trash2} onClick={() => setAsk({ what: "delete", item })}>
                    Delete for good
                  </MenuItem>
                </>
              ) : (
                <>
                  <MenuItem icon={Pencil} onClick={() => setAsk({ what: "rename", item })}>
                    Rename
                  </MenuItem>
                  {!item.shared && (
                    <>
                      <MenuItem icon={Star} onClick={() => void act(item, () => workspace.star(item.id, !item.starred))}>
                        {item.starred ? "Remove star" : "Star"}
                      </MenuItem>
                      <MenuItem icon={FolderInput} onClick={() => setAsk({ what: "move", item })}>
                        Move to folder
                      </MenuItem>
                      <MenuItem icon={Copy} onClick={() => void act(item, () => workspace.duplicate(item.id))}>
                        Make a copy
                      </MenuItem>
                    </>
                  )}
                  <MenuItem icon={Trash2} onClick={() => (item.shared ? setAsk({ what: "delete", item }) : void trash(item))}>
                    {item.shared ? "Delete" : "Move to trash"}
                  </MenuItem>
                </>
              )}
            </Menu>
          </li>
        ))}
      </ul>
      {ask && <Question key={ask.item.id + ask.what} ask={ask} folders={folders} done={() => setAsk(null)} />}
    </>
  );
}
