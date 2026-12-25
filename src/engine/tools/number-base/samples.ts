import type { OptionValues, Output, Sample } from "../../core/contract";

const reads = (number: string, rows: Record<string, string>, options: OptionValues = {}): Sample => ({
  name: `${number} ${JSON.stringify(options)}`,
  inputs: { number },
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
  reads("255", { Hex: "FF", Binary: "1111 1111", Octal: "377", "Base 36": "73" }),
  reads("0xff", { Decimal: "255" }),
  reads("0b1010", { Decimal: "10" }),
  reads("ff", { Decimal: "255" }, { from: "16" }),
  reads("0b1", { Decimal: "177" }, { from: "16" }),
  reads("1_000,000", { Decimal: "1,000,000" }),
  reads("-42", { Decimal: "-42", "Two’s complement, 8 bit": "1101 0110" }),
  reads("18446744073709551616", { Hex: "10000000000000000" }),
  reads("-0", { Decimal: "0" }),
  { name: "wrong digit", inputs: { number: "12a" }, error: "invalid_input" },
  { name: "only a prefix", inputs: { number: "0x" }, error: "invalid_input" },
];
export default samples;
