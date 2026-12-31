"use client";
import { Copy, Download, Eye, EyeOff, FileUp, KeyRound, Lock, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { codeFor, fromCsv, lockVault, MOST_ENTRIES, newEntry, SHORTEST_PASSWORD, suggestPassword, unlockVault, type Entry } from "@/bridge/vault";
import { Button, IconButton } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { chooseFiles, copyText, downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { fileStore, slot } from "@/visual/workspace/files";
import { isRecord } from "./saved";
import "./password-vault.css";

/** Only the sealed bytes are kept. What is in them lives in memory while the vault is open. */
const store = fileStore(
  "passwordvault",
  (value) => ({ sealed: isRecord(value) && value.sealed instanceof Uint8Array ? value.sealed : null }),
  (): { sealed: Uint8Array | null } => ({ sealed: null }),
);
const EMPTY: { sealed: Uint8Array | null } = { sealed: null };
/** Locks itself after this long without a key or a click. */
const IDLE_MS = 5 * 60_000;

interface Open {
  password: string;
  entries: Entry[];
}

export default function PasswordVault() {
  const { sealed } = useStore(store, EMPTY);
  const [open, setOpen] = useState<Open | null>(null);
  const lock = useCallback(() => setOpen(null), []);

  useEffect(() => {
    if (!open) return;
    let timer = setTimeout(lock, IDLE_MS);
    const again = () => {
      clearTimeout(timer);
      timer = setTimeout(lock, IDLE_MS);
    };
    window.addEventListener("keydown", again);
    window.addEventListener("pointerdown", again);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", again);
      window.removeEventListener("pointerdown", again);
    };
  }, [open, lock]);

  if (!open) return <Door sealed={sealed} onOpen={setOpen} />;
  return <Inside open={open} onChange={setOpen} onLock={lock} />;
}

function Door({ sealed, onOpen }: { sealed: Uint8Array | null; onOpen: (open: Open) => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const fresh = !sealed;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (fresh && [...password].length < SHORTEST_PASSWORD) return setProblem(`Use at least ${SHORTEST_PASSWORD} characters. Several unrelated words work well.`);
    if (fresh && password !== again) return setProblem("The two do not match.");
    setBusy(true);
    setProblem("");
    try {
      if (fresh) {
        store.set({ sealed: await lockVault([], password) });
        onOpen({ password, entries: [] });
      } else onOpen({ password, entries: await unlockVault(sealed, password) });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };
  const restore = () =>
    chooseFiles({ accept: ".tfenc" }, ([file]) => {
      if (!file) return;
      if (file.blob.size > 20 * 1024 * 1024) return toast("That file is too large to be a vault.");
      void file.blob.arrayBuffer().then((buffer) => store.set({ sealed: new Uint8Array(buffer) }));
    });

  return (
    <div className="view pv">
      <form className="pv-door" onSubmit={(event) => void submit(event)}>
        <KeyRound aria-hidden />
        <h2>{fresh ? "Make your vault" : "Unlock your vault"}</h2>
        <p>
          {fresh
            ? "Everything in it is encrypted with this password. It is never sent or stored, so if you forget it, nothing can bring the vault back."
            : "The vault is encrypted in this browser."}
        </p>
        <label>
          <span>Vault password</span>
          <Input type="password" autoComplete={fresh ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {fresh && (
          <label>
            <span>Type it again</span>
            <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </label>
        )}
        {problem && (
          <p className="pv-problem" role="alert">
            {problem}
          </p>
        )}
        <Button type="submit" variant="default" disabled={busy || !password}>
          {busy ? "Working…" : fresh ? "Create vault" : "Unlock"}
        </Button>
        {fresh && (
          <Button variant="ghost" icon={FileUp} onClick={restore}>
            Open a saved vault file
          </Button>
        )}
      </form>
    </div>
  );
}

function Inside({ open, onChange, onLock }: { open: Open; onChange: (open: Open) => void; onLock: () => void }) {
  const { entries, password } = open;
  const [editing, setEditing] = useState<Entry | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const wanted = query.trim().toLowerCase();
  const found = entries.filter((e) => `${e.title} ${e.user} ${e.url}`.toLowerCase().includes(wanted)).sort((a, b) => a.title.localeCompare(b.title));

  const keep = async (next: Entry[]) => {
    setBusy(true);
    try {
      store.set({ sealed: await lockVault(next, password) });
      onChange({ password, entries: next });
      return true;
    } catch {
      toast("The vault could not be saved.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const save = async (entry: Entry) => {
    const next = entries.some((e) => e.id === entry.id) ? entries.map((e) => (e.id === entry.id ? entry : e)) : [...entries, entry];
    if (next.length > MOST_ENTRIES) return toast(`A vault holds up to ${MOST_ENTRIES} entries.`);
    if (await keep(next)) {
      setEditing(entry);
      toast("Saved");
    }
  };
  const remove = async (entry: Entry) => {
    const before = entries;
    if (await keep(entries.filter((e) => e.id !== entry.id))) {
      setEditing(null);
      toast(`Deleted “${entry.title || "Untitled"}”`, () => void keep(before));
    }
  };
  const importCsv = () =>
    chooseFiles({ accept: ".csv,text/csv" }, ([file]) => {
      if (!file) return;
      if (file.blob.size > 5 * 1024 * 1024) return toast("That file is over 5 MB.");
      void file.blob.text().then(async (text) => {
        try {
          const more = fromCsv(text);
          if (await keep([...entries, ...more].slice(0, MOST_ENTRIES))) toast(`Imported ${more.length}. Delete the CSV file, since it holds your passwords unencrypted.`);
        } catch (error) {
          toast(error instanceof Error ? error.message : "That file could not be read.");
        }
      });
    });
  const backup = () => {
    const sealed = store.get().sealed;
    const name = slot("passwordvault").get()?.name ?? "vault";
    if (sealed) downloadFile({ name: `${name.replace(/[\\/:*?"<>|]+/g, " ")}.tfenc`, blob: new Blob([new Uint8Array(sealed)], { type: "application/octet-stream" }) });
  };

  return (
    <div className="view pv">
      <div className="pv-bar">
        <Input aria-label="Search the vault" placeholder="Search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button variant="default" icon={Plus} onClick={() => setEditing(newEntry())}>
          New
        </Button>
        <span className="grow" />
        <Button icon={FileUp} disabled={busy} onClick={importCsv}>
          Import CSV
        </Button>
        <Button icon={Download} onClick={backup}>
          Encrypted copy
        </Button>
        <Button icon={Lock} onClick={onLock}>
          Lock
        </Button>
      </div>
      <div className="pv-main">
        <nav className="pv-list" aria-label="Entries">
          {!found.length && <p className="caption">{entries.length ? "Nothing matches." : "Nothing here yet. Add an entry or import a CSV file."}</p>}
          <ul>
            {found.map((entry) => (
              <li key={entry.id}>
                <button type="button" aria-current={entry.id === editing?.id || undefined} onClick={() => setEditing(entry)}>
                  <strong>{entry.title || "Untitled"}</strong>
                  <span>{entry.user}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {editing ? (
          <Editor key={editing.id} entry={editing} busy={busy} saved={entries.some((e) => e.id === editing.id)} onSave={(e) => void save(e)} onRemove={(e) => void remove(e)} />
        ) : (
          <p className="caption">Choose an entry, or make a new one.</p>
        )}
      </div>
    </div>
  );
}

function Editor({ entry, busy, saved, onSave, onRemove }: { entry: Entry; busy: boolean; saved: boolean; onSave: (entry: Entry) => void; onRemove: (entry: Entry) => void }) {
  const [draft, setDraft] = useState(entry);
  const [shown, setShown] = useState(false);
  const set = (patch: Partial<Entry>) => setDraft((d) => ({ ...d, ...patch }));
  const field = (label: string, key: "title" | "user" | "url" | "totp", type = "text") => (
    <label>
      <span>{label}</span>
      <Input type={type} autoComplete="off" spellCheck={false} autoCapitalize="off" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  return (
    <form
      className="pv-entry"
      aria-label="Entry"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      {field("Title", "title")}
      <div className="pv-with">
        {field("User name", "user")}
        <IconButton label="Copy user name" icon={Copy} disabled={!draft.user} onClick={() => void copyText(draft.user, "User name copied")} />
      </div>
      <div className="pv-with">
        <label>
          <span>Password</span>
          <Input type={shown ? "text" : "password"} autoComplete="new-password" spellCheck={false} value={draft.password} onChange={(e) => set({ password: e.target.value })} />
        </label>
        <IconButton label={shown ? "Hide password" : "Show password"} icon={shown ? EyeOff : Eye} onClick={() => setShown(!shown)} />
        <IconButton label="Make a strong password" icon={RefreshCw} onClick={() => set({ password: suggestPassword() })} />
        <IconButton label="Copy password" icon={Copy} disabled={!draft.password} onClick={() => void copyText(draft.password, "Password copied")} />
      </div>
      {field("Website", "url")}
      {field("Two-step secret or otpauth link", "totp", "password")}
      {draft.totp && <Code secret={draft.totp} />}
      <label>
        <span>Notes</span>
        <Textarea className="input" rows={4} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
      </label>
      <div className="pv-actions">
        <Button type="submit" variant="default" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
        {saved && (
          <Button icon={Trash2} disabled={busy} onClick={() => onRemove(entry)}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}

/** The sign-in code, counted down. */
function Code({ secret }: { secret: string }) {
  const [now, setNow] = useState<{ code: string; left: number } | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const tick = () =>
      void codeFor(secret).then((next) => {
        if (live) setNow(next);
      });
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [secret]);
  if (now === undefined) return null;
  if (!now) return <p className="pv-problem">That secret cannot be read.</p>;
  return (
    <p className="pv-code">
      <span className="num" data-testid="code">
        {now.code}
      </span>
      <span className="caption num">{now.left} s</span>
      <IconButton label="Copy code" icon={Copy} onClick={() => void copyText(now.code, "Code copied")} />
    </p>
  );
}
