/** A saved request with its variables and authorisation worked out: what is put on the wire. */
import type { ApiRequest, Environment, Row } from "./collection";

export interface Wire {
  url: string;
  method: string;
  headers: [string, string][];
  body: string | null;
}

export interface Built {
  wire: Wire;
  /** Variables named in {{ }} that the environment does not have. */
  missing: string[];
  /** Headers a browser sets itself and will not let a page choose. */
  dropped: string[];
}

/** https://fetch.spec.whatwg.org/#forbidden-request-header */
const FORBIDDEN = new Set(
  "accept-charset accept-encoding access-control-request-headers access-control-request-method connection content-length cookie cookie2 date dnt expect host keep-alive origin referer set-cookie te trailer transfer-encoding upgrade via".split(" "),
);
export const isForbidden = (name: string) => FORBIDDEN.has(name.toLowerCase()) || /^(proxy-|sec-)/i.test(name);

const base64 = (text: string) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export function substituter(environment: Environment | undefined) {
  const values = new Map((environment?.vars ?? []).filter((v) => v.on && v.key).map((v) => [v.key, v.value]));
  const missing = new Set<string>();
  const fill = (text: string) =>
    text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name: string) => {
      const found = values.get(name);
      if (found !== undefined) return found;
      missing.add(name);
      return whole;
    });
  return { fill, missing };
}

const used = (rows: Row[]) => rows.filter((r) => r.on && r.key);

export function build(request: ApiRequest, environment?: Environment): Built {
  const { fill, missing } = substituter(environment);
  let url = fill(request.url.trim());
  const secure = request.method === "WS" ? "wss" : "https";
  if (url && !/^[a-z][a-z\d+.-]*:/i.test(url)) url = `${/^(localhost|127\.|\[::1\])/.test(url) ? secure.slice(0, -1) : secure}://${url}`;
  else if (/^(localhost|127\.)[^/]*:\d/i.test(url)) url = `${secure.slice(0, -1)}://${url}`;

  const headers: [string, string][] = [];
  const dropped: string[] = [];
  for (const row of used(request.headers)) {
    const name = fill(row.key).trim();
    if (isForbidden(name)) dropped.push(name);
    else headers.push([name, fill(row.value)]);
  }
  const has = (name: string) => headers.some(([key]) => key.toLowerCase() === name.toLowerCase());
  const set = (name: string, value: string) => {
    if (name && !has(name)) headers.push([name, value]);
  };

  const { auth } = request;
  if (auth.type === "bearer" && auth.token) set("Authorization", `Bearer ${fill(auth.token)}`);
  if (auth.type === "basic" && (auth.user || auth.password)) set("Authorization", `Basic ${base64(`${fill(auth.user)}:${fill(auth.password)}`)}`);
  if (auth.type === "apikey" && auth.key) {
    if (auth.in === "header") set(fill(auth.key), fill(auth.value));
    else {
      const [address, hash] = url.split(/#(.*)/s);
      url = `${address}${address!.includes("?") ? "&" : "?"}${encodeURIComponent(fill(auth.key))}=${encodeURIComponent(fill(auth.value))}${hash ? `#${hash}` : ""}`;
    }
  }

  let body: string | null = null;
  // A browser refuses a body with these.
  if (!["GET", "HEAD", "WS"].includes(request.method)) {
    if (request.body.mode === "json") {
      body = fill(request.body.text);
      set("Content-Type", "application/json");
    } else if (request.body.mode === "text") {
      body = fill(request.body.text);
      set("Content-Type", "text/plain;charset=UTF-8");
    } else if (request.body.mode === "form") {
      body = new URLSearchParams(used(request.body.fields).map((f) => [fill(f.key), fill(f.value)])).toString();
      set("Content-Type", "application/x-www-form-urlencoded");
    }
  }
  return { wire: { url, method: request.method, headers, body }, missing: [...missing], dropped };
}

/* ---------- The query part of the address, as rows ---------- */

const safeDecode = (text: string) => {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    return text;
  }
};
const encodePart = (text: string) => encodeURIComponent(text).replace(/%7B%7B/g, "{{").replace(/%7D%7D/g, "}}");

export function queryRows(url: string): Row[] {
  const query = url.split("#")[0]!.split(/\?(.*)/s)[1];
  if (!query) return [];
  return query.split("&").map((pair) => {
    const [key, value = ""] = pair.split(/=(.*)/s);
    return { on: true, key: safeDecode(key!), value: safeDecode(value) };
  });
}

export function withQuery(url: string, rows: Row[]): string {
  const [address, hash] = url.split(/#(.*)/s);
  const base = address!.split("?")[0]!;
  const query = rows
    .filter((r) => r.on && (r.key || r.value))
    .map((r) => `${encodePart(r.key)}${r.value ? `=${encodePart(r.value)}` : ""}`)
    .join("&");
  return `${base}${query ? `?${query}` : ""}${hash === undefined ? "" : `#${hash}`}`;
}
