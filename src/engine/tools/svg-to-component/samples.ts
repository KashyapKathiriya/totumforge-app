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
];
export default samples;
