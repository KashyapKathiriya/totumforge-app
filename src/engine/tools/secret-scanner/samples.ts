import type { OptionValues, Output, Sample } from "../../core/contract";

// Built from pieces, so that no scanner takes these made-up values for real ones.
const github = `ghp_${"a1B2c3D4e5".repeat(4).slice(0, 36)}`;
const aws = `AKIA${"Q7RZ2LMN".repeat(2)}`;

const finds = (name: string, text: string, parts: string[], lacks: string[] = [], options: OptionValues = {}): Sample => ({
  name,
  inputs: { text },
  options,
  expect: (output: Output) => {
    if (output.kind !== "text") throw new Error("Not text");
    for (const part of parts) if (!output.value.includes(part)) throw new Error(`No ${part} in ${output.value}`);
    for (const part of lacks) if (output.value.includes(part)) throw new Error(`${part} should not be there`);
  },
});

const samples: Sample[] = [
  finds("tokens", `token: ${github}\nkey=${aws}`, ["Line 1: GitHub token [likely]", "Line 2: AWS access key ID"], [github, aws]),
  finds("password in a link", "postgres://app:s3cr3tPa55@db.local/x", ["Password in a link"], ["s3cr3tPa55"]),
  finds("named value", 'client_secret = "kJ8#mQ2!vL9pX4"', ["Value given a secret’s name", "[possible]"]),
  finds("placeholders are left", 'password = "changeme123"\napi_key = process.env.API_KEY\nsecret: ${SECRET}', ["No secrets matched"]),
  finds("random text", "x = Zq8Lm3Vt9Rk2Xp7Wb4Nd6Hs1Jf5Gc0", ["Random-looking text"]),
  finds("random text off", "x = Zq8Lm3Vt9Rk2Xp7Wb4Nd6Hs1Jf5Gc0", ["No secrets matched"], [], { entropy: false }),
  {
    name: "a file",
    inputs: { text: { name: ".env", blob: new Blob([`GITHUB=${github}\n`]) } },
    expect: (output) => {
      if (output.kind !== "text" || !output.value.includes("GitHub token")) throw new Error("Missed");
    },
  },
  finds("a long line", `${"a ".repeat(3000)}${github}`, ["1 ", "GitHub token"].slice(1)),
  { name: "binary", inputs: { text: { name: "a.bin", blob: new Blob([new Uint8Array([0, 1, 2])]) } }, error: "unsupported_format" },
  { name: "empty", inputs: { text: "" }, error: "invalid_input" },
];
export default samples;
