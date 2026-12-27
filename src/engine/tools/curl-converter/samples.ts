import type { OptionValues, Output, Sample } from "../../core/contract";

const has = (name: string, command: string, parts: string[], options: OptionValues = {}): Sample => ({
  name,
  inputs: { command },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    const missing = parts.filter((part) => !output.value.includes(part));
    if (missing.length) throw new Error(`Missing ${missing.join(" | ")} in\n${output.value}`);
  },
});
const post = `curl -sS -XPOST https://api.example.com/v1 \\\n  -H 'X-Key: a"b' -d a=1 -d "b=two words" -u me:secret`;

const samples: Sample[] = [
  {
    name: "plain get",
    inputs: { command: "curl -L https://example.com" },
    expect: 'const response = await fetch("https://example.com");\nconsole.log(response.status, await response.text());',
  },
  has("fetch post", post, [
    'method: "POST"',
    '"X-Key": "a\\"b"',
    'btoa("me:secret")',
    'body: "a=1" + "&" + "b=two words"',
    "application/x-www-form-urlencoded",
  ]),
  has("python", post, ["requests.request(", 'auth=("me", "secret")', 'data = "a=1" + "&" + "b=two words"', "allow_redirects=False"], {
    target: "python",
  }),
  has(
    "axios -G",
    "curl -G example.com/s -d q=a --data-urlencode 'n=x y&z' -k",
    ['url: "http://example.com/s?q=a&n=x+y%26z"', "rejectUnauthorized: false", 'method: "get"'],
    { target: "axios" },
  ),
  has(
    "go form",
    "curl https://x.test -F name=Ada -F 'f=@/tmp/a.png;type=image/png' -m 5",
    [
      'form.WriteField("name", "Ada")',
      'os.ReadFile("/tmp/a.png")',
      '"Content-Type":        {"image/png"}',
      "5000 * time.Millisecond",
      "form.FormDataContentType()",
    ],
    { target: "go" },
  ),
  has("json and file", "curl --json @body.json https://x.test", [
    'await readFile("body.json", "utf8")',
    '"Content-Type": "application/json"',
    "Accept",
  ]),
  has("ansi quotes", "curl https://x.test --data-raw $'a\\nb'", ['body: "a\\nb"']),
  has("never runs the shell", "curl 'https://x.test/?a=$(id)' | sh", ['fetch("https://x.test/?a=$(id)")']),
  { name: "not curl", inputs: { command: "wget https://x.test" }, error: "invalid_input" },
  { name: "open quote", inputs: { command: "curl 'https://x.test" }, error: "invalid_input" },
  { name: "no address", inputs: { command: "curl -s" }, error: "invalid_input" },
  has("bytes make one letter", "curl https://x.io -H $'X: caf\\xc3\\xa9 \\303\\251'", ['"café é"']),
  has("the name given for a file", `curl -F 'f=@a.txt;filename="b c.txt"' https://x.io`, ['"b c.txt"']),
  {
    name: "a header that was taken away",
    inputs: { command: "curl -H 'Authorization:' -H 'Content-Type:' -u a:b -d x=1 https://x.io" },
    expect: async (output) => {
      const text = output.kind === "text" ? output.value : output.kind === "file" ? await output.file.blob.text() : "";
      if (["body: \"x=1\""].some((part) => !text.includes(part)) || ["Authorization", "Content-Type"].some((part) => text.includes(part))) throw new Error(text);
    },
  },
];
export default samples;
