import type { Output, Sample } from "../../core/contract";

const svg =
  (...parts: (string | RegExp)[]) =>
  async (output: Output) => {
    if (output.kind !== "file" || output.file.type !== "image/svg+xml") throw new Error("Expected an SVG");
    const text = await output.file.blob.text();
    for (const part of parts) if (!(typeof part === "string" ? text.includes(part) : part.test(text))) throw new Error(`Missing ${part} in ${text}`);
  };

const samples: Sample[] = [
  {
    name: "colors keywords and strings",
    inputs: { code: 'const a = "x"; // hi' },
    expect: svg('#c59bff">const<', "&quot;x&quot;<", '#8b93a7">// hi<'),
  },
  { name: "guesses Python", inputs: { code: "def f(a):\n    return a  # same" }, expect: svg('">def<', '">f<', '"># same<') },
  { name: "escapes markup", inputs: { code: "<a href='#'>&</a>" }, expect: svg("&lt;a<", "&amp;") },
  { name: "line numbers", inputs: { code: "a\nb" }, options: { numbers: true }, expect: svg(/text-anchor="end"[^>]*>2</) },
  { name: "no frame or background", inputs: { code: "x" }, options: { frame: false, background: "none" }, expect: svg('<rect x="32"') },
  { name: "unclosed string", inputs: { code: 'x = "open\ny = 2' }, expect: svg("&quot;open<", ">2<") },
  { name: "too many lines", inputs: { code: "a\n".repeat(600) }, error: "too_large" },
  { name: "PNG needs a canvas", inputs: { code: "a" }, options: { format: "png" }, error: "browser_unsupported" },
  { name: "empty", inputs: { code: "\n\n" }, error: "invalid_input" },
];
export default samples;
