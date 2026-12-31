/** cURL and Postman, in and out. */
import { words } from "../core/shell";
import type { Wire } from "./build";
import { cleanRows, newId, newRequest, noAuth, noBody, METHODS, type ApiRequest, type Collection, type Environment } from "./collection";

const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;

export function toCurl(wire: Wire): string {
  const parts = [`curl ${wire.method === "GET" ? "" : wire.method === "HEAD" ? "-I " : `-X ${wire.method} `}${quote(wire.url)}`];
  for (const [name, value] of wire.headers) parts.push(`-H ${quote(`${name}: ${value}`)}`);
  if (wire.body !== null) parts.push(`--data-raw ${quote(wire.body)}`);
  return parts.join(" \\\n  ");
}

const VALUED = new Set("X H d u A e b m o x F T w D c E K r".split(" "));
const LONG_VALUED = new Set(["request", "header", "data", "data-raw", "data-binary", "data-ascii", "data-urlencode", "json", "user", "user-agent", "referer", "cookie", "url", "form", "max-time", "connect-timeout", "output", "proxy"]);

/** A curl command as a request. Throws when it is not one. Parts that a request cannot hold are left out. */
export function fromCurl(command: string): ApiRequest {
  const list = words(command.trim().replace(/^\$\s+/, ""));
  if (!/^(.*\/)?curl(\.exe)?$/i.test(list[0] ?? "")) throw new Error("This is not a curl command. It should start with curl.");
  const request = newRequest({ name: "From cURL", method: "" });
  const data: string[] = [];
  const fields: { key: string; value: string }[] = [];
  let url = "";
  let asQuery = false;
  let json = false;
  const apply = (flag: string, value: string) => {
    if (flag === "X" || flag === "request") request.method = value.toUpperCase();
    else if (flag === "H" || flag === "header") {
      const colon = value.indexOf(":");
      if (colon > 0) request.headers.push({ on: true, key: value.slice(0, colon).trim(), value: value.slice(colon + 1).trim() });
    } else if (["d", "data", "data-raw", "data-binary", "data-ascii", "data-urlencode", "json"].includes(flag)) {
      json ||= flag === "json";
      data.push(value);
    } else if (flag === "F" || flag === "form") {
      const [key, field = ""] = value.split(/=(.*)/s);
      fields.push({ key: key!, value: field });
    } else if (flag === "u" || flag === "user") {
      const [user, password = ""] = value.split(/:(.*)/s);
      request.auth = { ...noAuth(), type: "basic", user: user!, password };
    } else if (flag === "A" || flag === "user-agent") request.headers.push({ on: true, key: "User-Agent", value });
    else if (flag === "b" || flag === "cookie") request.headers.push({ on: true, key: "Cookie", value });
    else if (flag === "url") url = value;
    else if (flag === "G" || flag === "get") asQuery = true;
    else if (flag === "I" || flag === "head") request.method = "HEAD";
  };
  for (let i = 1; i < list.length; i++) {
    const word = list[i]!;
    if (word.startsWith("--")) apply(word.slice(2), LONG_VALUED.has(word.slice(2)) ? (list[++i] ?? "") : "");
    else if (word.startsWith("-") && word.length > 1) {
      for (let j = 1; j < word.length; j++) {
        const flag = word[j]!;
        if (!VALUED.has(flag)) apply(flag, "");
        else {
          apply(flag, word.slice(j + 1) || (list[++i] ?? ""));
          break;
        }
      }
    } else url = word;
  }
  if (!url) throw new Error("There is no address in this command.");
  if (asQuery && data.length) url += `${url.includes("?") ? "&" : "?"}${data.splice(0).join("&")}`;
  request.url = url;
  const typed = request.headers.find((h) => h.key.toLowerCase() === "content-type")?.value ?? "";
  if (fields.length) request.body = { mode: "form", text: "", fields: cleanRows(fields) };
  else if (data.length) {
    const body = data.join("&");
    if (json || /json/i.test(typed)) request.body = { ...noBody(), mode: "json", text: body };
    else if (!typed || /x-www-form-urlencoded/i.test(typed)) {
      const pairs = [...new URLSearchParams(body)].map(([key, value]) => ({ key, value }));
      request.body = /^[^=&\s{[]+=/.test(body) ? { mode: "form", text: "", fields: cleanRows(pairs) } : { ...noBody(), mode: "text", text: body };
    } else request.body = { ...noBody(), mode: "text", text: body };
  }
  request.method ||= data.length || fields.length ? "POST" : "GET";
  if (!(METHODS as readonly string[]).includes(request.method)) request.method = "GET";
  return request;
}

/* ---------- Postman (collection format 2.1, and environments) ---------- */

type Json = Record<string, unknown>;
const record = (value: unknown): Json => (value && typeof value === "object" ? (value as Json) : {});
const items = (value: unknown): Json[] => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const rows = (value: unknown) => items(value).map((r) => ({ on: !r.disabled && r.enabled !== false, key: text(r.key), value: text(r.value) }));

function readAuth(value: unknown) {
  const auth = record(value);
  const type = text(auth.type);
  // Version 2.1 keeps a list of {key, value}; 2.0 kept one object.
  const of = (name: string) => {
    const held = auth[type];
    return Array.isArray(held) ? text(items(held).find((r) => r.key === name)?.value) : text(record(held)[name]);
  };
  if (type === "bearer") return { ...noAuth(), type: "bearer" as const, token: of("token") };
  if (type === "basic") return { ...noAuth(), type: "basic" as const, user: of("username"), password: of("password") };
  if (type === "apikey") return { ...noAuth(), type: "apikey" as const, key: of("key"), value: of("value"), in: of("in") === "query" ? ("query" as const) : ("header" as const) };
  return null;
}

export interface Imported {
  requests: ApiRequest[];
  environments: Environment[];
  /** What could not be brought over. */
  notes: string[];
}

/** A Postman collection or environment export. Throws when the file is neither. */
export function fromPostman(source: string): Imported {
  let data: Json;
  try {
    data = record(JSON.parse(source));
  } catch {
    throw new Error("That file is not JSON.");
  }
  if (Array.isArray(data.values)) {
    return { requests: [], environments: [{ id: newId(), name: text(data.name) || "Environment", vars: rows(data.values) }], notes: [] };
  }
  if (!Array.isArray(data.item)) throw new Error("That file is not a Postman collection or environment.");
  const requests: ApiRequest[] = [];
  const notes = new Set<string>();
  const walk = (list: Json[], folder: string, inherited: unknown, depth: number) => {
    for (const item of list) {
      if (requests.length >= 500 || depth > 10) return;
      if (item.event) notes.add("Scripts and tests are not run here.");
      if (Array.isArray(item.item)) {
        walk(items(item.item), folder ? `${folder} / ${text(item.name)}` : text(item.name), item.auth ?? inherited, depth + 1);
        continue;
      }
      const raw = typeof item.request === "string" ? { url: item.request } : record(item.request);
      const url = typeof raw.url === "string" ? raw.url : text(record(raw.url).raw);
      const method = text(raw.method).toUpperCase() || "GET";
      const body = record(raw.body);
      const request = newRequest({
        name: text(item.name) || url,
        folder,
        method: (METHODS as readonly string[]).includes(method) ? method : "GET",
        url,
        headers: rows(raw.header),
        auth: readAuth(raw.auth ?? inherited) ?? noAuth(),
      });
      if (body.mode === "raw") {
        const language = text(record(record(body.options).raw).language);
        request.body = { ...noBody(), mode: language === "json" || /^\s*[{[]/.test(text(body.raw)) ? "json" : "text", text: text(body.raw) };
      } else if (body.mode === "urlencoded") request.body = { ...noBody(), mode: "form", fields: rows(body.urlencoded) };
      else if (body.mode) notes.add("Files and form-data bodies are not brought over.");
      requests.push(request);
    }
  };
  walk(items(data.item), "", data.auth, 0);
  const variables = rows(data.variable);
  const environments = variables.length ? [{ id: newId(), name: `${text(record(data.info).name) || "Collection"} variables`, vars: variables }] : [];
  return { requests, environments, notes: [...notes] };
}

const list = (values: { key: string; value: string; on: boolean }[]) => values.filter((v) => v.key).map(({ key, value, on }) => ({ key, value, ...(on ? {} : { disabled: true }) }));

function writeAuth({ auth }: ApiRequest) {
  const entry = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => ({ key, value, type: "string" }));
  if (auth.type === "bearer") return { type: "bearer", bearer: entry({ token: auth.token }) };
  if (auth.type === "basic") return { type: "basic", basic: entry({ username: auth.user, password: auth.password }) };
  if (auth.type === "apikey") return { type: "apikey", apikey: entry({ key: auth.key, value: auth.value, in: auth.in }) };
  return { type: "noauth" };
}

export function toPostman(collection: Collection, name: string): string {
  const one = (request: ApiRequest) => ({
    name: request.name,
    request: {
      method: request.method,
      header: list(request.headers),
      auth: writeAuth(request),
      url: { raw: request.url },
      ...(request.body.mode === "form"
        ? { body: { mode: "urlencoded", urlencoded: list(request.body.fields) } }
        : request.body.mode === "none"
          ? {}
          : { body: { mode: "raw", raw: request.body.text, options: { raw: { language: request.body.mode } } } }),
    },
  });
  const folders = new Map<string, ApiRequest[]>();
  for (const request of collection.requests) folders.set(request.folder, [...(folders.get(request.folder) ?? []), request]);
  const item = [...folders].flatMap(([folder, requests]): unknown[] => (folder ? [{ name: folder, item: requests.map(one) }] : requests.map(one)));
  return JSON.stringify({ info: { name, schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json" }, item }, null, 2);
}
