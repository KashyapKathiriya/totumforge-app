import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (text: string, rows: Record<string, string | undefined>, options: OptionValues = {}): Sample => ({
  name: `${text} ${JSON.stringify(options)}`,
  inputs: { text },
  options,
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    for (const [label, value] of Object.entries(rows)) {
      const found = output.rows.find((row) => row.label === label)?.value;
      if (found !== value) throw new Error(`${label}: ${found}`);
    }
  },
});

const samples: Sample[] = [
  gives("The cat sat. The cat ran.", { cat: "2 × (33.3%)", the: undefined, "Words per sentence": "3.0", "Different words": "4 of 6" }),
  gives("The cat sat. The cat ran.", { "the cat": "2 × (66.7%)", "sat the": undefined }, { length: "2", common: false }),
  gives("The cat sat on the mat.", { "Reading ease": "116, very easy" }),
  gives("", { "Reading ease": undefined }),
  gives("हिन्दी हिन्दी Cafe\u0301", { "Different words": "2 of 3", हिन्दी: "2 × (66.7%)", "cafe\u0301": "1 × (33.3%)" }),
  gives("A title\r\n\r\nSome words here", { "Words per sentence": "2.5" }),
];
export default samples;
