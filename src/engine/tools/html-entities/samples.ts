import type { OptionValues, Sample } from "../../core/contract";

const turns = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${text} → ${expect}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  turns(`<a href="x">'&'</a>`, "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;"),
  turns("é — π", "é — π"),
  turns("é — π 🌳", "&eacute; &mdash; &pi; &#127795;", { which: "symbols" }),
  turns("<é", "&#60;&#233;", { which: "symbols", form: "decimal" }),
  turns("<", "&#x3C;", { form: "hex" }),
  turns("&lt;b&gt; &amp;amp; &copy; &#8364; &#x1F333; &Omega;", "<b> &amp; © € 🌳 Ω", { mode: "decode" }),
  turns("&bogus; & &#150;", "&bogus; & –", { mode: "decode" }),
  turns("&#0; &#1114112;", "\uFFFD \uFFFD", { mode: "decode" }),
  turns("", ""),
];
export default samples;
