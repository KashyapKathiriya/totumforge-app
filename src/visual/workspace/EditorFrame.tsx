"use client";
import { ArrowLeft, Copy, Files, FilePlus2, History, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getTool } from "@/bridge";
import { isKind, KINDS, workspace, type FileMeta, type Version } from "@/bridge/workspace";
import { Button, IconButton } from "@/visual/components/controls";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { toast } from "@/visual/lib/ui";
import { Dialog } from "@/visual/shell/Dialog";
import { ViewTool } from "@/visual/views";
import { AppIcon } from "./AppIcon";
import { appById, isShared, SHARED, toolFor } from "./apps";
import { changed, changes, flush, openFile, renameFile, saves, settle, slot, stateOf } from "./files";
import { bytes, when } from "./items";
import { Menu, MenuItem } from "./Menu";

const SAID = { saved: "Saved on this device", saving: "Saving", failed: "Not saved" };

/** Saves the open file before something is done with what is stored. */
async function saved(kind: string) {
  const done = await settle(kind);
  if (!done) toast("The latest changes could not be saved, so nothing was done. Make room on this device and try again.");
  return done;
}

function Versions({ kind, id, close }: { kind: string; id: string; close: () => void }) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  useEffect(() => void flush().then(() => workspace.versions(id)).then(setVersions), [id]);
  const restore = async (at: number) => {
    if (!(await saved(kind))) return;
    await workspace.restoreVersion(id, at);
    await openFile(kind, id);
    changed(id);
    close();
    toast("That version is back. What you had is kept as a version too.");
  };
  return (
    <Dialog className="ws-dialog" aria-labelledby="ws-versions" onClose={close}>
      <h2 id="ws-versions">Version history</h2>
      {versions?.length ? (
        <ul className="ws-versions">
          {versions.map((version) => (
            <li key={version.at}>
              <span>
                {new Date(version.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                <span className="caption">
                  {when(version.at)} · {bytes(version.size)}
                </span>
              </span>
              <Button onClick={() => void restore(version.at)}>Restore</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>{versions ? "No earlier versions yet. One is kept about every ten minutes while you work." : "Reading"}</p>
      )}
      <div className="row">
        <Button onClick={close}>Close</Button>
      </div>
    </Dialog>
  );
}

/** The name, save state and file actions above a file from the workspace. `ready` once the file that was asked for is open. */
function FileBar({ kind, ready }: { kind: string; ready: boolean }) {
  const router = useRouter();
  const open = slot(kind);
  const found = useSyncExternalStore(open.subscribe, open.get, () => null);
  // Until then, this is the file of the last visit.
  const active = ready ? found : null;
  const version = useSyncExternalStore(changes.subscribe, changes.get, changes.get);
  const state = useSyncExternalStore(saves.subscribe, () => stateOf(kind), () => "saved" as const);
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const id = active?.id;

  useEffect(() => {
    if (!id) return;
    void workspace.get(id).then((found) => setMeta(found ?? null));
  }, [id, version]);

  const current = meta && meta.id === id ? meta : null;
  const name = typed ?? active?.name ?? current?.name ?? "";
  const app = KINDS[kind]!.app;
  return (
    <>
      <AppIcon app={app} />
      <div className="ws-naming">
      <input
        className="ws-title"
        aria-label="File name"
        maxLength={100}
        // A name typed before the file has opened would have nothing to go to.
        disabled={!active}
        placeholder={`Untitled ${KINDS[kind]!.label.toLowerCase()}`}
        value={name}
        onChange={(event) => {
          setTyped(event.target.value);
          renameFile(kind, event.target.value);
        }}
        onBlur={() => setTyped(null)}
      />
      <span className="ws-state" role="status" data-state={state}>
        {id || state !== "saved" ? SAID[state] : "Example, saved once you change it"}
      </span>
      </div>
      {current && (
        <IconButton
          label={current.starred ? "Remove star" : "Star this file"}
          icon={Star}
          aria-pressed={current.starred}
          onClick={() => void workspace.star(current.id, !current.starred).then(() => changed(current.id))}
        />
      )}
      <span className="grow" />
      <Menu label="File" className="button ghost" trigger="File">
        <MenuItem icon={FilePlus2} onClick={() => (location.hash = "f=new")}>
          New
        </MenuItem>
        {id && (
          <>
            <MenuItem
              icon={Copy}
              onClick={async () => {
                if (!(await saved(kind))) return;
                const copy = await workspace.duplicate(id);
                changed(copy.id);
                location.hash = `f=${copy.id}`;
              }}
            >
              Make a copy
            </MenuItem>
            <MenuItem icon={History} onClick={() => setHistory(true)}>
              Version history
            </MenuItem>
            <MenuItem
              icon={Trash2}
              onClick={async () => {
                if (!(await saved(kind))) return;
                await workspace.trash(id);
                changed(id);
                open.set(null);
                router.push("/files");
                toast("Moved to the trash");
              }}
            >
              Move to trash
            </MenuItem>
          </>
        )}
        <MenuItem icon={Files} href="/files">
          All files
        </MenuItem>
      </Menu>
      {history && id && <Versions kind={kind} id={id} close={() => setHistory(false)} />}
    </>
  );
}

/** One frame around every app's editor. */
export function EditorFrame({ kind }: { kind: string }) {
  useEarlyInput();
  const tool = toolFor(kind);
  const shared = isShared(kind);
  // Which hash has been acted on. The screen waits for its file.
  const [ready, setReady] = useState(shared);

  useEffect(() => {
    if (!isKind(kind)) return;
    let live = true;
    let first = true;
    let reading = 0;
    let named: string | null = null;
    const open = slot(kind);
    const address = (id: string | null) => window.history.replaceState(window.history.state, "", id ? `#f=${id}` : location.pathname + location.search);
    // The address names the open file, such as one just saved for the first time. Only a change of file may do
    // this, and not while another file is asked for: that would undo an address that asks for it. A page that
    // is shown again runs this again, with the file of the last visit still open.
    const follow = () => {
      const id = open.get()?.id ?? null;
      if (reading || id === named) return;
      named = id;
      if (id && location.hash !== `#f=${id}`) address(id);
    };
    const read = async () => {
      const id = /^#f=([\w-]+)$/.exec(location.hash)?.[1];
      const before = open.get();
      if (!(id && id !== "new" && before?.id === id)) {
        reading++;
        if (first) setReady(false);
        first = false;
        let now: Awaited<ReturnType<typeof openFile>> = null;
        try {
          now = await openFile(kind, id);
        } finally {
          reading--;
        }
        // The file before this one stayed open, or the one asked for cannot be opened here. The address says so.
        if (live && now && (now === before || (id && id !== "new" && now.id !== id))) address(now.id);
      }
      if (!live) return;
      follow();
      // Without a file yet, another one is on its way, and the screen must not ask for one of its own.
      if (open.get()) setReady(true);
    };
    void read();
    window.addEventListener("hashchange", read);
    const stops = [open.subscribe(follow), changes.subscribe(follow)];
    return () => {
      live = false;
      window.removeEventListener("hashchange", read);
      for (const stop of stops) stop();
      void flush();
    };
  }, [kind]);

  // A new document or board is made here, and its screen then opens it from the address.
  useEffect(() => {
    if (!shared || location.hash !== "#new") return;
    void import("@/bridge/collab").then(async ({ collab }) => {
      const made = await collab.create(kind as "document" | "board");
      history.replaceState(history.state, "", `#d=${made.id}`);
      dispatchEvent(new HashChangeEvent("hashchange"));
    });
  }, [kind, shared]);

  return (
    <div className="editor-frame" data-kind={kind}>
      <header className="ws-bar">
        <Link href="/files" className="button ghost square" aria-label="Back to files">
          <ArrowLeft aria-hidden />
        </Link>
        {shared ? (
          <>
            <AppIcon app={SHARED[kind as keyof typeof SHARED].app} />
            <h1 className="ws-title">{appById(SHARED[kind as keyof typeof SHARED].app).name}</h1>
          </>
        ) : (
          <FileBar kind={kind} ready={ready} />
        )}
      </header>
      <div className="ws-body">{ready && <ViewTool tool={getTool(tool)!} />}</div>
    </div>
  );
}
