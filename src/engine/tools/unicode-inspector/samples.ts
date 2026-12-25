import type { OptionValues, Sample } from "../../core/contract";

const gives = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${JSON.stringify(text)} ${JSON.stringify(options)}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  gives("a", "U+0061    a\tLatin letter"),
  gives("aа\u200b", "U+0430    а\tCyrillic letter\nU+200B     \tzero width space", { show: "odd" }),
  gives("e\u0301", "U+0065    e\tLatin letter\nU+0301    ◌\u0301\tcombining mark"),
  gives("e\u0301", "é", { show: "nfc" }),
  gives("ﬁ①", "fi1", { show: "nfkc" }),
  gives("", ""),
];
export default samples;
