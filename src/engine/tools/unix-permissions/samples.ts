import type { Output, Sample } from "../../core/contract";

const reads = (mode: string, octal: string, symbolic: string): Sample => ({
  name: mode,
  inputs: { mode },
  expect: (output: Output) => {
    const found = output.kind === "record" ? `${output.rows[0].value} ${output.rows[1].value}` : output.kind;
    if (found !== `${octal} ${symbolic}`) throw new Error(found);
  },
});

const samples: Sample[] = [
  reads("755", "755", "rwxr-xr-x"),
  reads("-rw-r--r--", "644", "rw-r--r--"),
  reads("4755", "4755", "rwsr-xr-x"),
  reads("1777", "1777", "rwxrwxrwt"),
  reads("rwSr--r-T", "5644", "rwSr--r-T"),
  reads("000", "000", "---------"),
  { name: "eight", inputs: { mode: "888" }, error: "invalid_input" },
  { name: "words", inputs: { mode: "rwx" }, error: "invalid_input" },
  reads("-rw-r--r--.", "644", "rw-r--r--"),
];
export default samples;
