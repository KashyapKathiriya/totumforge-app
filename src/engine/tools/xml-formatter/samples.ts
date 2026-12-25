import type { OptionValues, Output, Sample } from "../../core/contract";

const xml = '<?xml version="1.0"?><lib><!-- c --><book id="1"><title>A &amp; B</title></book><book id="2" ><title>C</title><note/></book></lib>';
const gives = (name: string, expect: string, options: OptionValues = {}, path?: string, source = xml): Sample => ({
  name,
  inputs: path ? { xml: source, path } : { xml: source },
  options,
  expect,
});
const query = { action: "query" };

const samples: Sample[] = [
  gives(
    "formats",
    '<?xml version="1.0"?>\n<lib>\n  <!-- c -->\n  <book id="1">\n    <title>A &amp; B</title>\n  </book>\n  <book id="2">\n    <title>C</title>\n    <note/>\n  </book>\n</lib>',
  ),
  gives(
    "minifies",
    "<a><b> x </b><c>t <d/> u</c></a>",
    { action: "minify", comments: false },
    undefined,
    "<a>\n <!--x-->\n <b> x </b>\n <c>t <d /> u</c>\n</a>",
  ),
  gives(
    "keeps CDATA and doctype",
    '<!DOCTYPE a [<!ENTITY e "x">]>\n<a><![CDATA[ <b> ]]></a>',
    {},
    undefined,
    '<!DOCTYPE a [<!ENTITY e "x">]><a><![CDATA[ <b> ]]></a>',
  ),
  gives("query text", "A & B\nC", query, "//title/text()"),
  gives("query attribute", "2", query, "/lib/book[last()]/@id"),
  gives("query filter", "<title>C</title>", query, "//book[@id='2']/title"),
  gives("query by child", "1", query, '//book[title="A & B"]/@id'),
  {
    name: "validates",
    inputs: { xml },
    options: { action: "validate" },
    expect: (output: Output) => {
      if (output.kind !== "record" || output.rows[2].value !== "6") throw new Error(JSON.stringify(output));
    },
  },
  { name: "mismatch", inputs: { xml: "<a><b></a></b>" }, error: "invalid_input" },
  { name: "two roots", inputs: { xml: "<a/><b/>" }, error: "invalid_input" },
  { name: "bad path", inputs: { xml, path: "//[" }, options: query, error: "invalid_input" },
  { name: "empty", inputs: { xml: "" }, error: "invalid_input" },
];
export default samples;
