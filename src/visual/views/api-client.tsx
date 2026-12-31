"use client";
import { Copy, Download, FileUp, Plus, Send, Settings2, SquareTerminal, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  blankCollection,
  build,
  cleanCollection,
  fromCurl,
  fromPostman,
  METHODS,
  MOST_HISTORY,
  MOST_REQUESTS,
  newId,
  newRequest,
  queryRows,
  toCurl,
  toPostman,
  withQuery,
  type ApiRequest,
  type AuthType,
  type BodyMode,
  type Collection,
  type Environment,
} from "@/bridge/api";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";
import { chooseFiles, copyText, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { fileStore, slot } from "@/visual/workspace/files";
import { PasteCurl, Picks, Rows, Sheet } from "./api/parts";
import { Response } from "./api/Response";
import { openSocket, send, type Answer, type Line } from "./api/transport";
import "./api/api.css";

const store = fileStore("apiclient", cleanCollection, blankCollection);
const EMPTY: Collection = { requests: [], active: "", environments: [], environment: "", history: [] };

type Tab = "params" | "headers" | "auth" | "body";
type State = { kind: "idle" } | { kind: "busy" } | { kind: "answer"; answer: Answer } | { kind: "failed"; title: string; why: string; curl: boolean };

function explain(reason: string, url: string): State {
  if (reason === "cancelled") return { kind: "idle" };
  if (reason === "timeout") return { kind: "failed", title: "No answer in 60 seconds", why: "The server took too long.", curl: true };
  if (reason === "worker") return { kind: "failed", title: "The sender could not start", why: "Reload the page and try again.", curl: false };
  const insecure = location.protocol === "https:" && /^http:\/\/(?!localhost|127\.)/i.test(url);
  return {
    kind: "failed",
    title: "The browser could not read an answer",
    why: insecure
      ? "A secure page may not call an http address, except on this computer. Use https, or run the cURL command in a terminal."
      : "The server may be unreachable, or it does not let web pages read its answers (CORS). If the server is yours, send Access-Control-Allow-Origin for this site. If not, run the cURL command in a terminal, which has no such rule.",
    curl: true,
  };
}

export default function ApiClient() {
  const data = useStore(store, EMPTY);
  const request = data.requests.find((r) => r.id === data.active) ?? data.requests[0];
  const environment = data.environments.find((e) => e.id === data.environment);
  const [tab, setTab] = useState<Tab>("params");
  const [sheet, setSheet] = useState<"curl" | "env" | null>(null);
  const [states, setStates] = useState<Record<string, State>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState<{ id: string; open: boolean } | null>(null);
  const running = useRef(new Map<string, AbortController>());
  const socket = useRef<ReturnType<typeof openSocket> | null>(null);
  useEffect(() => {
    const sent = running.current;
    return () => {
      socket.current?.drop();
      for (const one of sent.values()) one.abort();
    };
  }, []);

  const built = useMemo(() => (request ? build(request, environment) : null), [request, environment]);
  const groups = useMemo(() => [...new Set(data.requests.map((r) => r.folder))], [data.requests]);
  useActiveTool({ slug: "api-client", copy: () => (built ? toCurl(built.wire) : ""), download: () => exportPostman() });

  if (!request || !built) return null;
  const isSocket = request.method === "WS";
  const state = states[request.id] ?? { kind: "idle" };
  const linked = connected?.id === request.id;

  const update = (patch: Partial<ApiRequest>) => store.set((all) => ({ ...all, requests: all.requests.map((r) => (r.id === request.id ? { ...r, ...patch } : r)) }));
  const add = (requests: ApiRequest[], environments: Environment[] = []) => {
    if (data.requests.length + requests.length > MOST_REQUESTS) return toast(`A collection holds up to ${MOST_REQUESTS} requests.`);
    store.set((all) => ({
      ...all,
      requests: [...all.requests, ...requests],
      active: requests[0]?.id ?? all.active,
      environments: [...all.environments, ...environments],
      environment: all.environment || environments[0]?.id || "",
    }));
  };
  const remove = () => {
    const before = data;
    running.current.get(request.id)?.abort();
    if (linked) socket.current?.close();
    store.set((all) => {
      const requests = all.requests.filter((r) => r.id !== request.id);
      if (!requests.length) requests.push(newRequest());
      return { ...all, requests, active: requests[0]!.id };
    });
    toast(`Removed “${request.name}”`, () => store.set(before));
  };

  const go = async () => {
    const { wire, missing } = built;
    if (!wire.url) return toast("Type an address first.");
    if (missing.length) return toast(`Not in this environment: ${missing.join(", ")}`);
    const id = request.id;
    if (isSocket) {
      socket.current?.drop();
      setLines([]);
      setConnected({ id, open: false });
      socket.current = openSocket(wire.url, {
        line: (line) => setLines((all) => [...all.slice(-199), line]),
        state: (open) => setConnected(open ? { id, open } : null),
      });
      return;
    }
    const controller = new AbortController();
    running.current.get(id)?.abort();
    running.current.set(id, controller);
    const show = (next: State) => setStates((all) => ({ ...all, [id]: next }));
    // The address is kept as written, so that a secret in a variable is not copied into the history.
    const record = (status: number, ms: number) =>
      store.set((all) => ({ ...all, history: [{ at: Date.now(), method: wire.method, url: request.url, status, ms }, ...all.history].slice(0, MOST_HISTORY) }));
    show({ kind: "busy" });
    try {
      const answer = await send(wire, controller.signal);
      record(answer.status, answer.ms);
      show({ kind: "answer", answer });
    } catch (error) {
      const next = explain(error instanceof Error ? error.message : String(error), wire.url);
      if (next.kind === "failed") record(0, 0);
      // A newer send has already taken this one's place.
      if (running.current.get(id) === controller) show(next);
    }
  };

  function exportPostman() {
    const name = slot("apiclient").get()?.name ?? "API collection";
    downloadText(toPostman(data, name), `${name.replace(/[\\/:*?"<>|]+/g, " ")}.postman_collection.json`);
  }
  const importFile = () =>
    chooseFiles({ accept: ".json" }, ([file]) => {
      if (!file) return;
      if (file.blob.size > 5 * 1024 * 1024) return toast("That file is over 5 MB.");
      void file.blob.text().then((text) => {
        try {
          const found = fromPostman(text);
          add(found.requests, found.environments);
          toast([`Imported ${found.requests.length} requests and ${found.environments.length} environments.`, ...found.notes].join(" "));
        } catch (error) {
          toast(error instanceof Error ? error.message : "That file could not be read.");
        }
      });
    });
  const importCurl = (command: string) => {
    try {
      add([fromCurl(command)]);
      setSheet(null);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "That command could not be read.";
    }
  };
  const copyCurl = () => void copyText(toCurl(built.wire), "cURL command copied");

  const { auth, body } = request;
  const count = (rows: { on: boolean; key: string }[]) => {
    const n = rows.filter((r) => r.on && r.key).length;
    return n ? ` (${n})` : "";
  };
  const field = (label: string, value: string, onChange: (value: string) => void) => (
    <label>
      <span>{label}</span>
      <Input value={value} spellCheck={false} autoCapitalize="off" autoComplete="off" onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  return (
    <div className="view api">
      <div className="api-top">
        <span className="api-env">
          <Select value={data.environment} aria-label="Environment" onChange={(e) => store.set((all) => ({ ...all, environment: e.target.value }))}>
            <option value="">No environment</option>
            {data.environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </Select>
          <IconButton label="Edit variables" icon={Settings2} onClick={() => setSheet("env")} />
        </span>
        <span className="grow" />
        <Button icon={SquareTerminal} onClick={() => setSheet("curl")}>
          Import cURL
        </Button>
        <Button icon={FileUp} onClick={importFile}>
          Import Postman
        </Button>
        <Button icon={Download} onClick={exportPostman}>
          Export
        </Button>
      </div>

      <div className="api-main">
        <nav className="api-side" aria-label="Requests">
          <Button icon={Plus} onClick={() => add([newRequest()])}>
            New request
          </Button>
          {groups.map((folder) => (
            <section key={folder}>
              {folder && <h2 className="caption">{folder}</h2>}
              <ul>
                {data.requests
                  .filter((r) => r.folder === folder)
                  .map((r) => (
                    <li key={r.id}>
                      <button type="button" aria-current={r.id === request.id || undefined} onClick={() => store.set((all) => ({ ...all, active: r.id }))}>
                        <span className="api-method" data-method={r.method}>
                          {r.method}
                        </span>
                        <span className="api-name">{r.name}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          {data.history.length > 0 && (
            <details>
              <summary>History</summary>
              <ul>
                {data.history.map((sent, i) => (
                  <li key={`${sent.at}${i}`}>
                    <button type="button" title={new Date(sent.at).toLocaleString()} onClick={() => add([newRequest({ name: "From history", method: sent.method, url: sent.url })])}>
                      <span className="api-method" data-method={sent.method}>
                        {sent.method}
                      </span>
                      <span className="api-name">{sent.url}</span>
                      <span className="num">{sent.status || "–"}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" onClick={() => store.set((all) => ({ ...all, history: [] }))}>
                Clear history
              </Button>
            </details>
          )}
        </nav>

        <div className="api-work">
          <div className="api-title">
            <Input className="api-rename" aria-label="Request name" value={request.name} onChange={(e) => update({ name: e.target.value })} />
            <Input className="api-folder" aria-label="Folder" placeholder="Folder" value={request.folder} onChange={(e) => update({ folder: e.target.value })} />
            <IconButton label="Copy as cURL" icon={Copy} disabled={isSocket} onClick={copyCurl} />
            <IconButton label="Remove request" icon={Trash2} onClick={remove} />
          </div>
          <form
            className="api-send"
            onSubmit={(event) => {
              event.preventDefault();
              if (isSocket && linked) socket.current?.close();
              else void go();
            }}
          >
            <Select value={request.method} aria-label="Method" onChange={(e) => update({ method: e.target.value })}>
              {METHODS.map((method) => (
                <option key={method} value={method}>
                  {method === "WS" ? "WebSocket" : method}
                </option>
              ))}
            </Select>
            <Input
              className="api-url"
              aria-label="Address"
              placeholder={isSocket ? "wss://example.com/socket" : "https://api.example.com/items"}
              value={request.url}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              onChange={(e) => update({ url: e.target.value })}
            />
            {state.kind === "busy" ? (
              <Button icon={X} onClick={() => running.current.get(request.id)?.abort()}>
                Cancel
              </Button>
            ) : (
              <Button type="submit" variant="default" icon={Send}>
                {!isSocket ? "Send" : linked ? "Disconnect" : "Connect"}
              </Button>
            )}
          </form>
          {built.missing.length > 0 && <p className="api-warn">Not in this environment: {built.missing.join(", ")}</p>}
          {built.dropped.length > 0 && <p className="api-warn">A browser sets these itself, so they are not sent: {built.dropped.join(", ")}</p>}

          {isSocket ? (
            <section className="api-answer" aria-label="Messages">
              <p className="caption">A browser cannot add headers to a WebSocket. Put a token in the address if the server needs one.</p>
              <form
                className="api-send"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!message || !(linked && connected.open)) return;
                  socket.current?.say(message);
                  setMessage("");
                }}
              >
                <Input aria-label="Message" placeholder="Message" value={message} onChange={(e) => setMessage(e.target.value)} />
                <Button type="submit" disabled={!(linked && connected.open) || !message}>
                  Send message
                </Button>
              </form>
              <ol className="api-log" aria-live="polite" tabIndex={0} aria-label="Log">
                {lines.map((line, i) => (
                  <li key={i} data-way={line.way}>
                    <span className="num">{new Date(line.at).toLocaleTimeString()}</span>
                    <span>{line.way === "in" ? "Received" : line.way === "out" ? "Sent" : ""}</span>
                    <code>{line.text}</code>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <>
              <Picks
                label="Request part"
                value={tab}
                onPick={setTab}
                choices={[
                  ["params", `Params${count(queryRows(request.url))}`],
                  ["headers", `Headers${count(request.headers)}`],
                  ["auth", auth.type === "none" ? "Auth" : "Auth (on)"],
                  ["body", body.mode === "none" ? "Body" : "Body (on)"],
                ]}
              />
              <div className="api-part">
                {tab === "params" && <Rows noun="Parameter" switches={false} rows={queryRows(request.url)} onChange={(rows) => update({ url: withQuery(request.url, rows) })} />}
                {tab === "headers" && <Rows noun="Header" rows={request.headers} onChange={(headers) => update({ headers })} />}
                {tab === "auth" && (
                  <div className="api-fields">
                    <Picks<AuthType>
                      label="Authorisation"
                      value={auth.type}
                      onPick={(type) => update({ auth: { ...auth, type } })}
                      choices={[["none", "None"], ["bearer", "Bearer token"], ["basic", "Basic"], ["apikey", "API key"]]}
                    />
                    {auth.type === "bearer" && field("Token", auth.token, (token) => update({ auth: { ...auth, token } }))}
                    {auth.type === "basic" && (
                      <>
                        {field("User name", auth.user, (user) => update({ auth: { ...auth, user } }))}
                        {field("Password", auth.password, (password) => update({ auth: { ...auth, password } }))}
                      </>
                    )}
                    {auth.type === "apikey" && (
                      <>
                        {field("Key name", auth.key, (key) => update({ auth: { ...auth, key } }))}
                        {field("Key value", auth.value, (value) => update({ auth: { ...auth, value } }))}
                        <Picks label="Add to" value={auth.in} onPick={(where) => update({ auth: { ...auth, in: where } })} choices={[["header", "Header"], ["query", "Address"]]} />
                      </>
                    )}
                    {auth.type !== "none" && <p className="caption">Secrets are saved in this browser with the collection. Put them in an environment variable, such as {"{{token}}"}, to keep them in one place.</p>}
                  </div>
                )}
                {tab === "body" && (
                  <div className="api-fields">
                    <Picks<BodyMode> label="Body type" value={body.mode} onPick={(mode) => update({ body: { ...body, mode } })} choices={[["none", "None"], ["json", "JSON"], ["text", "Text"], ["form", "Form"]]} />
                    {(body.mode === "json" || body.mode === "text") && (
                      <Textarea className="api-code" aria-label="Body" rows={10} value={body.text} spellCheck={false} autoCapitalize="off" onChange={(e) => update({ body: { ...body, text: e.target.value } })} />
                    )}
                    {body.mode === "form" && <Rows noun="Field" rows={body.fields} onChange={(fields) => update({ body: { ...body, fields } })} />}
                    {body.mode !== "none" && (request.method === "GET" || request.method === "HEAD") && <p className="api-warn">A browser does not send a body with {request.method}.</p>}
                  </div>
                )}
              </div>

              <section className="api-answer" aria-label="Response">
                {state.kind === "idle" && <p className="caption">Press Send to see the answer here. Requests go from your browser straight to the address, without cookies.</p>}
                {state.kind === "busy" && <p role="status">Waiting for an answer…</p>}
                {state.kind === "answer" && <Response answer={state.answer} />}
                {state.kind === "failed" && (
                  <div className="api-failed" role="alert">
                    <strong>{state.title}</strong>
                    <p>{state.why}</p>
                    {state.curl && (
                      <Button icon={Copy} onClick={copyCurl}>
                        Copy as cURL
                      </Button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {sheet === "curl" && <PasteCurl onClose={() => setSheet(null)} onImport={importCurl} />}
      {sheet === "env" && (
        <Sheet title="Variables" onClose={() => setSheet(null)}>
          {environment ? (
            <>
              <Input
                aria-label="Environment name"
                value={environment.name}
                onChange={(e) => store.set((all) => ({ ...all, environments: all.environments.map((x) => (x.id === environment.id ? { ...x, name: e.target.value } : x)) }))}
              />
              <Rows noun="Variable" rows={environment.vars} onChange={(vars) => store.set((all) => ({ ...all, environments: all.environments.map((x) => (x.id === environment.id ? { ...x, vars } : x)) }))} />
              <p className="caption">Write {"{{name}}"} in an address, header, token or body to use one.</p>
            </>
          ) : (
            <p>An environment holds values such as a server address or a token, so that requests can name them as {"{{name}}"}.</p>
          )}
          <div className="row">
            <Button
              icon={Plus}
              onClick={() => {
                const id = newId();
                store.set((all) => ({ ...all, environment: id, environments: [...all.environments, { id, name: `Environment ${all.environments.length + 1}`, vars: [] }] }));
              }}
            >
              New environment
            </Button>
            {environment && (
              <Button icon={Trash2} onClick={() => store.set((all) => ({ ...all, environment: "", environments: all.environments.filter((x) => x.id !== environment.id) }))}>
                Delete this one
              </Button>
            )}
            <span className="grow" />
            <Button variant="default" onClick={() => setSheet(null)}>
              Done
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
