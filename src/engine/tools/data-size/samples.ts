import type { Output, Sample } from "../../core/contract";

const gives = (size: string, speed: string, label: string, value: string): Sample => ({
  name: `${size} ${speed}`,
  inputs: { size, speed },
  expect: (output: Output) => {
    const found = output.kind === "record" ? output.rows.find((row) => row.label === label)?.value : output.kind;
    if (found !== value) throw new Error(String(found));
  },
});

const samples: Sample[] = [
  gives("1 KiB", "", "Bytes", "1,024"),
  gives("1 kB", "", "Bits", "8,000"),
  gives("8 kbit", "", "Bytes", "1,000"),
  gives("1 MiB", "", "Decimal", "1,048.58 kB, 1.04858 MB, 0.00104858 GB"),
  gives("4.7 GB", "100 Mbps", "Time", "6 min 16 s"),
  gives("10 MB", "1 MB/s", "Time", "10 seconds"),
  gives("1,5 GB", "", "Bytes", "1,500,000,000"),
  gives("1 TiB", "", "Bytes", "1,099,511,627,776"),
  { name: "no unit", inputs: { size: "5" }, error: "invalid_input" },
  { name: "zero speed", inputs: { size: "5 MB", speed: "0 Mbps" }, error: "invalid_input" },
];
export default samples;
