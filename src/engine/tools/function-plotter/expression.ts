import { ToolError } from "../../core/contract";

export type Scope = Record<string, number>;
export type Expression = (scope: Scope) => number;

const FUNCTIONS: Record<string, (...values: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  min: Math.min,
  max: Math.max,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E, tau: 2 * Math.PI };
export const VARIABLES = ["x", "a", "b", "c"];

/** A small parser, so that nothing typed is ever run as code. */
export function compile(source: string): Expression {
  const bad = (why: string) =>
    new ToolError("invalid_input", `Cannot read “${source.slice(0, 40)}”: ${why}.`, { fix: "Write it like a*sin(x) + x^2/4." });
  const tokens: string[] = source.toLowerCase().match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|log2|[a-zπ]+|\*\*|\S/g) ?? [];
  if (tokens.length > 300) throw new ToolError("too_large", "This formula is too long.", { fix: "Split it into shorter functions." });
  let at = 0;
  const eat = (token: string) => tokens[at] === token && ++at > 0;

  function sum(): Expression {
    let left = product();
    while (tokens[at] === "+" || tokens[at] === "-") {
      const [minus, l, r] = [tokens[at++] === "-", left, product()];
      left = minus ? (s) => l(s) - r(s) : (s) => l(s) + r(s);
    }
    return left;
  }
  function product(): Expression {
    let left = signed();
    for (;;) {
      const l = left;
      if (eat("*")) {
        const r = signed();
        left = (s) => l(s) * r(s);
      } else if (eat("/")) {
        const r = signed();
        left = (s) => l(s) / r(s);
      } else if (tokens[at] !== undefined && /^[\d.a-zπ(]/.test(tokens[at])) {
        // 2x and 3(x+1) multiply.
        const r = power();
        left = (s) => l(s) * r(s);
      } else return left;
    }
  }
  function signed(): Expression {
    if (eat("-")) {
      const value = signed();
      return (s) => -value(s);
    }
    eat("+");
    return power();
  }
  function power(): Expression {
    const base = atom();
    if (!eat("^") && !eat("**")) return base;
    const exponent = signed();
    return (s) => base(s) ** exponent(s);
  }
  function atom(): Expression {
    const token = tokens[at++];
    if (token === undefined) throw bad("it ends too soon");
    if (token === "(") {
      const inside = sum();
      if (!eat(")")) throw bad("a bracket is not closed");
      return inside;
    }
    if (/^[\d.]/.test(token)) {
      const value = Number(token);
      return () => value;
    }
    if (Object.hasOwn(FUNCTIONS, token)) {
      const call = FUNCTIONS[token];
      if (!eat("(")) throw bad(`${token} needs brackets`);
      const args = [sum()];
      while (eat(",")) args.push(sum());
      if (!eat(")")) throw bad("a bracket is not closed");
      return (s) => call(...args.map((arg) => arg(s)));
    }
    if (Object.hasOwn(CONSTANTS, token)) {
      const value = CONSTANTS[token];
      return () => value;
    }
    if (VARIABLES.includes(token)) return (s) => s[token];
    throw bad(`“${token}” is not known`);
  }

  const result = sum();
  if (at < tokens.length) throw bad(`“${tokens[at]}” is out of place`);
  return result;
}
