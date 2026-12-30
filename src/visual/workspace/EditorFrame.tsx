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
import { changed, changes, flush, openFile, renameFile, saveState, slot } from "./files";
import { bytes, when } from "./items";
import { Menu, MenuItem } from "./Menu";

const SAID = { saved: "Saved on this device", saving: "Saving", failed: "Not saved" };

function Versions({ kind, id, close }: { kind: string; id: string; close: () => void }) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  useEffect(() => void flush().then(() => workspace.versions(id)).then(setVersions), [id]);
  const restore = async (at: number) => {
    await flush();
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

/** The name, save state and file actions above a file from the workspace. */
function FileBar({ kind }: { kind: string }) {
  const router = useRouter();
  const open = slot(kind);
  const active = useSyncExternalStore(open.subscribe, open.get, () => null);
  const version = useSyncExternalStore(changes.subscribe, changes.get, changes.get);
  const state = useSyncExternalStore(saveState.subscribe, saveState.get, saveState.get);
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const id = active?.id;

  useEffect(() => {
    if (!id) return;
    void workspace.get(id).then((found) => setMeta(found ?? null));
  }, [id, version]);

  // The address names the open file, such as one just saved for the first time. Only a change of file may do
  // this: run for any other reason, it would undo an address that asks for another file.
  useEffect(() => {
    if (id && location.hash !== `#f=${id}`) window.history.replaceState(window.history.state, "", `#f=${id}`);
  }, [id]);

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
              onClick={() =>
                void flush()
                  .then(() => workspace.duplicate(id))
                  .then((copy) => {
                    changed(copy.id);
                    location.hash = `f=${copy.id}`;
                  })
              }
            >
              Make a copy
            </MenuItem>
            <MenuItem icon={History} onClick={() => setHistory(true)}>
              Version history
            </MenuItem>
            <MenuItem
              icon={Trash2}
              onClick={() =>
                void flush()
                  .then(() => workspace.trash(id))
                  .then(() => {
                    changed(id);
                    open.set(null);
                    router.push("/files");
                    toast("Moved to the trash");
                  })
              }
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
    const read = async () => {
      const id = /^#f=([\w-]+)$/.exec(location.hash)?.[1];
      const now = slot(kind).get();
      if (!(id && id !== "new" && now?.id === id)) await openFile(kind, id);
      if (live) setReady(true);
    };
    void read();
    window.addEventListener("hashchange", read);
    return () => {
      live = false;
      window.removeEventListener("hashchange", read);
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
          <FileBar kind={kind} />
        )}
      </header>
      <div className="ws-body">{ready && <ViewTool tool={getTool(tool)!} />}</div>
    </div>
  );
}
