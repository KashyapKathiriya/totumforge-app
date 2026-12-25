import type { OptionValues, Output, Sample } from "../../core/contract";

const password = "correct horse battery staple";

const record = (output: Output) => {
  if (output.kind !== "record") throw new Error("Not a record");
  return output.rows;
};

const makes = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  inputs: { password },
  options,
  expect: async (output: Output) => {
    const hash = record(output)[0].value;
    if (!pattern.test(hash)) throw new Error(hash);
    // What is made must verify, and another password must not.
    const { run } = await import("./run");
    const context = { signal: new AbortController().signal, progress: () => {} };
    for (const [typed, wanted] of [
      [password, "Matches"],
      ["something else", "Does not match"],
    ]) {
      const checked = await run({ password: typed, hash }, { ...options, mode: "verify" }, context);
      if (checked.facts[0] !== wanted) throw new Error(`${typed}: ${checked.facts[0]}`);
    }
  },
});

const checks = (name: string, hash: string, typed = password, wanted = "Matches"): Sample => ({
  name,
  inputs: { password: typed, hash },
  options: { mode: "verify" },
  expect: (output: Output) => {
    if (output.facts[0] !== wanted) throw new Error(output.facts[0]);
  },
});

const samples: Sample[] = [
  makes("Argon2id", {}, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/),
  makes("bcrypt", { algorithm: "bcrypt", cost: 5 }, /^\$2[ab]\$05\$[./A-Za-z\d]{53}$/),
  makes("scrypt", { algorithm: "scrypt", ln: 12 }, /^\$scrypt\$ln=12,r=8,p=1\$[^$]{22}\$[^$]{43}$/),
  checks("bcrypt from elsewhere", "$2a$10$bE7ybUzkZ1HlXQzxWUvyGOLseuW3mr/5pj9kLNBBq1lH/sJxe6grC"),
  // Made with Node's own scrypt.
  checks("scrypt from Node", "$scrypt$ln=14,r=8,p=1$dG90dW1mb3JnZS1zYWx0IQ$oqeCpMBQ35+QG+L0iltakSdqDCcfU0QnRi8SgspLdzg"),
  checks("wrong password", "$2a$10$bE7ybUzkZ1HlXQzxWUvyGOLseuW3mr/5pj9kLNBBq1lH/sJxe6grC", "wrong", "Does not match"),
  { name: "not a hash", inputs: { password, hash: "abc123" }, options: { mode: "verify" }, error: "invalid_input" },
  { name: "too costly", inputs: { password, hash: `$2b$31$${"a".repeat(53)}` }, options: { mode: "verify" }, error: "too_large" },
  { name: "long for bcrypt", inputs: { password: "a".repeat(73) }, options: { algorithm: "bcrypt" }, error: "too_large" },
  { name: "empty", inputs: { password: "" }, error: "invalid_input" },
];
export default samples;
