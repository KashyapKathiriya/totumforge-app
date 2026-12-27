import type { OptionValues, Output, Sample } from "../../core/contract";

const gives = (name: string, inputs: Record<string, string>, rows: Record<string, string>, options: OptionValues = {}): Sample => ({
  name,
  inputs,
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
  gives("plain", { summary: "Add dark theme." }, { Message: "feat: add dark theme", "Branch name": "feat/add-dark-theme" }),
  gives(
    "scope, breaking and issue",
    { summary: "drop the v1 API", body: "Nobody uses it.", breaking: "clients must call /v2" },
    {
      Message: "refactor(api)!: drop the v1 API\n\nNobody uses it.\n\nBREAKING CHANGE: clients must call /v2\nCloses: #42",
      "Branch name": "refactor/42-api-drop-the-v1-api",
    },
    { type: "refactor", scope: "api", issue: "#42" },
  ),
  gives(
    "keeps names and quotes safely",
    { summary: "fix: README isn't linked" },
    { "Commit command": "git commit -m 'fix: README isn'\\''t linked'" },
    { type: "fix" },
  ),
  gives(
    "wraps the body",
    { summary: "x", body: `${"word ".repeat(20)}end` },
    { Message: `feat: x\n\n${"word ".repeat(14).trim()}\n${"word ".repeat(6)}end` },
  ),
  gives("accents in the branch", { summary: "Résumé upload" }, { "Branch name": "feat/resume-upload" }),
  { name: "no summary", inputs: { summary: "  " }, error: "invalid_input" },
  { name: "two lines", inputs: { summary: "a\nb" }, error: "invalid_input" },
  gives("vowel signs stay in the branch", { summary: "हिन्दी जोड़ें" }, { "Branch name": "feat/हिन्दी-जोड़ें" }),
];
export default samples;
