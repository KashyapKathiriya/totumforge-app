/** A collection of requests: what a file holds. Plain data, so it can be saved, sent to a server later, or exported. */

export interface Row {
  on: boolean;
  key: string;
  value: string;
}

export type AuthType = "none" | "bearer" | "basic" | "apikey";
export interface Auth {
  type: AuthType;
  token: string;
  user: string;
  password: string;
  key: string;
  value: string;
  in: "header" | "query";
}

export type BodyMode = "none" | "json" | "text" | "form";
export interface Body {
  mode: BodyMode;
  text: string;
  fields: Row[];
}

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "WS"] as const;

export interface ApiRequest {
  id: string;
  name: string;
  folder: string;
  method: string;
  url: string;
  headers: Row[];
  auth: Auth;
  body: Body;
}

export interface Environment {
  id: string;
  name: string;
  vars: Row[];
}

export interface Sent {
  at: number;
  method: string;
  url: string;
  /** 0 when no answer came. */
  status: number;
  ms: number;
}

export interface Collection {
  requests: ApiRequest[];
  active: string;
  environments: Environment[];
  /** Empty for no environment. */
  environment: string;
  history: Sent[];
}

export const MOST_HISTORY = 50;
export const MOST_REQUESTS = 500;

let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const noAuth = (): Auth => ({ type: "none", token: "", user: "", password: "", key: "", value: "", in: "header" });
export const noBody = (): Body => ({ mode: "none", text: "", fields: [] });
export const newRequest = (with_: Partial<ApiRequest> = {}): ApiRequest => ({
  id: newId(),
  name: "New request",
  folder: "",
  method: "GET",
  url: "",
  headers: [],
  auth: noAuth(),
  body: noBody(),
  ...with_,
});

export function blankCollection(): Collection {
  const request = newRequest();
  return { requests: [request], active: request.id, environments: [], environment: "", history: [] };
}

export function sampleCollection(): Collection {
  const list = newRequest({ name: "List posts", url: "{{base}}/posts?_limit=3" });
  const create = newRequest({
    name: "Create a post",
    method: "POST",
    url: "{{base}}/posts",
    body: { mode: "json", text: '{\n  "title": "Hello",\n  "userId": 1\n}', fields: [] },
  });
  return {
    requests: [list, create],
    active: list.id,
    environments: [{ id: "sample", name: "Sample", vars: [{ on: true, key: "base", value: "https://jsonplaceholder.typicode.com" }] }],
    environment: "sample",
    history: [],
  };
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const list = (value: unknown, most: number): unknown[] => (Array.isArray(value) ? value.slice(0, most) : []);
const text = (value: unknown, or = "") => (typeof value === "string" ? value : or);
const oneOf = <T extends string>(value: unknown, choices: readonly T[], or: T): T => (choices.includes(value as T) ? (value as T) : or);

export const cleanRows = (value: unknown): Row[] =>
  list(value, 200).map((raw) => {
    const row = record(raw);
    return { on: row.on !== false, key: text(row.key), value: text(row.value) };
  });

export function cleanRequest(value: unknown): ApiRequest {
  const raw = record(value);
  const auth = record(raw.auth);
  const body = record(raw.body);
  return {
    id: text(raw.id) || newId(),
    name: text(raw.name, "Request").slice(0, 200),
    folder: text(raw.folder).slice(0, 200),
    method: oneOf(raw.method, METHODS, "GET"),
    url: text(raw.url),
    headers: cleanRows(raw.headers),
    auth: {
      type: oneOf(auth.type, ["none", "bearer", "basic", "apikey"], "none"),
      token: text(auth.token),
      user: text(auth.user),
      password: text(auth.password),
      key: text(auth.key),
      value: text(auth.value),
      in: oneOf(auth.in, ["header", "query"], "header"),
    },
    body: { mode: oneOf(body.mode, ["none", "json", "text", "form"], "none"), text: text(body.text), fields: cleanRows(body.fields) },
  };
}

/** Turns whatever was saved into a collection that can be shown. */
export function cleanCollection(value: unknown): Collection {
  const raw = record(value);
  if (!Array.isArray(raw.requests)) return sampleCollection();
  const requests = list(raw.requests, MOST_REQUESTS).map(cleanRequest);
  if (!requests.length) requests.push(newRequest());
  const environments = list(raw.environments, 50).map((item) => {
    const env = record(item);
    return { id: text(env.id) || newId(), name: text(env.name, "Environment").slice(0, 100), vars: cleanRows(env.vars) };
  });
  return {
    requests,
    active: requests.some((r) => r.id === raw.active) ? String(raw.active) : requests[0]!.id,
    environments,
    environment: environments.some((e) => e.id === raw.environment) ? String(raw.environment) : "",
    history: list(raw.history, MOST_HISTORY).map((item) => {
      const sent = record(item);
      return { at: Number(sent.at) || 0, method: text(sent.method), url: text(sent.url), status: Number(sent.status) || 0, ms: Number(sent.ms) || 0 };
    }),
  };
}
