/** A page number as digits, roman numerals or letters (a … z, aa, bb …). */
export function formatNumber(n: number, style: string): string {
  if (style === "letters" && n > 0) return String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));
  if ((style === "roman" || style === "ROMAN") && n > 0 && n < 4000) {
    const values: [number, string][] = [
      [1000, "m"],
      [900, "cm"],
      [500, "d"],
      [400, "cd"],
      [100, "c"],
      [90, "xc"],
      [50, "l"],
      [40, "xl"],
      [10, "x"],
      [9, "ix"],
      [5, "v"],
      [4, "iv"],
      [1, "i"],
    ];
    let [rest, out] = [n, ""];
    for (const [value, letters] of values)
      while (rest >= value) {
        out += letters;
        rest -= value;
      }
    return style === "ROMAN" ? out.toUpperCase() : out;
  }
  return String(n);
}
