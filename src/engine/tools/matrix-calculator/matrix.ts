import { ToolError } from "../../core/contract";

export type Matrix = number[][];
export const MOST = 100;

export function parseMatrix(text: string, name: string): Matrix {
  const rows = text
    .split(/[\n;]+/)
    .map((line) => line.replace(/[[\]()|]/g, " ").trim())
    .filter(Boolean)
    .map((line) => line.split(/[\s,]+/).filter(Boolean));
  if (!rows.length) throw new ToolError("invalid_input", `Matrix ${name} is empty.`, { fix: "Write one row on each line, such as 1 2 3." });
  if (rows.length > MOST || rows[0].length > MOST)
    throw new ToolError("too_large", `Matrix ${name} is too large.`, { fix: `Use at most ${MOST} rows and columns.` });
  return rows.map((row, i) => {
    if (row.length !== rows[0].length)
      throw new ToolError("invalid_input", `Row ${i + 1} of ${name} has ${row.length} numbers, not ${rows[0].length}.`, {
        fix: "Give every row the same count.",
      });
    return row.map((cell) => {
      const [top, bottom, more] = cell.split("/");
      const value = more === undefined ? Number(top) / (bottom === undefined ? 1 : Number(bottom)) : NaN;
      if (!Number.isFinite(value) || !top)
        throw new ToolError("invalid_input", `“${cell.slice(0, 20)}” in ${name} is not a number.`, { fix: "Use numbers or fractions such as 3/4." });
      return value;
    });
  });
}

/** Gauss-Jordan with partial pivoting. Returns the reduced form, the rank, and the determinant of a square matrix. */
export function reduce(matrix: Matrix, columns = matrix[0].length) {
  const m = matrix.map((row) => [...row]);
  // The largest value that went into each row. What is left far below it is rounding error, not a pivot.
  const sizes = m.map((row) => Math.max(1e-300, ...row.slice(0, columns).map(Math.abs)));
  const weight = (r: number, c: number) => Math.abs(m[r][c]) / sizes[r];
  let rank = 0;
  let determinant = 1;
  for (let c = 0; c < columns && rank < m.length; c++) {
    let best = rank;
    for (let r = rank + 1; r < m.length; r++) if (weight(r, c) > weight(best, c)) best = r;
    if (weight(best, c) <= 1e-11) continue;
    if (best !== rank) {
      [m[best], m[rank]] = [m[rank], m[best]];
      [sizes[best], sizes[rank]] = [sizes[rank], sizes[best]];
      determinant = -determinant;
    }
    const pivot = m[rank][c];
    determinant *= pivot;
    m[rank] = m[rank].map((v) => v / pivot);
    sizes[rank] /= Math.abs(pivot);
    for (let r = 0; r < m.length; r++) {
      const factor = m[r][c];
      if (r === rank || !factor) continue;
      m[r] = m[r].map((v, i) => v - factor * m[rank][i]);
      sizes[r] = Math.max(sizes[r], Math.abs(factor) * sizes[rank]);
    }
    rank++;
  }
  return { m, rank, determinant: rank === m.length && m.length === columns ? determinant : 0 };
}
