import type { Output, Sample } from "../../core/contract";
import { levelOf, timeOf } from "./logs";
import type { LogPage } from "./run";
import { sampleFiles } from "./sample-files";

const page = (check: (page: LogPage) => boolean) => (output: Output) => {
  if (output.kind !== "text" || !check(JSON.parse(output.value) as LogPage))
    throw new Error(output.kind === "text" ? output.value.slice(0, 600) : "");
};

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  return [
    {
      name: "reads levels and times",
      inputs: files,
      expect: page((p) => p.total === 68 && p.counts.error === 12 && p.first === Date.UTC(2026, 2, 14, 9, 0, 12)),
    },
    {
      name: "keeps stack traces with their error",
      inputs: files,
      options: { levels: "error" },
      expect: page((p) => p.matched === 12 && p.rows[1].text.includes("at charge")),
    },
    {
      name: "filters by text and time",
      inputs: files,
      options: { search: "ACCEPTED", from: "2026-03-14 09:10", to: "2026-03-14 09:20" },
      expect: page((p) => p.matched > 3 && p.rows.every((r) => r.text.includes("accepted"))),
    },
    { name: "filters by expression", inputs: files, options: { search: "order 10[0-2]\\d ", regex: true }, expect: page((p) => p.matched > 0) },
    { name: "rejects a broken expression", inputs: files, options: { search: "(", regex: true }, error: "invalid_input" },
    { name: "rejects a time it cannot read", inputs: files, options: { from: "yesterday" }, error: "invalid_input" },
    {
      name: "rejects binary files",
      inputs: { files: [{ name: "a.bin", blob: new Blob([new Uint8Array([1, 0, 2])]) }] },
      error: "unsupported_format",
    },
    {
      name: "understands common formats",
      inputs: files,
      expect: () => {
        const got = [
          timeOf('1.2.3.4 - - [10/Oct/2026:13:55:36 +0200] "GET /"'),
          timeOf("Oct  3 13:55:36 host sshd: x", Date.UTC(2026, 11, 1)),
          timeOf("Dec 31 23:00:00 host sshd: x", Date.UTC(2026, 0, 2)),
          timeOf('{"ts":1760000000}'),
          timeOf("2026-01-01 10:00:00,250+01:00"),
        ];
        const want = [
          Date.UTC(2026, 9, 10, 11, 55, 36),
          Date.UTC(2026, 9, 3, 13, 55, 36),
          Date.UTC(2025, 11, 31, 23),
          1760000000000,
          Date.UTC(2026, 0, 1, 9, 0, 0, 250),
        ];
        if (got.join() !== want.join()) throw new Error(got.join());
        const levels = [levelOf("[warning] x"), levelOf('{"level":"error"}'), levelOf("no error here"), levelOf("x FATAL y")];
        if (levels.join() !== "warn,error,,error") throw new Error(levels.join());
      },
    },
  ];
};
export default samples;
