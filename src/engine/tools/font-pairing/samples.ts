import type { OptionValues, Output, Sample } from "../../core/contract";

const matches = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: async (output: Output) => {
    const text = output.kind === "text" ? output.value : output.kind === "file" ? await output.file.blob.text() : "";
    if (!pattern.test(text)) throw new Error(text);
  },
});

const samples: Sample[] = [
  matches("editorial", {}, /--font-heading: Didot.+\n {2}--font-body: Charter/),
  matches("own choice", { pair: "custom", heading: "geist", body: "mono" }, /--font-heading: Geist,.+\n {2}--font-body: ui-monospace/),
  matches("typed name", { headingName: "Fraunces" }, /--font-heading: "Fraunces", Didot/),
  matches("strips unsafe characters", { bodyName: 'a";}<b' }, /--font-body: "ab", Charter/),
  matches("preview", { output: "svg", title: "<Hi>" }, /&lt;Hi&gt;/),
  matches("friendly", { pair: "friendly" }, /ui-rounded/),
];
export default samples;
