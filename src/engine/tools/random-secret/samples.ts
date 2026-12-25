import type { OptionValues, Output, Sample } from "../../core/contract";

const looks = (name: string, options: OptionValues, pattern: RegExp): Sample => ({
  name,
  options,
  expect: (output: Output) => {
    if (output.kind !== "text" || !pattern.test(output.value)) throw new Error("Unexpected shape");
  },
});

const samples: Sample[] = [
  looks("hex", {}, /^[\da-f]{64}$/),
  looks("base64", { format: "base64", bytes: 16 }, /^[A-Za-z0-9+/]{22}==$/),
  looks("url safe", { format: "base64url", bytes: 32, count: 2 }, /^[\w-]{43}\n[\w-]{43}$/),
  looks("env", { format: "env", name: "api key", count: 2, bytes: 8 }, /^api_key_1=[\w-]{11}\napi_key_2=[\w-]{11}$/),
];
export default samples;
