import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** An exact fraction in lowest terms with a positive denominator, or an ordinary floating point number. */
type Rational = { n: bigint; d: bigint };
type Value = Rational | number;

const MAX_BITS = 40_000;
const MAX_TOTAL_BITS = 4_000_000;
const MAX_DEPTH = 100;

class Fail extends Error {
  constructor(
    message: string,
    readonly fix: string,
    readonly column: number,
    readonly code: "invalid_input" | "too_large" = "invalid_input",
  ) {
    super(message);
  }
}

const abs = (n: bigint) => (n < 0n ? -n : n);
const gcd = (a: bigint, b: bigint): bigint => {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
const bits = (n: bigint) => abs(n).toString(2).length;
const exact = (v: Value): v is Rational => typeof v === "object";

/** The top 17 digits decide the float, so huge numerators and denominators do not overflow. */
function toNumber(v: Value): number {
  if (!exact(v)) return v;
  if (!v.n) return 0;
  const shift = abs(v.n).toString().length - v.d.toString().length - 20;
  const scaled = shift > 0 ? v.n / (v.d * 10n ** BigInt(shift)) : (v.n * 10n ** BigInt(-shift)) / v.d;
  return Number(`${scaled}e${shift}`);
}

/** Moves the decimal point in the text, which may already have an exponent. */
function shifted(n: number, by: number): number {
  const [digits, power = "0"] = String(n).split("e");
  return Number(`${digits}e${Number(power) + by}`);
}

/** The whole root of a number that is not negative, or null when it is not a perfect power. */
function wholeRoot(x: bigint, k: bigint): bigint | null {
  if (x < 2n) return x;
  if (k > BigInt(bits(x))) return null;
  // Newton's method from above.
  let guess = 1n << BigInt(Math.ceil(bits(x) / Number(k)));
  for (;;) {
    const next = ((k - 1n) * guess + x / guess ** (k - 1n)) / k;
    if (next >= guess) break;
    guess = next;
  }
  return guess ** k === x ? guess : null;
}

interface Token {
  type: "number" | "name" | "symbol" | "end";
  text: string;
  column: number;
}

function tokens(line: string): Token[] {
  const found: Token[] = [];
  const pattern =
    /\s*(?:(0[xX][\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|(\*\*|[-+*/^%!(),=×÷−·]))/uy;
  let at = 0;
  const end = line.trimEnd().length;
  while (at < end) {
    pattern.lastIndex = at;
    const match = pattern.exec(line);
    if (!match) {
      const column = at + line.slice(at).search(/\S/) + 1;
      throw new Fail(`“${line.slice(column - 1, column)}” cannot be used here.`, "Use numbers, names, + - * / ^ % ! and brackets.", column);
    }
    at = pattern.lastIndex;
    const [, number, name, symbol] = match;
    const text = number ?? name ?? ({ "**": "^", "×": "*", "·": "*", "÷": "/", "−": "-" }[symbol] || symbol);
    found.push({ type: number ? "number" : name ? "name" : "symbol", text, column: at - (number ?? name ?? symbol).length + 1 });
  }
  found.push({ type: "end", text: "", column: end + 1 });
  return found;
}

const CONSTANTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };

class Calculator {
  private list: Token[] = [];
  private at = 0;
  private depth = 0;
  private spent = 0;
  readonly names = new Map<string, Value>();
  approximate = false;
  /** Set when a percentage was taken of the amount before it. */
  shared = false;

  constructor(
    private readonly precise: boolean,
    private readonly degrees: boolean,
  ) {}

  /* ---------- Numbers ---------- */

  private make(n: bigint, d: bigint, column: number): Rational {
    if (!d) throw new Fail("Cannot divide by zero.", "Change the divisor to a number other than 0.", column);
    if (d < 0n) [n, d] = [-n, -d];
    const size = bits(n) + bits(d);
    this.spent += size;
    if (size > MAX_BITS || this.spent > MAX_TOTAL_BITS)
      throw new Fail("The exact numbers grow too long.", "Use smaller numbers, or switch to the decimal mode.", column, "too_large");
    if (d !== 1n) {
      const by = gcd(n, d);
      n /= by;
      d /= by;
    }
    return { n, d };
  }

  /** A float result. In exact mode the whole answer is then only near. */
  private near(x: number, column: number): number {
    if (Number.isNaN(x)) throw new Fail("This has no real answer.", "Check the values given to the function or the power.", column);
    if (!Number.isFinite(x)) throw new Fail("The number is too large.", "Use smaller numbers.", column, "too_large");
    if (this.precise) this.approximate = true;
    return x;
  }

  private literal(text: string, column: number): Value {
    const clean = text.replace(/_/g, "");
    if (/^0[xbo]/i.test(clean)) return this.precise ? this.make(BigInt(clean), 1n, column) : this.near(Number(clean), column);
    if (!this.precise) return this.near(Number(clean), column);
    const [, whole, fraction = "", power = "0"] = /^(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(clean)!;
    const shift = Number(power) - fraction.length;
    if (Math.abs(shift) > 5000 || clean.length > 5000) throw new Fail("That number is too long.", "Use a shorter number.", column, "too_large");
    const digits = BigInt(`${whole}${fraction}` || "0");
    return shift >= 0 ? this.make(digits * 10n ** BigInt(shift), 1n, column) : this.make(digits, 10n ** BigInt(-shift), column);
  }

  private add(a: Value, b: Value, sign: 1 | -1, column: number): Value {
    if (exact(a) && exact(b)) return this.make(a.n * b.d + BigInt(sign) * b.n * a.d, a.d * b.d, column);
    return this.near(toNumber(a) + sign * toNumber(b), column);
  }
  private multiply(a: Value, b: Value, column: number): Value {
    if (exact(a) && exact(b)) return this.make(a.n * b.n, a.d * b.d, column);
    return this.near(toNumber(a) * toNumber(b), column);
  }
  private divide(a: Value, b: Value, column: number): Value {
    if (toNumber(b) === 0) throw new Fail("Cannot divide by zero.", "Change the divisor to a number other than 0.", column);
    if (exact(a) && exact(b)) return this.make(a.n * b.d, a.d * b.n, column);
    return this.near(toNumber(a) / toNumber(b), column);
  }
  /** The remainder has the sign of the divisor, so -1 mod 5 is 4. */
  private modulo(a: Value, b: Value, column: number): Value {
    if (toNumber(b) === 0) throw new Fail("Cannot take a remainder by zero.", "Use a number other than 0.", column);
    if (exact(a) && exact(b)) {
      const m = b.n * a.d;
      return this.make((((a.n * b.d) % m) + m) % m, a.d * b.d, column);
    }
    const [x, y] = [toNumber(a), toNumber(b)];
    const rest = x % y;
    return this.near(rest && (rest < 0) !== (y < 0) ? rest + y : rest, column);
  }

  private power(a: Value, b: Value, column: number): Value {
    if (toNumber(a) === 0 && toNumber(b) < 0) throw new Fail("Zero cannot have a negative power.", "Change the number or the power.", column);
    if (exact(a) && exact(b)) {
      let base: Rational | null = a;
      if (b.d !== 1n) {
        const odd = b.d % 2n === 1n;
        const top = a.n >= 0n || odd ? wholeRoot(abs(a.n), b.d) : null;
        const bottom = wholeRoot(a.d, b.d);
        base = top !== null && bottom !== null ? { n: a.n < 0n ? -top : top, d: bottom } : null;
        if (!base && a.n < 0n && odd) {
          const size = Math.pow(-toNumber(a), toNumber(b));
          return this.near(b.n % 2n === 0n ? size : -size, column);
        }
      }
      if (base) {
        const times = abs(b.n);
        const size = Math.max(bits(base.n), bits(base.d)) - 1;
        if (size > 0 && times * BigInt(size) > BigInt(MAX_BITS))
          throw new Fail("The power is too large to work out exactly.", "Use a smaller power, or switch to the decimal mode.", column, "too_large");
        // 1, 0 and -1 stay small whatever the power.
        const k = size > 0 ? times : times ? 2n - (times % 2n) : 0n;
        const [n, d] = [base.n ** k, base.d ** k];
        return b.n < 0n ? this.make(d, n, column) : this.make(n, d, column);
      }
    }
    return this.near(Math.pow(toNumber(a), toNumber(b)), column);
  }

  private whole(v: Value, column: number, most: number): number {
    const x = toNumber(v);
    if (!Number.isInteger(x) || x < 0 || (exact(v) && v.d !== 1n))
      throw new Fail("This needs a whole number that is not negative.", "Use a value such as 0, 1 or 12.", column);
    if (x > most) throw new Fail("That number is too large for this.", `Use at most ${most.toLocaleString("en")}.`, column, "too_large");
    return x;
  }

  /** The product of the whole numbers from `from` to `to`. */
  private product(from: number, to: number, column: number): Value {
    if (this.precise) {
      let result = 1n;
      for (let i = from; i <= to; i++) {
        result *= BigInt(i);
        if (!(i & 127) && bits(result) > MAX_BITS) break;
      }
      return this.make(result, 1n, column);
    }
    let result = 1;
    for (let i = from; i <= to && Number.isFinite(result); i++) result *= i;
    return this.near(result, column);
  }

  private factorial(v: Value, column: number) {
    return this.product(2, this.whole(v, column, 5000), column);
  }

  private floor(v: Value, column: number): Value {
    if (exact(v)) return this.make(v.n / v.d - (v.n < 0n && v.n % v.d !== 0n ? 1n : 0n), 1n, column);
    return this.near(Math.floor(v), column);
  }

  /* ---------- Functions ---------- */

  private call(name: string, args: Value[], column: number): Value {
    const need = (least: number, most = least) => {
      if (args.length >= least && args.length <= most) return;
      const wanted = least === most ? count(least, "value") : most === Infinity ? `at least ${count(least, "value")}` : `${least} or ${most} values`;
      throw new Fail(`${name}() takes ${wanted}.`, "Separate the values with commas, such as max(1, 2).", column);
    };
    const [a, b] = args;
    const x = () => toNumber(a);
    const negative = (v: Value) => toNumber(v) < 0;
    const negate = (v: Value) => this.multiply(v, this.precise ? { n: -1n, d: 1n } : -1, column);
    const half = () => (this.precise ? { n: 1n, d: 2n } : 0.5);
    const radians = (v: number) => (this.degrees ? (v * Math.PI) / 180 : v);
    const angle = (v: number) => this.near(this.degrees ? (v * 180) / Math.PI : v, column);
    // Rounding halves away from zero.
    const round = (v: Value): Value =>
      negative(v) ? negate(this.floor(this.add(negate(v), half(), 1, column), column)) : this.floor(this.add(v, half(), 1, column), column);
    const trig = (kind: "sin" | "cos" | "tan") => {
      need(1);
      // Quarter turns are exact.
      const turns = this.degrees ? x() / 90 : x() / (Math.PI / 2);
      const nearest = Math.round(turns);
      // A tiny angle is not zero: sin(1e-13) is 1e-13.
      if (Math.abs(turns - nearest) < 1e-12 && Math.abs(turns) < 1e6 && (nearest || !turns)) {
        const quarter = ((nearest % 4) + 4) % 4;
        if (kind === "tan" && quarter % 2)
          throw new Fail("tan() has no value at this angle.", "Use an angle that is not 90° plus a half turn.", column);
        const value = kind === "sin" ? [0, 1, 0, -1][quarter] : kind === "cos" ? [1, 0, -1, 0][quarter] : 0;
        return this.precise && (this.degrees || turns === 0) && exact(a) ? { n: BigInt(value), d: 1n } : this.near(value, column);
      }
      return this.near(Math[kind](radians(x())), column);
    };
    const integers = () => {
      need(2, Infinity);
      return args.map((v) => {
        if (!Number.isInteger(toNumber(v)) || (exact(v) ? v.d !== 1n : Math.abs(v) > Number.MAX_SAFE_INTEGER))
          throw new Fail(`${name}() needs whole numbers.`, "Use values without decimals.", column);
        return exact(v) ? v.n : BigInt(v);
      });
    };
    const whole = (n: bigint) => (this.precise ? this.make(n, 1n, column) : this.near(Number(n), column));
    const total = () => args.reduce((sum, v) => this.add(sum, v, 1, column));

    switch (name) {
      case "sqrt":
        need(1);
        return this.power(a, half(), column);
      case "cbrt":
        need(1);
        return exact(a) ? this.power(a, { n: 1n, d: 3n }, column) : this.near(Math.cbrt(a), column);
      case "root": {
        need(2);
        const k = toNumber(b);
        if (negative(a) && Math.abs(k % 2) === 1 && !exact(a)) return this.near(-Math.pow(-x(), 1 / k), column);
        return this.power(a, this.divide(this.precise ? { n: 1n, d: 1n } : 1, b, column), column);
      }
      case "abs":
        need(1);
        return negative(a) ? negate(a) : a;
      case "sign":
        need(1);
        return whole(BigInt(Math.sign(exact(a) ? Number(a.n > 0n ? 1 : a.n < 0n ? -1 : 0) : a)));
      case "floor":
        need(1);
        return this.floor(a, column);
      case "ceil":
        need(1);
        return negate(this.floor(negate(a), column));
      case "trunc":
        need(1);
        return negative(a) ? negate(this.floor(negate(a), column)) : this.floor(a, column);
      case "round": {
        need(1, 2);
        if (args.length === 1) return round(a);
        const places = this.whole(b, column, 100);
        if (!exact(a)) return this.near(Math.sign(a) * shifted(Math.round(shifted(Math.abs(a), places)), -places), column);
        const scale = { n: 10n ** BigInt(places), d: 1n };
        return this.divide(round(this.multiply(a, scale, column)), scale, column);
      }
      case "exp":
        need(1);
        return this.near(Math.exp(x()), column);
      case "ln":
        need(1);
        return this.logarithm(a, Math.log, column);
      case "log10":
        need(1);
        return this.logarithm(a, Math.log10, column);
      case "log2":
        need(1);
        return this.logarithm(a, Math.log2, column);
      case "log":
        need(1, 2);
        if (args.length === 1) return this.logarithm(a, Math.log10, column);
        return this.near(toNumber(this.logarithm(a, Math.log, column)) / toNumber(this.logarithm(b, Math.log, column)), column);
      case "sin":
      case "cos":
      case "tan":
        return trig(name);
      case "asin":
      case "acos":
      case "atan":
        need(1);
        return angle(Math[name](x()));
      case "atan2":
        need(2);
        return angle(Math.atan2(x(), toNumber(b)));
      case "sinh":
      case "cosh":
      case "tanh":
        need(1);
        return this.near(Math[name](x()), column);
      case "hypot":
        need(2, Infinity);
        return this.power(
          args.map((v) => this.multiply(v, v, column)).reduce((sum, v) => this.add(sum, v, 1, column)),
          half(),
          column,
        );
      case "min":
      case "max": {
        need(1, Infinity);
        const side = name === "min" ? -1 : 1;
        return args.reduce((best, v) => (Math.sign(toNumber(this.add(v, best, -1, column))) === side ? v : best));
      }
      case "sum":
        need(1, Infinity);
        return total();
      case "avg":
      case "mean":
        need(1, Infinity);
        return this.divide(total(), whole(BigInt(args.length)), column);
      case "gcd":
        return whole(integers().reduce(gcd));
      case "lcm":
        return whole(integers().reduce((m, n) => (m && n ? abs((m / gcd(m, n)) * n) : 0n)));
      case "fact":
        need(1);
        return this.factorial(a, column);
      case "ncr":
      case "npr": {
        need(2);
        const n = this.whole(a, column, 5000);
        const r = this.whole(b, column, 5000);
        if (r > n) return whole(0n);
        if (name === "ncr" && !this.precise) {
          // Dividing at every step keeps the number from growing past the answer.
          let result = 1;
          const least = Math.min(r, n - r);
          for (let i = 1; i <= least && Number.isFinite(result); i++) result = (result * (n - least + i)) / i;
          return this.near(result < Number.MAX_SAFE_INTEGER ? Math.round(result) : result, column);
        }
        const top = this.product(n - r + 1, n, column);
        return name === "npr" ? top : this.divide(top, this.product(2, r, column), column);
      }
      default:
        throw new Fail(`There is no function called ${name}.`, "Use one such as sqrt, ln, log, sin, round, min, max, sum or ncr.", column);
    }
  }

  private logarithm(v: Value, of: (x: number) => number, column: number): Value {
    if (toNumber(v) <= 0) throw new Fail("A logarithm needs a number above 0.", "Use a positive number.", column);
    if (this.precise && exact(v) && v.n === v.d) return { n: 0n, d: 1n };
    return this.near(of(toNumber(v)), column);
  }

  /* ---------- Grammar: values are worked out while reading ---------- */

  private peek(ahead = 0) {
    return this.list[Math.min(this.at + ahead, this.list.length - 1)];
  }
  private take() {
    const token = this.peek();
    this.at++;
    return token;
  }
  private is(text: string) {
    return this.peek().type !== "number" && this.peek().text === text;
  }
  private close() {
    if (!this.is(")")) throw new Fail("A closing bracket is missing.", "Add ) to match every (.", this.peek().column);
    this.take();
  }

  /** As on an everyday calculator, 200 + 10% is 220: a lone percentage is a share of what is before it. */
  private expression(): Value {
    let from = this.at;
    let value = this.term();
    let percents = this.lonePercent(from);
    while (this.is("+") || this.is("-")) {
      const { text, column } = this.take();
      from = this.at;
      let next = this.term();
      // 50% + 50% stays a plain sum.
      if (!this.lonePercent(from)) percents = false;
      else if (!percents) {
        next = this.multiply(value, next, column);
        this.shared = true;
      }
      value = this.add(value, next, text === "+" ? 1 : -1, column);
    }
    return value;
  }

  /** Whether the term just read is one number, name or bracket followed by %. */
  private lonePercent(from: number): boolean {
    let at = this.at - 2;
    if (this.list[this.at - 1]?.text !== "%" || at < from) return false;
    if (this.list[at].text === ")") {
      for (let open = 0; at >= from; at--) {
        if (this.list[at].text === ")") open++;
        else if (this.list[at].text === "(" && !--open) break;
      }
      if (at === from + 1 && this.list[from].type === "name") at = from;
    }
    return at === from;
  }

  private term(): Value {
    let value = this.unary();
    for (;;) {
      const next = this.peek();
      if (this.is("*")) value = this.multiply(value, (this.take(), this.unary()), next.column);
      else if (this.is("/")) value = this.divide(value, (this.take(), this.unary()), next.column);
      else if (this.is("%") || this.is("mod")) value = this.modulo(value, (this.take(), this.unary()), next.column);
      // "2 pi" and "3(4 + 1)" are products.
      else if (next.type === "name" || next.text === "(") value = this.multiply(value, this.exponent(), next.column);
      else return value;
    }
  }

  private unary(): Value {
    if (++this.depth > MAX_DEPTH) throw new Fail("This is nested too deeply.", "Split it into several lines.", this.peek().column, "too_large");
    let value: Value;
    if (this.is("-")) {
      const { column } = this.take();
      value = this.multiply(this.unary(), this.precise ? { n: -1n, d: 1n } : -1, column);
    } else if (this.is("+")) {
      this.take();
      value = this.unary();
    } else value = this.exponent();
    this.depth--;
    return value;
  }

  /** Powers group from the right, and bind tighter than a leading minus. */
  private exponent(): Value {
    const base = this.postfix();
    if (!this.is("^")) return base;
    const { column } = this.take();
    return this.power(base, this.unary(), column);
  }

  private postfix(): Value {
    let value = this.primary();
    for (;;) {
      if (this.is("!")) value = this.factorial(value, this.take().column);
      else if (this.is("%")) {
        // A percent sign is a remainder when a value follows it.
        const after = this.peek(1);
        if (after.type === "number" || after.type === "name" || after.text === "(") return value;
        value = this.divide(value, this.precise ? { n: 100n, d: 1n } : 100, this.take().column);
      } else return value;
    }
  }

  private primary(): Value {
    const token = this.take();
    if (token.type === "number") return this.literal(token.text, token.column);
    if (token.text === "(") {
      const value = this.expression();
      this.close();
      return value;
    }
    if (token.type === "name" && token.text !== "mod") {
      const own = this.names.get(token.text);
      if (own !== undefined) {
        if (!exact(own) && this.precise) this.approximate = true;
        return own;
      }
      if (this.is("(")) {
        this.take();
        const args: Value[] = [];
        if (!this.is(")")) {
          args.push(this.expression());
          while (this.is(",")) {
            this.take();
            args.push(this.expression());
          }
        }
        this.close();
        return this.call(token.text.toLowerCase(), args, token.column);
      }
      if (Object.hasOwn(CONSTANTS, token.text)) return this.near(CONSTANTS[token.text], token.column);
      throw new Fail(
        `“${token.text.slice(0, 30)}” has no value yet.`,
        `Set it on an earlier line, such as ${token.text.slice(0, 30)} = 5.`,
        token.column,
      );
    }
    throw new Fail(
      token.type === "end" ? "The line stops too early." : `“${token.text}” is not expected here.`,
      "Put a number, a name or a bracket there.",
      token.column,
    );
  }

  /** One line, which may give a name to its result. */
  line(text: string): { name?: string; value: Value } {
    this.list = tokens(text);
    this.at = 0;
    this.depth = 0;
    this.approximate = false;
    let name: string | undefined;
    if (this.peek().type === "name" && this.peek(1).text === "=") {
      const token = this.take();
      this.take();
      name = token.text;
      if (Object.hasOwn(CONSTANTS, name) || name === "mod" || name === "ans")
        throw new Fail(`“${name}” is already taken.`, "Pick another name for the variable.", token.column);
    }
    const value = this.expression();
    if (this.peek().type !== "end")
      throw new Fail(
        `“${this.peek().text.slice(0, 20)}” is not expected here.`,
        "Check for a missing operator or an extra bracket.",
        this.peek().column,
      );
    if (name) this.names.set(name, value);
    this.names.set("ans", value);
    return { name, value };
  }
}

function showNumber(x: number, digits: number) {
  if (Object.is(x, -0)) return "0";
  // A whole number that is exact keeps all its digits, unless fewer were asked for.
  if (digits >= 12 && Number.isInteger(x) && Math.abs(x) <= 2 ** 53) return String(x);
  return String(Number(x.toPrecision(digits)));
}

/** Exact results in full. A fraction that does not end also gets its first decimals. */
function show(value: Value, digits: number, approximate: boolean): string {
  if (!exact(value)) return showNumber(value, digits);
  const { n, d } = value;
  if (d === 1n) return String(n);
  let rest = d;
  let twos = 0;
  let fives = 0;
  for (; rest % 2n === 0n; rest /= 2n) twos++;
  for (; rest % 5n === 0n; rest /= 5n) fives++;
  const places = Math.max(twos, fives);
  const decimals = (size: number) => {
    const scaled = (abs(n) * 10n ** BigInt(size)) / d;
    const text = String(scaled).padStart(size + 1, "0");
    return `${n < 0n ? "-" : ""}${text.slice(0, -size)}.${text.slice(-size)}`;
  };
  if (rest === 1n && places <= 1000) return decimals(places);
  // A value that came from an approximation is not worth writing as a fraction.
  return approximate ? showNumber(toNumber(value), digits) : `${n}/${d} (${decimals(digits)}…)`;
}

export const run: RunTool = (inputs, options) => {
  const source = String(inputs.expressions ?? "");
  if (source.length > 20_000) throw new ToolError("too_large", "That is too much to calculate at once.", { fix: "Use at most 20,000 characters." });
  const precise = options.mode === "exact";
  const digits = Number(options.digits);
  const calculator = new Calculator(precise, options.angle === "deg");
  const results: string[] = [];
  let done = 0;
  let near = false;
  let written = 0;
  source.split(/\r?\n/).forEach((raw, index) => {
    const text = raw.replace(/(#|\/\/).*$/, "").trim();
    if (!text) return void results.push(raw.trim());
    try {
      const { name, value } = calculator.line(text);
      const approximate = precise && (calculator.approximate || !exact(value));
      near ||= approximate;
      const result = show(value, digits, approximate);
      const sign = approximate ? "≈" : "=";
      const line = options.show === "results" ? result : name ? `${name} ${sign} ${result}` : `${text} ${sign} ${result}`;
      written += line.length;
      if (written > 500_000) throw new Fail("The results are too long to show.", "Calculate fewer long numbers at once.", 1, "too_large");
      results.push(line);
      done++;
    } catch (error) {
      if (!(error instanceof Fail)) throw error;
      const column = error.column + raw.length - raw.trimStart().length;
      throw new ToolError(error.code, `Line ${index + 1}: ${error.message}`, { fix: error.fix, at: { line: index + 1, column } });
    }
  });
  if (!done) return textOutput("", []);
  const facts = [count(done, "result"), precise ? (near ? "≈ marks values that are not exact" : "Exact") : `${digits} significant digits`];
  if (calculator.shared) facts.push("% after + or − is taken of the number before it");
  return textOutput(results.join("\n").trimEnd(), facts);
};
