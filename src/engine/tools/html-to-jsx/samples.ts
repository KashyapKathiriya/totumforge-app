import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, html: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { html }, options, expect });

const samples: Sample[] = [
  gives(
    "names and style",
    '<label class="a" for="n" tabindex="2" style="color: red; -webkit-box-flex: 1; --gap: 4px; background: url(\'a;b.png\')">Name</label>',
    '<label\n  className="a"\n  htmlFor="n"\n  tabIndex={2}\n  style={{ color: "red", WebkitBoxFlex: "1", "--gap": "4px", background: "url(\'a;b.png\')" }}\n>\n  Name\n</label>',
  ),
  gives(
    "svg",
    '<svg viewbox="0 0 8 8" xmlns:xlink="x"><lineargradient id="g"/><path stroke-width="2" d="M0 0" /></svg>',
    '<svg viewBox="0 0 8 8" xmlnsXlink="x">\n  <linearGradient id="g" />\n  <path strokeWidth="2" d="M0 0" />\n</svg>',
  ),
  gives(
    "form defaults",
    '<input type=text value=hi disabled><input type="checkbox" checked="checked"><select><option value="a">A</option><option value="b" selected>B</option></select><textarea>\nx &amp; y</textarea>',
    '<>\n  <input type="text" defaultValue="hi" disabled />\n  <input type="checkbox" defaultChecked />\n  <select defaultValue={"b"}>\n    <option value="a">A</option>\n    <option value="b">B</option>\n  </select>\n  <textarea defaultValue={"x & y"} />\n</>',
  ),
  gives("spaces between inline parts", "<p>Hello <b>big</b> {world} &copy;</p>", '<p>Hello <b>big</b> {"{"}world{"}"} &copy;</p>'),
  gives(
    "comments, voids and unclosed items",
    "<!DOCTYPE html><ul><!-- list --><li>one<li>two<br></ul>",
    "<ul>\n  {/* list */}\n  <li>one</li>\n  <li>two<br /></li>\n</ul>",
  ),
  gives("handlers and odd names", '<button onclick="save()" @click="x">Go</button>', "<button onClick={() => { save() }}>Go</button>"),
  gives("pre and component", "<pre>a\n  b</pre>", 'export default function Component() {\n  return (\n    <pre>{"a\\n  b"}</pre>\n  );\n}', {
    component: true,
  }),
  { name: "no tags", inputs: { html: "hello" }, error: "invalid_input" },
  { name: "empty", inputs: { html: " " }, error: "invalid_input" },
  { name: "too deep", inputs: { html: "<div>".repeat(600) }, error: "too_large" },
  gives("references inside strings", "<pre>\na &rarr; b&#150;</pre>", '<pre>{"a \u2192 b\u2013"}</pre>'),
  gives("Windows codes", "<p title='it&#146;s'>it&#x92;s &#127;&euro;</p>", '<p title="it\u2019s">it\u2019s &#127;&euro;</p>'),
  gives("figure ends a paragraph", "<p>a<figure>b</figure>", "<>\n  <p>a</p>\n  <figure>b</figure>\n</>"),
];
export default samples;
