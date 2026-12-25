"use client";
import { Pencil, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import {
  agreeTo,
  chooseConnection,
  cleanAddress,
  connections,
  hasAgreed,
  hostOf,
  isPlain,
  listModels,
  ModelError,
  placeOf,
  PRESETS,
  removeConnection,
  saveConnection,
  type Connection,
} from "@/visual/lib/model";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { Field, Select } from "@/visual/views/textdev-common";
import "./ai.css";

const WHERE = { device: "a program on this computer", network: "a computer on your network", internet: "a server on the internet" };
const newConnection = (): Connection => ({ id: crypto.randomUUID(), name: PRESETS[0].name, url: PRESETS[0].url, key: "", model: "" });

export function Problem({ error }: { error: ModelError | null }) {
  if (!error) return null;
  return (
    <div role="alert">
      <p className="ai-problem">
        {error.message} {error.fix}
      </p>
      {error.details && (
        <details>
          <summary>Details</summary>
          <p className="caption">{error.details}</p>
        </details>
      )}
    </div>
  );
}
export const asProblem = (error: unknown) =>
  error instanceof ModelError ? error : new ModelError("Something went wrong.", "Try again.", String(error));

function Editor({ start, saved, onClose }: { start: Connection; saved: boolean; onClose?: () => void }) {
  const [draft, setDraft] = useState(start);
  const [models, setModels] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ModelError | null>(null);
  const running = useRef<AbortController | null>(null);
  const id = useId();
  useEffect(() => () => running.current?.abort(), []);

  const url = cleanAddress(draft.url);
  const change = (next: Partial<Connection>) => {
    setDraft({ ...draft, ...next });
    setError(null);
  };
  const badAddress = () => setError(new ModelError("This is not a web address.", "Type one such as http://localhost:11434/v1."));
  const test = async () => {
    if (!url) return badAddress();
    running.current?.abort();
    const stop = (running.current = new AbortController());
    const timer = setTimeout(
      () => stop.abort(new ModelError(`${hostOf(url)} did not answer.`, "Check the address, and that the server is running.")),
      15_000,
    );
    setBusy(true);
    setError(null);
    try {
      const found = await listModels({ url, key: draft.key.trim() }, stop.signal);
      setModels(found);
      if (!draft.model && found.length) setDraft((now) => ({ ...now, model: now.model || found[0] }));
    } catch (reason) {
      if (reason instanceof ModelError) setError(reason);
      else if (!stop.signal.aborted) setError(asProblem(reason));
    }
    clearTimeout(timer);
    setBusy(false);
  };
  const save = () => {
    if (!url) return badAddress();
    if (!draft.model.trim()) return setError(new ModelError("No model is named.", "Press Test connection to pick one, or type its name."));
    saveConnection({ ...draft, url, key: draft.key.trim(), model: draft.model.trim(), name: draft.name.trim() || hostOf(url) });
    onClose?.();
  };
  return (
    <section className="ai-link" aria-label="Model connection">
      <h2>{saved ? "Edit connection" : "Connect a model"}</h2>
      <p className="caption">This app has no model of its own. Use one that runs on your computer, or a cloud service you have a key for.</p>
      <div className="td-fields">
        {!saved && (
          <Select
            label="Kind"
            value={PRESETS.find((preset) => preset.name === draft.name)?.name ?? PRESETS[3].name}
            choices={PRESETS.map(({ name }) => [name, name] as const)}
            onChange={(name) => {
              setModels(null);
              change({ name, url: PRESETS.find((preset) => preset.name === name)!.url, model: "" });
            }}
          />
        )}
        {saved && <Field label="Name" value={draft.name} onChange={(name) => change({ name })} />}
        <Field label="Address" value={draft.url} placeholder="https://api.example.com/v1" onChange={(url) => change({ url })} />
        <div className="field">
          <label className="field-label" htmlFor={`${id}-model`}>
            Model
          </label>
          <input
            className="input"
            id={`${id}-model`}
            list={`${id}-models`}
            value={draft.model}
            spellCheck={false}
            onChange={(event) => change({ model: event.target.value })}
          />
          <datalist id={`${id}-models`}>
            {models?.map((model) => (
              <option key={model} value={model} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-key`}>
            API key, if it needs one
          </label>
          <input
            className="input"
            id={`${id}-key`}
            type="password"
            autoComplete="off"
            value={draft.key}
            onChange={(event) => change({ key: event.target.value })}
          />
        </div>
      </div>
      {draft.key && (
        <p className="caption">
          The key is saved in this browser without encryption, and goes only to this address. Exported settings leave it out. Use a key with a
          spending limit.
        </p>
      )}
      {draft.key && url && isPlain(url) && (
        <p className="ai-problem" role="alert">
          This address starts with http, so others on the way can read the key and your text. Use https if the server offers it.
        </p>
      )}
      <div className="row wrap">
        <Button onClick={test} disabled={busy}>
          {busy ? "Testing" : "Test connection"}
        </Button>
        <Button variant="primary" onClick={save}>
          Save connection
        </Button>
        {onClose && (
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        )}
        {saved && (
          <Button
            variant="ghost"
            onClick={() => {
              removeConnection(start.id);
              toast(`${start.name} removed`, () => saveConnection(start));
              onClose?.();
            }}
          >
            Remove
          </Button>
        )}
        <span role="status" className="caption">
          {models &&
            !error &&
            (models.length
              ? `Connected. ${models.length} ${models.length === 1 ? "model" : "models"} found.`
              : "Connected, but no models are listed.")}
        </span>
      </div>
      <Problem error={error} />
    </section>
  );
}

/** What someone should know before their text goes anywhere. Shown once for each address. */
function Notice({ connection }: { connection: Connection }) {
  const place = placeOf(connection.url);
  return (
    <section className="ai-link notice" aria-label="Before you use this">
      <h2>This tool sends your text to {hostOf(connection.url)}</h2>
      <ul>
        <li>
          Unlike the other tools here, it does not work inside your browser. What you type or open goes to {WHERE[place]}
          {place === "internet" ? ", whose owner may keep it or learn from it. Read their terms." : "."}
        </li>
        {place !== "internet" && <li>If that program passes requests on to a cloud model, your text goes there too.</li>}
        {isPlain(connection.url) && <li>The address starts with http, so others on the same network can read what is sent.</li>}
        <li>Leave out passwords, and anything private that you would not hand to the owner of that server.</li>
        <li>Models make mistakes and can state them with confidence. Check anything that matters.</li>
      </ul>
      <div className="row wrap">
        <Button variant="primary" onClick={() => agreeTo(connection.url)}>
          I understand, continue
        </Button>
      </div>
    </section>
  );
}

/** The connection in use, once it is set up and agreed to. */
export function useModel(): Connection | null {
  useEffect(() => connections.start(), []);
  const all = useStore(connections.store, null);
  const active = all?.list.find(({ id }) => id === all.active);
  return all && active && hasAgreed(all, active.url) ? active : null;
}

/** Sets up, chooses and explains the connection. Every AI tool shows it first. */
export function ModelLink() {
  const all = useStore(connections.store, null);
  const [editing, setEditing] = useState<Connection | null>(null);
  const [first] = useState(newConnection);
  if (!all) return null;
  const active = all.list.find(({ id }) => id === all.active);
  if (editing)
    return <Editor key={editing.id} start={editing} saved={all.list.some(({ id }) => id === editing.id)} onClose={() => setEditing(null)} />;
  if (!active) return <Editor start={first} saved={false} />;
  return (
    <>
      <div className="view-form">
        <div className="wide">
          <Select
            label="Model connection"
            value={active.id}
            onChange={chooseConnection}
            choices={all.list.map(({ id, name, model }) => [id, `${name}, ${model}`] as const)}
          />
        </div>
        <Button icon={Pencil} onClick={() => setEditing(active)}>
          Edit
        </Button>
        <Button icon={Plus} onClick={() => setEditing(newConnection())}>
          Add
        </Button>
      </div>
      {hasAgreed(all, active.url) ? (
        <p className="caption">
          Sends your text to {hostOf(active.url)}, {WHERE[placeOf(active.url)]}.
        </p>
      ) : (
        <Notice connection={active} />
      )}
    </>
  );
}
