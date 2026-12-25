import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

/** Trial division stays quick up to here. */
const LIMIT = 1e13;
const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : a);
function factors(n: number) {
  const found: [number, number][] = [];
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
    let times = 0;
    for (; n % p === 0; n /= p) times++;
    if (times) found.push([p, times]);
  }
  if (n > 1) found.push([n, 1]);
  return found;
}
const power = (times: number) => (times > 1 ? [...String(times)].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("") : "");

export const run: RunTool = (inputs) => {
  const words = String(inputs.numbers ?? "")
    .split(/[\s,;]+/)
    .filter(Boolean);
  const numbers = words.map((word) => {
    const n = Number(word);
    if (!/^\d+$/.test(word) || n < 1 || n > LIMIT)
      throw new ToolError("invalid_input", `“${word.slice(0, 30)}” is not a whole number from 1 to 10 trillion.`, {
        fix: "Type whole numbers with spaces between them.",
      });
    return n;
  });
  if (!numbers.length || numbers.length > 20)
    throw new ToolError("invalid_input", "Type from 1 to 20 numbers.", { fix: "Such as 360, or 12 18 24." });
  const rows: [string, string][] = numbers.map((n) => {
    const found = factors(n);
    if (n === 1) return ["1", "Neither prime nor composite"];
    if (found.length === 1 && found[0][1] === 1) return [String(n), "Prime"];
    return [String(n), found.map(([p, times]) => `${p}${power(times)}`).join(" × ")];
  });
  if (numbers.length === 1) {
    const n = numbers[0];
    const divisors = factors(n).reduce((all, [p, times]) => all.flatMap((d) => Array.from({ length: times + 1 }, (_, i) => d * p ** i)), [1]);
    divisors.sort((a, b) => a - b);
    rows.push(["Divisors", divisors.length > 200 ? `${divisors.length} divisors` : divisors.join(", ")]);
  } else {
    const big = numbers.map(BigInt);
    rows.push(["Greatest common divisor", String(big.reduce(gcd))], ["Least common multiple", String(big.reduce((a, b) => (a / gcd(a, b)) * b))]);
  }
  return recordOutput(rows, []);
};
