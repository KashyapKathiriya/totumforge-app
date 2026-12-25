import type { Output, Sample } from "../../core/contract";

const rates = (password: string, lowest: number, highest: number, reason?: RegExp): Sample => ({
  name: password.slice(0, 30),
  inputs: { password },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    const score = Number(/\((\d) of 4\)/.exec(output.rows[0].value)?.[1]);
    if (score < lowest || score > highest) throw new Error(`Score ${score}, ${output.rows[1].value}`);
    if (reason && !output.rows.some((row) => reason.test(row.value)))
      throw new Error(output.rows.map((row) => `${row.label} ${row.value}`).join(" | "));
  },
});

const samples: Sample[] = [
  rates("password", 0, 0, /most common/),
  rates("P@ssw0rd", 0, 1, /look-alike/),
  rates("qazxsw", 0, 1),
  rates("sdfghj", 0, 1, /keyboard/),
  rates("abcdefgh", 0, 1, /in order/),
  rates("14/07/1998", 0, 2, /date/),
  rates("zqzqzqzqzq", 0, 1, /repeated/),
  rates("Summer2024!", 1, 2),
  rates("gT7#qLm2!vXr9$Kp", 4, 4),
  rates("copper-walnut-orbit-lantern-fossil", 4, 4, /English word/),
  rates("a".repeat(5000), 0, 1, /repeated/),
  { name: "empty", inputs: { password: "" }, error: "invalid_input" },
];
export default samples;
