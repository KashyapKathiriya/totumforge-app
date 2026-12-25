import { findSecrets, isSensitiveName } from "../../core/secrets";

export const HIDDEN = "REMOVED";

function scrubText(text: string): string {
  const found = findSecrets(text).sort((a, b) => a.start - b.start);
  let out = "";
  let at = 0;
  for (const { start, end } of found) {
    if (end <= at) continue;
    out += text.slice(at, Math.max(at, start)) + (start >= at ? HIDDEN : "");
    at = end;
  }
  return out + text.slice(at);
}
/** Hides the values of telling names in a query or fragment, keeping the rest of the address. */
const scrubAddress = (text: string) =>
  text
    .replace(/(\b[a-z][\w+.-]*:\/\/)[^/\s?#@"']+@/gi, `$1${HIDDEN}@`)
    .replace(/([?&#;])([^=&#;\s"'?]+)=([^&#;\s"']*)/g, (whole, mark: string, name: string, value: string) => {
      let plain = name;
      try {
        plain = decodeURIComponent(name);
      } catch {}
      return value && isSensitiveName(plain) ? `${mark}${name}=${HIDDEN}` : whole;
    });

const BODY_KEYS = new Set(["content", "postData"]);

/**
 * A copy of a HAR without cookies, credentials or, when asked, bodies.
 * It walks everything, so that fields added by one browser are covered too.
 */
export function sanitize(har: unknown, dropBodies: boolean): unknown {
  const walk = (value: unknown, key: string, depth: number): unknown => {
    if (depth > 100) return HIDDEN;
    if (typeof value === "string") return scrubText(scrubAddress(value));
    if (Array.isArray(value)) return key === "cookies" ? [] : value.map((item) => walk(item, key, depth + 1));
    if (!value || typeof value !== "object") return value;
    const node = value as Record<string, unknown>;
    // Headers, parameters and form fields come as { name, value }.
    const telling = typeof node.name === "string" && isSensitiveName(node.name);
    const entries = Object.entries(node)
      .filter(([k]) => !(dropBodies && ((BODY_KEYS.has(key) && ["text", "params", "encoding"].includes(k)) || k === "_webSocketMessages")))
      .map(([k, v]) => {
        if ((telling && k === "value") || (k !== "cookies" && typeof v === "string" && v && isSensitiveName(k))) return [k, HIDDEN];
        // A body in Base64 cannot be searched, so it goes.
        if (k === "text" && node.encoding === "base64") return [k, HIDDEN];
        return [k, walk(v, k, depth + 1)];
      });
    return Object.fromEntries(entries);
  };
  return walk(har, "", 0);
}
