/** What each header does, and what looks wrong in the value given. */
export interface Finding {
  name: string;
  value: string;
  about: string;
  warnings: string[];
}

const DIRECTIVES: Record<string, string> = {
  "default-src": "fallback for everything not listed",
  "script-src": "where scripts may come from",
  "style-src": "where style sheets may come from",
  "img-src": "where pictures may come from",
  "font-src": "where fonts may come from",
  "connect-src": "where fetch, XHR and WebSockets may connect",
  "media-src": "where audio and video may come from",
  "object-src": "plugins such as <object>",
  "frame-src": "what may be shown in frames",
  "worker-src": "where workers may come from",
  "manifest-src": "where the app manifest may come from",
  "frame-ancestors": "who may show this page in a frame",
  "base-uri": "what <base> may point to",
  "form-action": "where forms may send",
  "upgrade-insecure-requests": "load http links as https",
  "report-uri": "where to report violations (old form)",
  "report-to": "which group gets violation reports",
  sandbox: "runs the page with limited powers",
  "require-trusted-types-for": "demands Trusted Types for DOM sinks",
  "trusted-types": "names the allowed Trusted Types policies",
};

function csp(value: string): [string, string[]] {
  const policy = new Map<string, string[]>();
  const warnings: string[] = [];
  for (const part of value.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (!name) continue;
    if (policy.has(name.toLowerCase())) warnings.push(`${name} appears twice. Only the first counts.`);
    else policy.set(name.toLowerCase(), sources);
    if (!(name.toLowerCase() in DIRECTIVES)) warnings.push(`${name} is not a directive this tool knows.`);
  }
  const scripts = policy.get("script-src") ?? policy.get("default-src");
  const strict = scripts?.some((s) => /^'(nonce-|sha(256|384|512)-)/.test(s));
  if (!scripts) warnings.push("Nothing limits scripts: add default-src or script-src.");
  else {
    if (scripts.includes("'unsafe-inline'") && !strict) warnings.push("'unsafe-inline' lets injected scripts run.");
    if (scripts.includes("'unsafe-eval'")) warnings.push("'unsafe-eval' lets text be run as code.");
    if (!scripts.includes("'strict-dynamic'") && scripts.some((s) => s === "*" || s === "https:" || s === "http:" || s === "data:"))
      warnings.push("Scripts may come from almost anywhere.");
  }
  if (!policy.has("object-src") && !policy.get("default-src")?.includes("'none'")) warnings.push("Set object-src 'none' to block plugins.");
  if (!policy.has("base-uri")) warnings.push("base-uri is not set, and default-src does not cover it.");
  if (!policy.has("frame-ancestors")) warnings.push("frame-ancestors is not set, so other sites may frame the page.");
  const lines = [...policy].map(([name, sources]) => `  ${name} ${sources.join(" ")}${DIRECTIVES[name] ? `  → ${DIRECTIVES[name]}` : ""}`);
  return [`Limits what the page may load and run.\n${lines.join("\n")}`, warnings];
}

const HEADERS: Record<string, (value: string) => [string, string[]]> = {
  "content-security-policy": csp,
  "content-security-policy-report-only": (value) => {
    const [about, warnings] = csp(value);
    return [`Report only: nothing is blocked.\n${about}`, warnings];
  },
  "strict-transport-security": (value) => {
    const age = Number(/max-age\s*=\s*"?(\d+)/i.exec(value)?.[1] ?? NaN);
    const warnings: string[] = [];
    if (Number.isNaN(age)) warnings.push("max-age is missing, so browsers ignore this header.");
    else if (age < 15_552_000) warnings.push("max-age is under six months.");
    if (/preload/i.test(value) && (!(age >= 31_536_000) || !/includeSubDomains/i.test(value)))
      warnings.push("The preload list needs a max-age of a year or more and includeSubDomains.");
    return [`Browsers use only HTTPS for this site${Number.isNaN(age) ? "" : ` for ${Math.round(age / 86_400)} days`}.`, warnings];
  },
  "x-content-type-options": (value) => [
    "Stops browsers from guessing a file’s type.",
    value.trim().toLowerCase() === "nosniff" ? [] : ["The only valid value is nosniff."],
  ],
  "x-frame-options": (value) => [
    "The older way to stop framing. frame-ancestors replaces it.",
    /^(deny|sameorigin)$/i.test(value.trim()) ? [] : ["Use DENY or SAMEORIGIN. Browsers ignore other values."],
  ],
  "referrer-policy": (value) => [
    "Controls how much of your address other sites are told.",
    /unsafe-url|no-referrer-when-downgrade/i.test(value) ? ["This can send full addresses to other sites."] : [],
  ],
  "permissions-policy": () => ["Turns browser features such as the camera on or off. () means off for everyone.", []],
  "cross-origin-opener-policy": () => ["Separates this window from windows of other sites.", []],
  "cross-origin-embedder-policy": () => ["Only loads other sites’ files that agree to be loaded.", []],
  "cross-origin-resource-policy": () => ["Says which sites may load this file.", []],
  "access-control-allow-origin": (value) => [
    "Says which sites may read the response from scripts.",
    value.trim() === "*" ? ["Any site may read it. Right for public files only."] : value.trim() === "null" ? ["Never allow “null”."] : [],
  ],
  "access-control-allow-credentials": () => ["Lets cross-site requests carry cookies.", []],
  "x-xss-protection": (value) => ["An old filter that browsers have removed.", value.trim() === "0" ? [] : ["Set it to 0 or leave it out."]],
  "cache-control": () => ["Says how long the response may be stored.", []],
  "set-cookie": (value) => [
    "Saves a cookie.",
    ["Secure", "HttpOnly", "SameSite"].filter((flag) => !new RegExp(`;\\s*${flag}`, "i").test(value)).map((flag) => `The cookie has no ${flag}.`),
  ],
  server: (value) => ["Names the server software.", /\d/.test(value) ? ["A version number helps attackers. Hide it."] : []],
  "x-powered-by": () => ["Names the software behind the site.", ["It only helps attackers. Remove it."]],
};

export function explain(text: string): Finding[] {
  return text.split(/\r?\n/).flatMap((line) => {
    // Server settings need no colon, and quotes only around a value with spaces.
    const setting = /^\s*(?:add_header|Header\s+(?:always\s+)?set)\s+([A-Za-z][\w-]*):?\s+(.*?)(?:\s+always)?\s*;?\s*$/i.exec(line);
    const found = setting ?? /^\s*([A-Za-z][\w-]*)\s*(?::|\s(?="))\s*(.*?)\s*$/.exec(line);
    if (!found) return [];
    const [, name, raw] = found;
    const value = raw.replace(/^(["'])(.*)\1;?$/, "$2");
    const known = HEADERS[name.toLowerCase()];
    const [about, warnings] = known ? known(value) : ["Not a security header this tool knows.", []];
    return [{ name, value, about, warnings }];
  });
}
