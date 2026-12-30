"use client";
import { Clock, Download, Files as FilesIcon, Folder, Plus, Search, Star, Trash2, X } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { workspace } from "@/bridge/workspace";
import { Button, IconButton } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { Select } from "@/visual/components/Select";
import { currentBackup, writeBackup } from "@/visual/lib/backup";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { AppIcon } from "./AppIcon";
import { APPS, newHref } from "./apps";
import { changed } from "./files";
import { FileRows } from "./FileRows";
import { bytes, useItems, type Item } from "./items";
import { Menu, MenuItem } from "./Menu";

type View = "all" | "recent" | "starred" | "trash" | `app:${string}` | `folder:${string}`;

const inView = (item: Item, view: View) =>
  view === "starred" ? item.starred : view.startsWith("app:") ? item.app === view.slice(4) : view.startsWith("folder:") ? item.folder === view.slice(7) : true;

export function NewMenu({ className, label = "New" }: { className: string; label?: string }) {
  return (
    <Menu
      label="New file"
      className={className}
      trigger={
        <>
          <Plus aria-hidden />
          <span>{label}</span>
        </>
      }
    >
      {APPS.flatMap((app) =>
        app.starts.map(({ kind, label }) => (
          <MenuItem key={kind} href={newHref(kind)}>
            <AppIcon app={app.id} />
            {label}
          </MenuItem>
        )),
      )}
    </Menu>
  );
}

async function backUp() {
  try {
    downloadText(writeBackup(await currentBackup()), `totumforge-${new Date().toISOString().slice(0, 10)}.json`);
  } catch {
    toast("The backup could not be made.");
  }
}

export function Files() {
  useEarlyInput();
  const [view, setView] = useState<View>("all");
  // The launcher asks for one app's files after the # in the address.
  useEffect(() => {
    const read = () => {
      const app = APPS.find((one) => location.hash === `#app=${one.id}`);
      if (app) setView(`app:${app.id}`);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("updated");
  const search = useDeferredValue(query);
  const trashed = view === "trash";
  const { items, folders = [], failed } = useItems(search, trashed);
  const found = items?.filter((item) => inView(item, view));
  // The list arrives newest first, which is also what "Recent" means.
  const shown = view === "recent" ? found?.slice(0, 20) : order === "name" ? found?.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) : found;
  const total = items?.reduce((sum, item) => sum + (item.size ?? 0), 0) ?? 0;

  const pick = (id: View, name: string, icon: React.ReactNode) => (
    <button key={id} type="button" className="ws-filter" aria-pressed={view === id} onClick={() => setView(id)}>
      {icon}
      <span>{name}</span>
    </button>
  );
  const title = view === "all" ? "All files" : view === "recent" ? "Recent" : view === "starred" ? "Starred" : view === "trash" ? "Trash" : view.startsWith("app:") ? APPS.find((a) => a.id === view.slice(4))!.name : view.slice(7);

  return (
    <div className="ws-files">
      <nav className="ws-filters" aria-label="Show">
        <NewMenu className="button primary ws-new" />
        {pick("all", "All files", <FilesIcon aria-hidden />)}
        {pick("recent", "Recent", <Clock aria-hidden />)}
        {pick("starred", "Starred", <Star aria-hidden />)}
        {APPS.map((app) => pick(`app:${app.id}`, app.name, <AppIcon app={app.id} />))}
        {folders.length > 0 && <hr />}
        {folders.map((folder) => pick(`folder:${folder}`, folder, <Folder aria-hidden />))}
        <hr />
        {pick("trash", "Trash", <Trash2 aria-hidden />)}
        <div className="ws-backup">
          {!trashed && items && <p className="caption">{bytes(total)} in this browser</p>}
          <Button icon={Download} onClick={() => void backUp()}>
            Back up
          </Button>
        </div>
      </nav>
      <section className="ws-list" aria-labelledby="ws-title">
        <header>
          <h1 id="ws-title">{title}</h1>
          {!trashed && (
            <label className="ws-search">
              <Search aria-hidden />
              <Input type="search" aria-label="Search inside files" placeholder="Search inside files" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          )}
          {view !== "recent" && (
            <Select aria-label="Sort by" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="updated">Last modified</option>
              <option value="name">Name</option>
            </Select>
          )}
          {trashed && Boolean(shown?.length) && (
            <Button
              icon={Trash2}
              onClick={() =>
                void workspace.emptyTrash().then(() => {
                  changed();
                  toast("The trash is empty");
                })
              }
            >
              Empty trash
            </Button>
          )}
          {view.startsWith("folder:") && (
            <IconButton
              label="Remove this folder, keeping its files"
              icon={X}
              onClick={() =>
                void workspace.removeFolder(view.slice(7)).then(() => {
                  setView("all");
                  changed();
                })
              }
            />
          )}
        </header>
        {failed ? (
          <p role="alert" className="ws-empty">
            This browser is not letting the site save anything, so files cannot be kept. Private windows often do this.
          </p>
        ) : !shown ? (
          <p role="status" className="ws-empty">
            Opening your files
          </p>
        ) : shown.length ? (
          <FileRows items={shown} folders={folders} label={title} />
        ) : (
          <p className="ws-empty">{search ? "No file holds those words." : trashed ? "The trash is empty." : "Nothing here yet. Press New to make your first file."}</p>
        )}
      </section>
    </div>
  );
}
