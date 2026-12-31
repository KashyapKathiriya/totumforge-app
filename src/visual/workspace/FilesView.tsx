"use client";
import { Clock, Download, Files as FilesIcon, Folder, FolderPlus, HardDrive, LayoutGrid, List, Plus, Search, Star, Trash2, Upload, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { workspace } from "@/bridge/workspace";
import { Button, IconButton } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { Select } from "@/visual/components/Select";
import { currentBackup, writeBackup } from "@/visual/lib/backup";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { chooseFiles, downloadText } from "@/visual/lib/output";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { Dialog } from "@/visual/shell/Dialog";
import { AppIcon } from "./AppIcon";
import { APPS, newHref } from "./apps";
import { changed } from "./files";
import { FileRows } from "./FileRows";
import { importFile, IMPORTS } from "./importFiles";
import { bytes, useItems, when, type Item } from "./items";
import { Menu, MenuItem } from "./Menu";

type View = "all" | "recent" | "starred" | "trash" | `app:${string}` | `folder:${string}`;

const inView = (item: Item, view: View) =>
  view === "starred" ? item.starred : view.startsWith("app:") ? item.app === view.slice(4) : view.startsWith("folder:") ? item.folder === view.slice(7) : true;

const LOOK = "totumforge.files-look";
const BACKED_UP = "totumforge.backed-up";
const remembered = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const look = createStore<string>(typeof window === "undefined" ? "list" : (remembered(LOOK) ?? "list"));
const backedUp = createStore<number>(typeof window === "undefined" ? 0 : Number(remembered(BACKED_UP)) || 0);
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Kept until the page closes.
  }
};

export function NewMenu({ className, label = "New", onFolder, onImport }: { className: string; label?: string; onFolder?: () => void; onImport?: () => void }) {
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
      {onFolder && (
        <MenuItem icon={FolderPlus} onClick={onFolder}>
          Folder
        </MenuItem>
      )}
      {onImport && (
        <MenuItem icon={Upload} onClick={onImport}>
          Import a file
        </MenuItem>
      )}
    </Menu>
  );
}

async function backUp() {
  try {
    downloadText(writeBackup(await currentBackup()), `totumforge-${new Date().toISOString().slice(0, 10)}.json`);
    const now = Date.now();
    remember(BACKED_UP, String(now));
    backedUp.set(now);
  } catch {
    toast("The backup could not be made.");
  }
}

/** A question before something that cannot be taken back, or a name for something new. */
function Ask({ title, action, close, submit, children }: { title: string; action: string; close: () => void; submit: (form: FormData) => Promise<unknown>; children: ReactNode }) {
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await submit(new FormData(event.currentTarget));
    } catch {
      toast("That did not work. This browser may not be letting the site save.");
    }
    changed();
    close();
  };
  return (
    <Dialog className="ws-dialog" aria-labelledby="ws-files-ask" onClose={close}>
      <form onSubmit={(event) => void send(event)}>
        <h2 id="ws-files-ask">{title}</h2>
        {children}
        <div className="row">
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="default">
            {action}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** What a part of Files says while it holds nothing, and what to do about it. */
function Empty({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="ws-blank">
      <span className="ws-blank-icon">
        <Icon aria-hidden />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children && <div className="ws-blank-actions">{children}</div>}
    </div>
  );
}

