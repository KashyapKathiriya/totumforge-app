import type { Sample } from "../../core/contract";

const samples: Sample[] = [
  { name: "tidies spaces and blank lines", inputs: { text: "  a   b \n\n\n\n c\t\td \n" }, expect: "a b\n\nc d" },
  { name: "removes blank lines", inputs: { text: "a\n\n\nb\n" }, options: { blank: "none" }, expect: "a\nb" },
  {
    name: "keeps the text when everything is off",
    inputs: { text: "  a  \n\n\nb " },
    options: { trim: false, collapse: false, blank: "keep", hidden: false },
    expect: "  a  \n\n\nb ",
  },
  {
    name: "removes repeated lines but keeps spacing",
    inputs: { text: "ash\noak\n\nash\noak\nelm" },
    options: { unique: true },
    expect: "ash\noak\n\nelm",
  },
  { name: "straightens quotes", inputs: { text: "“it’s”" }, options: { quotes: true }, expect: '"it\'s"' },
  { name: "removes hidden characters", inputs: { text: "a\u200Bb\uFEFFc" }, expect: "abc" },
  { name: "keeps joined emoji", inputs: { text: "👩‍🔧 ok" }, expect: "👩‍🔧 ok" },
  { name: "reads Windows line ends", inputs: { text: "a \r\nb" }, expect: "a\nb" },
  { name: "handles empty text", inputs: { text: "" }, expect: "" },
];
export default samples;
