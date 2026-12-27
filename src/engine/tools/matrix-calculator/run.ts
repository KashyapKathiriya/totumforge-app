import { short } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { textOutput } from "../../core/text";
import { parseMatrix, reduce, type Matrix } from "./matrix";

const fail = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });
const shape = (m: Matrix) => `${m.length}×${m[0].length}`;
const transpose = (m: Matrix) => m[0].map((_, c) => m.map((row) => row[c]));

export const run: RunTool = (inputs, options) => {
  const operation = String(options.operation);
  const a = parseMatrix(String(inputs.a ?? ""), "A");
  const b = ["multiply", "add", "subtract", "solve"].includes(operation) ? parseMatrix(String(inputs.b ?? ""), "B") : [];
  const square = () => {
    if (a.length !== a[0].length) throw fail(`A is ${shape(a)}, not square.`, "Give A as many rows as columns.");
  };
  /** Rounds decimals away, but never the digits before the point. */
  const write = (v: number) => {
    const whole = Math.abs(v) >= 1 ? Math.floor(Math.log10(Math.abs(v))) + 1 : 0;
    return short(v, whole > 15 ? Number(options.digits) : Math.max(Number(options.digits), whole));
  };
  /** Adds up, and calls it zero when only rounding error is left. */
  const sum = (terms: number[]) => {
    const total = terms.reduce((a, b) => a + b, 0);
    return Math.abs(total) <= 1e-14 * Math.max(...terms.map(Math.abs)) ? 0 : total;
  };
  /** The same for results of elimination, next to the largest of them. */
  const clean = (m: Matrix) => {
    const tiny = 1e-13 * Math.max(...m.flat().map(Math.abs));
    return m.map((row) => row.map((v) => (Math.abs(v) <= tiny ? 0 : v)));
  };
  const written = (m: Matrix) => {
    const cells = m.map((row) => row.map(write));
    const widths = cells[0].map((_, c) => Math.max(...cells.map((row) => row[c].length)));
    return cells.map((row) => row.map((cell, c) => cell.padStart(widths[c])).join("  ")).join("\n");
  };
  const check = (m: Matrix) => {
    if (m.some((row) => row.some((v) => !Number.isFinite(v))))
      throw new ToolError("too_large", "The numbers grew too large.", { fix: "Use smaller values." });
  };
  const matrix = (m: Matrix, facts: string[] = []) => {
    check(m);
    return textOutput(written(m), [shape(m), ...facts]);
  };

  switch (operation) {
    case "multiply":
      if (a[0].length !== b.length) throw fail(`A is ${shape(a)} and B is ${shape(b)}.`, "The columns of A must equal the rows of B.");
      return matrix(a.map((row) => b[0].map((_, c) => sum(row.map((v, i) => v * b[i][c])))));
    case "add":
    case "subtract": {
      if (shape(a) !== shape(b)) throw fail(`A is ${shape(a)} and B is ${shape(b)}.`, "Give both the same size.");
      const sign = operation === "add" ? 1 : -1;
      return matrix(a.map((row, r) => row.map((v, c) => sum([v, sign * b[r][c]]))));
    }
    case "inverse": {
      square();
      const { m, rank } = reduce(
        a.map((row, r) => [...row, ...row.map((_, c) => Number(r === c))]),
        a.length,
      );
      if (rank < a.length) throw fail("This matrix has no inverse.", "Its determinant is zero, so change a row that repeats others.");
      return matrix(clean(m.map((row) => row.slice(a.length))));
    }
    case "solve": {
      if (b.length !== a.length && !(b.length === 1 && b[0].length === a.length))
        throw fail(`B needs ${a.length} values, one for each equation.`, "Write the right-hand sides, one on each line.");
      const right = b.length === a.length ? b : transpose(b);
      const width = a[0].length;
      const { m, rank } = reduce(
        a.map((row, r) => [...row, ...right[r]]),
        width,
      );
      const scale = Math.max(1, ...right.flat().map(Math.abs));
      if (m.slice(rank).some((row) => row.slice(width).some((v) => Math.abs(v) > 1e-9 * scale)))
        throw fail("These equations have no solution.", "Two of them contradict each other.");
      if (rank < width) throw fail("There are many solutions, not one.", "Add an independent equation, or read the reduced form.");
      return matrix(clean(m.slice(0, width).map((row) => row.slice(width))), ["x, one unknown on each line"]);
    }
    case "determinant": {
      square();
      const { determinant } = reduce(a);
      check([[determinant]]);
      return textOutput(write(determinant), [shape(a)]);
    }
    case "transpose":
      return matrix(transpose(a));
    case "rank":
      return textOutput(String(reduce(a).rank), [`rank of a ${shape(a)} matrix`]);
    default:
      return matrix(clean(reduce(a).m), [`rank ${reduce(a).rank}`]);
  }
};
