import type { Output, Sample } from "../../core/contract";
import type { HarEntry } from "./run";

const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
const har = JSON.stringify({
  log: {
    version: "1.2",
    entries: [
      {
        startedDateTime: "2026-01-01T10:00:00.200Z",
        time: 40,
        request: {
          method: "POST",
          url: "https://user:pw@api.example.com/login?access_token=abc123&page=2",
          headers: [
            { name: "Authorization", value: "Basic c2VjcmV0" },
            { name: "Cookie", value: "sid=42" },
            { name: "Accept", value: "*/*" },
          ],
          cookies: [{ name: "sid", value: "42" }],
          queryString: [{ name: "access_token", value: "abc123" }],
          postData: { mimeType: "application/json", text: '{"password":"hunter2hunter2"}' },
        },
        response: {
          status: 200,
          headers: [{ name: "Set-Cookie", value: "sid=43" }],
          content: { mimeType: "application/json", size: 20, text: `{"id_token":"${jwt}"}` },
        },
        timings: { wait: 30, receive: 10 },
      },
      {
        startedDateTime: "2026-01-01T10:00:00.000Z",
        time: 5,
        request: { method: "GET", url: `https://example.com/#id_token=${jwt}`, headers: [] },
        response: { status: 304, content: { mimeType: "text/html" } },
      },
    ],
  },
});

const gone =
  (...secrets: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const secret of [jwt, "c2VjcmV0", "abc123", "sid=4", '"42"', "user:pw", ...secrets])
      if (output.value.includes(secret)) throw new Error(`${secret} is still there: ${output.value}`);
    for (const kept of ["page=2", "*/*"]) if (!output.value.includes(kept)) throw new Error(`${kept} was removed`);
  };

const samples: Sample[] = [
  {
    name: "lists requests in order",
    inputs: { har },
    expect: (output) => {
      const list = JSON.parse(output.kind === "text" ? output.value : "[]") as HarEntry[];
      if (list[0].status !== 304 || list[1].start !== 200 || list[1].type !== "data") throw new Error(JSON.stringify(list));
    },
  },
  { name: "removes credentials and bodies", inputs: { har, action: "clean" }, expect: gone("hunter2") },
  { name: "removes credentials from kept bodies", inputs: { har, action: "clean", bodies: "keep" }, expect: gone("hunter2") },
  { name: "not a HAR", inputs: { har: "{}" }, error: "invalid_input" },
  { name: "not JSON", inputs: { har: "{" }, error: "invalid_input" },
  { name: "empty", inputs: { har: "" }, error: "invalid_input" },
];
export default samples;
