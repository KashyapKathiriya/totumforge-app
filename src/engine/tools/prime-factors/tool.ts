import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "prime-factors",
  ref: "CAL-17",
  name: "Prime and factor tools",
  description: "Factors, primes, GCD and LCM",
  category: "calculate",
  aliases: ["prime factorization", "is prime", "gcd", "lcm", "divisors"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "numbers", kind: "text", label: "Numbers", placeholder: "360, or several such as 12 18", sample: "360 84", field: "text" }],
  options: [],
});
