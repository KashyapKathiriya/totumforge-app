import type { Output, Sample } from "../../core/contract";

const holds =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    for (const part of wanted) if (!output.value.includes(part) && !output.facts.includes(part)) throw new Error(output.value);
  };
const gives = (name: string, table: string, ...wanted: string[]): Sample => ({ name, inputs: { table }, expect: holds(...wanted) });

const samples: Sample[] = [
  gives("numbers and outliers", "n\n1\n2\n3\n4\n100", "Type: whole number", "Average: 22", "Median: 3", "Outliers: 1: 100"),
  gives("quartiles and spread", "n\n2\n4\n4\n4\n5\n5\n7\n9", "Average: 5", "Median: 4.5", "Standard deviation: 2.1380899353", "Outliers: 1: 9"),
  gives("strays", "n\n1\n2\n3\n4\n5\n6\n7\n8\n9\nn/a", "Do not fit the type: 1, such as n/a"),
  gives("dates and blanks", "d,e\n2026-03-01,\n2025-12-31,\n2025-12-31,", "Earliest: 2025-12-31", "Type: empty", "Blank: 3 (100%)", "1 repeated row"),
  gives("text", "w\nsaw\ndrill\nsaw", "Length: 3 to 5", "Most common: saw (2)"),
  gives("headings only", "a,b", "Different values: 0", "0 rows"),
  { name: "as CSV", inputs: { table: "a\n1\n2" }, options: { to: "csv" }, expect: holds("Column,Type,Blank", "a,whole number,0 (0%),2") },
  { name: "empty", inputs: { table: "  " }, error: "invalid_input" },
  gives("moments in different zones", "d\n2026-01-01T10:00+05:00\n2026-01-01T08:00Z", "Earliest: 2026-01-01T10:00+05:00", "Latest: 2026-01-01T08:00Z"),
];
export default samples;
