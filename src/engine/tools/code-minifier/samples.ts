import type { OptionValues, Sample } from "../../core/contract";

const gives = (language: string, code: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${language} ${code.slice(0, 30)} ${JSON.stringify(options)}`,
  inputs: { code },
  options: { language, ...options },
  expect,
});

const samples: Sample[] = [
  gives("javascript", "function add(first, second) {\n  // sum\n  return first + second;\n}", "function add(n,d){return n+d}"),
  gives("javascript", "export const x = 1 + 2;", "export const x=3;"),
  gives("css", "a {\n  color: #ff0000;\n  margin: 0px;\n}\n/* gone */", "a{color:red;margin:0}"),
  gives("html", "<div>\n  <p>Hello   <b>big</b> <i>world</i></p>\n  <!-- note -->\n</div>", "<div><p>Hello <b>big</b> <i>world</i></p></div>"),
  gives("html", '<pre>  a\n  b </pre> <span title="a  >  b"   hidden >x</span>', '<pre>  a\n  b </pre> <span title="a  >  b" hidden>x</span>'),
  gives("html", "<style> p { color : red } </style><script>\n  var a = 1 ;\n</script>", "<style>p{color:red}</style><script>var a=1;</script>"),
  gives("html", "<textarea>  keep  </textarea><a href=/x/ >y</a>", "<textarea>  keep  </textarea><a href=/x/>y</a>"),
  gives("html", '<a title = "x   y"\n  data-n=1 >z</a><br />', '<a title="x   y" data-n=1>z</a><br />'),
  { name: "broken js", inputs: { code: "function (" }, error: "invalid_input" },
  { name: "open tag", inputs: { code: '<a title="x>' }, options: { language: "html" }, error: "invalid_input" },
  { name: "empty", inputs: { code: "" }, error: "invalid_input" },
  gives("css", "@media (width >= 600px) {\n  a { color : red ; }\n}", "@media (width >= 600px){a{color :red}}"),
  gives("css", "a { b: c; & :hover { d: e } } /* x */", "a{b:c;& :hover{d:e}}"),
];
export default samples;
