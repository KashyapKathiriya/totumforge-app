import { contrast, fromOklab, fromPolar, intoRange, toOklab, toPolar, type Three } from "../../core/color";
import { hexOf, requireColor } from "../../core/color-input";
import type { RecordRow, RunTool } from "../../core/contract";
import { fromHex } from "../../core/color";

/** APCA 0.0.98G-4g, the constants published for APCA-W3 0.1.9. */
function apca(text: Three, background: Three): number {
  const light = (rgb: Three) => {
    const y = 0.2126729 * rgb[0] ** 2.4 + 0.7151522 * rgb[1] ** 2.4 + 0.072175 * rgb[2] ** 2.4;
    // Very dark colors are lifted, as screens do not show them apart.
    return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
  };
  const [t, b] = [light(text), light(background)];
  if (Math.abs(b - t) < 0.0005) return 0;
  const raw = b > t ? (b ** 0.56 - t ** 0.57) * 1.14 : (b ** 0.65 - t ** 0.62) * 1.14;
  if (Math.abs(raw) < 0.1) return 0;
  return (raw - Math.sign(raw) * 0.027) * 100;
}

/** Red, green and blue as a screen stores them, from the HEX that will be copied. */
const stored = (rgb: Three) => fromHex(hexOf(rgb)).rgb;

/** The color of the same hue that reaches `wanted` with the smallest change in lightness. */
function nearest(color: Three, against: Three, wanted: number): string | null {
  const [l, c, h] = toPolar(toOklab(color), 0.0001);
  for (let step = 0; step <= 1000; step++) {
    const found: Three[] = [];
    for (const lightness of step ? [l - step / 1000, l + step / 1000] : [l]) {
      if (lightness < -0.001 || lightness > 1.001) continue;
      const bounded = Math.min(1, Math.max(0, lightness));
      const rgb = stored(bounded === 0 ? [0, 0, 0] : bounded === 1 ? [1, 1, 1] : intoRange(fromOklab(fromPolar([bounded, c, h]))));
      if (contrast(rgb, against) >= wanted) found.push(rgb);
    }
    if (found.length) return hexOf(found.sort((a, b) => contrast(a, against) - contrast(b, against))[0]);
  }
  return null;
}

const over = (top: Three, alpha: number, under: Three) => top.map((n, i) => n * alpha + under[i] * (1 - alpha)) as Three;

/** Cuts off rather than rounds, so that 4.499 never shows as a pass. */
const ratioText = (ratio: number) => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;

export const run: RunTool = (inputs, options) => {
  const front = requireColor(String(inputs.text ?? ""));
  const back = requireColor(String(inputs.background ?? ""));
  // A see-through background is shown on white.
  const background = stored(over(back.rgb, back.alpha, [1, 1, 1]));
  const text = stored(over(front.rgb, front.alpha, background));
  const ratio = contrast(text, background);
  const lc = apca(text, background);

  const check = (label: string, wanted: number): RecordRow => ({
    label,
    value: ratio >= wanted ? "Pass" : "Fail",
    note: `needs ${wanted}:1`,
    tone: ratio >= wanted ? "good" : "bad",
  });
  const rows: RecordRow[] = [
    { label: "Contrast (WCAG 2.2)", value: ratioText(ratio) },
    check("AA normal text", 4.5),
    check("AA large text", 3),
    check("AAA normal text", 7),
    check("AAA large text", 4.5),
    check("Icons and controls", 3),
    { label: "APCA", value: `Lc ${lc.toFixed(1)}`, note: lc < 0 ? "light on dark" : "dark on light" },
    {
      label: "APCA guide",
      value:
        Math.abs(lc) >= 90
          ? "Good for body text"
          : Math.abs(lc) >= 75
            ? "Enough for body text"
            : Math.abs(lc) >= 60
              ? "Large or bold text only"
              : Math.abs(lc) >= 45
                ? "Headlines only"
                : "Not for reading",
    },
  ];
  const wanted = Number(options.target);
  if (ratio < wanted) {
    const textFix = nearest(text, background, wanted);
    const backFix = nearest(background, text, wanted);
    for (const [label, hex, against] of [
      ["Nearest passing text", textFix, background],
      ["Nearest passing background", backFix, text],
    ] as const)
      rows.push({
        label,
        value: hex ?? "None with this hue",
        note: hex ? ratioText(contrast(fromHex(hex).rgb, against)) : undefined,
      });
  }
  return {
    kind: "record",
    rows,
    swatch: hexOf(text),
    facts: [`${ratioText(ratio)} for ${hexOf(text)} on ${hexOf(background)}`, ratio >= wanted ? "Passes the target" : "Below the target"],
  };
};
