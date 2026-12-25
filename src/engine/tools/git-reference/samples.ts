import type { Output, Sample } from "../../core/contract";

const finds = (task: string, first: string, destructive = false): Sample => ({
  name: task,
  inputs: { task },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    const row = output.rows[0];
    if (row.label !== first || (row.tone === "bad") !== destructive) throw new Error(`${row.label} ${row.tone}`);
  },
});

const samples: Sample[] = [
  finds("how do I undo the last commit but keep my changes", "Undo the last commit, keep the changes"),
  finds("delete untracked files", "Delete untracked files", true),
  finds("force push", "Force push safely", true),
  finds("switching branches", "Switch branch"),
  finds("who changed this line", "Find who changed a line"),
  finds("stash", "Bring stashed changes back"),
  finds("recover deleted branch", "Recover a lost commit or branch"),
  { name: "no match", inputs: { task: "bake a cake" }, error: "invalid_input" },
  { name: "empty", inputs: { task: "" }, error: "invalid_input" },
];
export default samples;
