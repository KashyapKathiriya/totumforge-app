import type { OptionValues, Sample } from "../../core/contract";

const gives = (name: string, text: string, expect: string, options: OptionValues = {}): Sample => ({ name, inputs: { text }, options, expect });
const md = (name: string, html: string, expect: string) => gives(name, html, expect, { to: "markdown" });
const plain = (name: string, text: string, expect: string, options: OptionValues = {}) => gives(name, text, expect, { to: "text", ...options });

const samples: Sample[] = [
  gives("to HTML", "# Hi\n\n**bold** [a](https://example.com)", '<h1>Hi</h1>\n<p><strong>bold</strong> <a href="https://example.com">a</a></p>'),
  md(
    "headings and marks",
    "<h2>A &amp; B</h2><p>Some <em>soft </em>and <b>firm</b> <code>x &lt; y</code>.</p>",
    "## A & B\n\nSome *soft* and **firm** `x < y`.",
  ),
  md("nested lists", "<ul>\n <li>one</li>\n <li>two<ol start=3><li>three</ol></li>\n</ul>", "- one\n- two\n  3. three"),
  md("code block", '<pre><code class="language-js">if (a) {\n  b();\n}\n</code></pre>', "```js\nif (a) {\n  b();\n}\n```"),
  md(
    "table and quote",
    "<table><tr><th>a<th>b</tr><tr><td>1<td>x|y</tr></table><blockquote><p>q<br>r</p></blockquote>",
    "| a | b |\n| --- | --- |\n| 1 | x\\|y |\n\n> q\\\n> r",
  ),
  md("escapes", "<p>1. not a list, *not* bold, snake_case</p><script>alert(1)</script>", "1\\. not a list, \\*not\\* bold, snake_case"),
  md(
    "link and image",
    '<a href="https://e.example/a b" title="T">go</a> <img src="x.png" alt="pic">',
    '[go](<https://e.example/a b> "T") ![pic](x.png)',
  ),
  plain(
    "from Markdown",
    "# Title\n\nA *word* and [a link](https://example.com).\n\n- x\n- y",
    "Title\n\nA word and a link (https://example.com).\n\n- x\n- y",
  ),
  plain("from HTML", "<div><p>One <a href='https://example.com'>two</a></p></div>", "One two", { links: false }),
  { name: "deeply nested", inputs: { text: "<div>".repeat(20_000) + "x" }, options: { to: "markdown" }, expect: "x" },
  md("awkward tags", '<p title="a>b">one</p><p>two <a href=x', "one\n\ntwo"),
  { name: "empty", inputs: { text: " \n " }, error: "invalid_input" },
  md("Windows codes", "<p>it&#146;s &#150; x</p>", "it\u2019s \u2013 x"),
];
export default samples;
