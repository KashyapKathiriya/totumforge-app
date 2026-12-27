import type { Output, Sample } from "../../core/contract";

const key = "sample-secret-at-least-32-bytes-long";
const samples: Sample[] = [
  {
    name: "HS256 verifies",
    inputs: { payload: '{"sub":"1"}', key },
    options: { issued: false },
    expect: async (output: Output) => {
      if (output.kind !== "text") throw new Error("Not text");
      const [head, body, signature] = output.value.split(".");
      if (head !== "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" || body !== "eyJzdWIiOiIxIn0") throw new Error(output.value);
      const imported = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
      const bytes = Uint8Array.from(atob(signature.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      if (!(await crypto.subtle.verify("HMAC", imported, bytes, new TextEncoder().encode(`${head}.${body}`)))) throw new Error("Bad signature");
    },
  },
  {
    name: "expiry and issue time",
    inputs: { payload: "{}", key },
    options: { expires: "900" },
    expect: (output: Output) => {
      const claims = JSON.parse(atob(output.kind === "text" ? output.value.split(".")[1] : "")) as { iat: number; exp: number };
      if (claims.exp - claims.iat !== 900) throw new Error("Wrong expiry");
    },
  },
  { name: "not an object", inputs: { payload: "[1]", key }, error: "invalid_input" },
  { name: "no private key", inputs: { payload: "{}", key }, options: { alg: "RS256" }, error: "invalid_input" },
  { name: "no secret", inputs: { payload: "{}", key: "" }, error: "invalid_input" },
  ...(
    [
      ["long id survives", '{"id":12345678901234567890}'],
      ["long payload", JSON.stringify({ a: "x".repeat(200_000) })],
    ] as const
  ).map(([name, payload]): Sample => ({
    name,
    inputs: { payload, key },
    options: { issued: false },
    expect: (output: Output) => {
      const body = output.kind === "text" ? atob(output.value.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")) : "";
      if (body !== payload) throw new Error(body.slice(0, 200));
    },
  })),
];
export default samples;
