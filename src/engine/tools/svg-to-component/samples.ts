import type { OptionValues, Output, Sample } from "../../core/contract";

const ICON = '<svg viewBox="0 0 24 24" fill="none"><path class="a" stroke-width="2" d="M4 12h16" style="stroke: red; stroke-linecap: round"/></svg>';
const has =
  (...parts: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    const missing = parts.filter((part) => !output.value.includes(part));
    if (missing.length) throw new Error(`Missing ${missing.join(" | ")} in ${output.value}`);
  };
const gives = (name: string, options: OptionValues, ...parts: string[]): Sample => ({
  name,
  inputs: { svg: ICON },
  options,
  expect: has(...parts),
});

const samples: Sample[] = [
  gives("React", {}, "SVGProps", 'className="a"', 'strokeWidth="2"', 'style={{ stroke: "red", strokeLinecap: "round" }}', "{...props}"),
  gives("plain React", { typescript: false, name: "menu-line" }, "function MenuLine(props)"),
  gives("Vue", { to: "vue" }, "<template>", 'stroke-width="2"', 'lang="ts"'),
  gives("data URL", { to: "url" }, "data:image/svg+xml,%3Csvg", "xmlns='http://www.w3.org/2000/svg'"),
  gives("CSS", { to: "css", encoding: "base64" }, ".icon {", "width: 24px", "base64,PHN2"),
  {
    name: "drops scripts and handlers",
    inputs: { svg: '<svg onload="x()"><script>bad()</script><text>a &amp; b {c}</text></svg>' },
    expect: (output) => {
      has('{"a & b {c}"}')(output);
      if (output.kind === "text" && /bad|onload/.test(output.value)) throw new Error("Script kept");
    },
  },
  { name: "empty", inputs: { svg: " " }, error: "invalid_input" },
  { name: "broken", inputs: { svg: "<svg><path></svg>" }, error: "invalid_input" },
  { name: "not SVG", inputs: { svg: "<html></html>" }, error: "invalid_input" },
  {
    name: "keeps numbers apart where a path breaks its line",
    inputs: { svg: '<svg viewBox="0 0 24 24">\n  <path d="M10 10L20\n 20 30\n40"/>\n  <text>Hello <tspan>big</tspan> wide\n world</text>\n</svg>' },
    options: { to: "url" },
    expect: has("d='M10 10L20 20 30 40'", "%3Ctext%3EHello %3Ctspan%3Ebig%3C/tspan%3E wide world%3C/text%3E"),
  },
  {
    name: "keeps the spaces between words",
    inputs: { svg: "<svg><text>\n Hello <tspan>big</tspan> world\n</text></svg>" },
    expect: has('{"Hello "}', '{" world"}'),
  },
  {
    name: "adds no spaces inside a word",
    inputs: { svg: "<svg><text>H<tspan>2</tspan>O</text></svg>" },
    options: { to: "vue" },
    expect: has("<text>H<tspan>2</tspan>O</text>"),
  },
];
export default samples;