export function Files() {
  useEarlyInput();
  const router = useRouter();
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
  const [asking, setAsking] = useState<"folder" | "empty" | null>(null);
  const grid = useSyncExternalStore(look.subscribe, look.get, () => "list") === "grid";
  const lastBackup = useSyncExternalStore(backedUp.subscribe, backedUp.get, () => 0);
  const search = useDeferredValue(query);
  const trashed = view === "trash";
  // Everything, for the counts beside each part, and what the open part shows.
  const all = useItems();
  const bin = useItems("", true);
  const { items, failed } = useItems(search, trashed);
  const folders = all.folders ?? [];
  const inSearch = items?.filter((item) => trashed || inView(item, view));
  // The trash is not searched by the engine, which holds no index of it, so names are matched here.
  const found = trashed && search ? inSearch?.filter((item) => item.name.toLowerCase().includes(search.toLowerCase())) : inSearch;
  // The list arrives newest first, which is also what "Recent" means.
  const shown = view === "recent" ? found?.slice(0, 20) : order === "name" ? found?.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) : found;
  const total = all.items?.reduce((sum, item) => sum + (item.size ?? 0), 0) ?? 0;

  const app = view.startsWith("app:") ? APPS.find((a) => a.id === view.slice(4))! : null;
  const folder = view.startsWith("folder:") ? view.slice(7) : "";
  const title = app?.name ?? (folder || (view === "all" ? "All files" : view === "recent" ? "Recent" : view === "starred" ? "Starred" : "Trash"));

  const importThem = () =>
    chooseFiles({ accept: IMPORTS, multiple: true }, (chosen) => {
      void (async () => {
        const made: string[] = [];
        for (const one of chosen) {
          try {
            made.push(await importFile(new File([one.blob], one.name, { type: one.blob.type }), folder));
          } catch (error) {
            toast(error instanceof Error ? error.message : `${one.name} could not be imported.`);
          }
        }
        changed();
        // One file opens straight away. Several stay here, listed.
        if (made.length === 1 && chosen.length === 1) router.push(made[0]!);
        else if (made.length) toast(`${made.length} files imported`);
      })();
    });

  const pick = (id: View, name: string, icon: ReactNode, count?: number) => (
    <button key={id} type="button" className="ws-filter" aria-pressed={view === id} onClick={() => setView(id)}>
      {icon}
      <span>{name}</span>
      {count ? <span className="ws-count num">{count}</span> : null}
    </button>
  );
  const count = (id: View) => all.items?.filter((item) => inView(item, id)).length;

  const starts = (list: typeof APPS) =>
    list.map((one) => (
      <Button key={one.id} icon={Plus} onClick={() => router.push(newHref(one.starts[0]!.kind))}>
        {one.starts[0]!.label}
      </Button>
    ));
  const importButton = (
    <Button variant="default" icon={Upload} onClick={importThem}>
      Import a file
    </Button>
  );

  const empty = search ? (
    <Empty icon={Search} title="No matches" text={`Nothing in ${title} holds “${search}”.`}>
      <Button onClick={() => setQuery("")}>Clear search</Button>
    </Empty>
  ) : trashed ? (
    <Empty icon={Trash2} title="The trash is empty" text="Files you move here stay until you empty the trash. Nothing is removed by itself.">
      <Button onClick={() => setView("all")}>Back to all files</Button>
    </Empty>
  ) : view === "starred" ? (
    <Empty icon={Star} title="No starred files" text="Star the files you come back to, from a file's menu or the star above it while it is open.">
      <Button onClick={() => setView("all")}>Back to all files</Button>
    </Empty>
  ) : view === "recent" ? (
    <Empty icon={Clock} title="Nothing recent" text="Files you work on show here, newest first.">
      {starts(APPS.slice(0, 3))}
    </Empty>
  ) : folder ? (
    <Empty icon={Folder} title="This folder is empty" text="Move files here from their menu, or import some straight into it.">
      {importButton}
    </Empty>
  ) : app ? (
    <Empty icon={FilesIcon} title={`No ${app.name} files yet`} text="Make one and it is kept in this browser, saved as you type.">
      {app.starts.map(({ kind, label }, i) => (
        <Button key={kind} variant={i ? "outline" : "default"} icon={Plus} onClick={() => router.push(newHref(kind))}>
          {label}
        </Button>
      ))}
    </Empty>
  ) : (
    <Empty icon={FilesIcon} title="Nothing here yet" text="Start something new, or import a Word, Excel, PowerPoint, CSV, Markdown or LaTeX file. It all stays on this device.">
      {starts(APPS.slice(0, 3))}
      {importButton}
    </Empty>
  );

  return (
    <div className="ws-files">
      <nav className="ws-filters" aria-label="Show">
        <NewMenu className="button primary ws-new" onFolder={() => setAsking("folder")} onImport={importThem} />
        {pick("all", "All files", <FilesIcon aria-hidden />, count("all"))}
        {pick("recent", "Recent", <Clock aria-hidden />)}
        {pick("starred", "Starred", <Star aria-hidden />, count("starred"))}
        <hr />
        {APPS.map((one) => pick(`app:${one.id}`, one.name, <AppIcon app={one.id} />, count(`app:${one.id}`)))}
        <hr />
        {folders.map((name) => pick(`folder:${name}`, name, <Folder aria-hidden />, count(`folder:${name}`)))}
        <button type="button" className="ws-filter ws-add" onClick={() => setAsking("folder")}>
          <FolderPlus aria-hidden />
          <span>New folder</span>
        </button>
        {pick("trash", "Trash", <Trash2 aria-hidden />, bin.items?.length)}
        <div className="ws-backup">
          {all.items && (
            <p className="caption">
              <HardDrive aria-hidden />
              {bytes(total)} in this browser
            </p>
          )}
          <Button icon={Download} onClick={() => void backUp()}>
            Back up
          </Button>
          <p className="caption">Last backup: {lastBackup ? when(lastBackup).toLowerCase() : "never"}</p>
        </div>
      </nav>
      <section className="ws-list" aria-labelledby="ws-title">
        <header>
          <h1 id="ws-title">{title}</h1>
          {folder && (
            <IconButton
              label="Remove this folder, keeping its files"
              icon={X}
              onClick={() =>
                void workspace.removeFolder(folder).then(() => {
                  setView("all");
                  changed();
                })
              }
            />
          )}
          <label className="ws-search">
            <Search aria-hidden />
            <Input type="search" aria-label="Search inside files" placeholder={trashed ? "Search the trash" : "Search inside files"} value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          {view !== "recent" && (
            <Select aria-label="Sort by" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="updated">Last modified</option>
              <option value="name">Name</option>
            </Select>
          )}
          <span className="ws-looks" role="group" aria-label="View">
            {(
              [
                ["list", "List view", List],
                ["grid", "Grid view", LayoutGrid],
              ] as const
            ).map(([id, label, icon]) => (
              <IconButton
                key={id}
                label={label}
                icon={icon}
                aria-pressed={grid === (id === "grid")}
                onClick={() => {
                  remember(LOOK, id);
                  look.set(id);
                }}
              />
            ))}
          </span>
          {!trashed && (
            <Button icon={Upload} className="ws-import" onClick={importThem}>
              Import
            </Button>
          )}
        </header>
        {trashed && Boolean(bin.items?.length) && (
          <div className="ws-note">
            <p>Files stay here until you empty the trash.</p>
            <Button icon={Trash2} onClick={() => setAsking("empty")}>
              Empty trash
            </Button>
          </div>
        )}
        {failed ? (
          <p role="alert" className="ws-empty">
            This browser is not letting the site save anything, so files cannot be kept. Private windows often do this.
          </p>
        ) : !shown ? (
          <div aria-busy="true">
            <p role="status" className="sr-only">
              Opening your files
            </p>
            <div className="bone bone-panel" />
          </div>
        ) : shown.length ? (
          <FileRows items={shown} folders={folders} label={title} grid={grid} />
        ) : (
          empty
        )}
      </section>
      {asking === "folder" && (
        <Ask
          title="New folder"
          action="Create"
          close={() => setAsking(null)}
          submit={async (form) => {
            const name = String(form.get("folder")).trim();
            if (!name) return;
            await workspace.addFolder(name);
            setView(`folder:${name}`);
          }}
        >
          <Input name="folder" aria-label="Folder name" maxLength={60} autoFocus />
        </Ask>
      )}
      {asking === "empty" && (
        <Ask title="Empty the trash?" action="Empty trash" close={() => setAsking(null)} submit={() => workspace.emptyTrash()}>
          <p>Everything in it is removed from this device and cannot be brought back.</p>
        </Ask>
      )}
    </div>
  );
}
