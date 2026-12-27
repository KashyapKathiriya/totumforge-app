import type { OptionValues, Output, Sample } from "../../core/contract";

const has = (name: string, inputs: Record<string, string>, options: OptionValues, parts: string[], lacks: string[] = []): Sample => ({
  name,
  inputs,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    for (const part of parts) if (!output.value.includes(part)) throw new Error(`No ${part} in ${output.value}`);
    for (const part of lacks) if (output.value.includes(part)) throw new Error(`${part} should not be there`);
  },
});

const samples: Sample[] = [
  has(
    "builds",
    { sources: "https://cdn.example.com" },
    {},
    ["script-src 'self' https://cdn.example.com;", "max-age=31536000", "nosniff"],
    ["preload"],
  ),
  has("nginx, self only", { sources: "self" }, { format: "nginx", hsts: "0" }, ['add_header X-Frame-Options "DENY" always;'], ["Strict-Transport"]),
  has("preload", { sources: "self" }, { preload: true, subdomains: false }, ["includeSubDomains; preload"]),
  has(
    "explains",
    { headers: "content-security-policy: default-src *; script-src 'unsafe-inline' 'unsafe-eval'\nX-Powered-By: PHP/8" },
    { mode: "explain" },
    ["'unsafe-inline' lets", "'unsafe-eval' lets", "Remove it", "Not in what you pasted: Strict-Transport-Security"],
  ),
  has("explains nginx lines", { headers: 'add_header Strict-Transport-Security "max-age=60" always;' }, { mode: "explain" }, ["under six months"]),
  { name: "injection in a source", inputs: { sources: 'a.com";x' }, error: "invalid_input" },
  { name: "nothing to explain", inputs: { headers: "hello there" }, options: { mode: "explain" }, error: "invalid_input" },
  has(
    "explains server lines without quotes",
    { headers: "add_header X-Content-Type-Options nosniff;\nadd_header X-Frame-Options DENY always;\nHeader always set Referrer-Policy no-referrer" },
    { mode: "explain" },
    ["X-Content-Type-Options: nosniff\n", "X-Frame-Options: DENY\n", "Referrer-Policy: no-referrer\n"],
    ["! "],
  ),
];
export default samples;
