/** Color spaces, with the numbers from the CSS Color 4 specification. */

export type Three = [number, number, number];
type Matrix = [Three, Three, Three];
/** Red, green and blue from 0 to 1. Values outside that range are colors a normal screen cannot show. */
export interface Color {
  rgb: Three;
  alpha: number;
}

const times = (m: Matrix, [x, y, z]: Three): Three => m.map((row) => row[0] * x + row[1] * y + row[2] * z) as Three;
const cube = (n: number) => n ** 3;
const map = (values: Three, change: (n: number) => number) => values.map(change) as Three;
function inverse([[a, b, c], [d, e, f], [g, h, i]]: Matrix): Matrix {
  const [A, B, C] = [e * i - f * h, f * g - d * i, d * h - e * g];
  const size = a * A + b * B + c * C;
  return [
    map([A, c * h - b * i, b * f - c * e], (n) => n / size),
    map([B, a * i - c * g, c * d - a * f], (n) => n / size),
    map([C, b * g - a * h, a * e - b * d], (n) => n / size),
  ];
}

const toLinear = (n: number) => Math.sign(n) * (Math.abs(n) <= 0.04045 ? Math.abs(n) / 12.92 : ((Math.abs(n) + 0.055) / 1.055) ** 2.4);
const fromLinear = (n: number) => Math.sign(n) * (Math.abs(n) <= 0.0031308 ? 12.92 * Math.abs(n) : 1.055 * Math.abs(n) ** (1 / 2.4) - 0.055);

// Linear sRGB to XYZ as seen in D50 light, which Lab uses.
const TO_XYZ: Matrix = [
  [0.43606574687426936, 0.3851515095901596, 0.14307841996513868],
  [0.22249317711056518, 0.7168870130944824, 0.06061980979495235],
  [0.013923922502240474, 0.09708132423141015, 0.7140993568158807],
];
const FROM_XYZ = inverse(TO_XYZ);
const WHITE: Three = [0.9642956764295677, 1, 0.8251046025104602];
const TO_LMS: Matrix = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const FROM_LMS = inverse(TO_LMS);
const LMS_TO_OKLAB: Matrix = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];
const OKLAB_TO_LMS = inverse(LMS_TO_OKLAB);

export function toLab(rgb: Three): Three {
  const f = (n: number) => (n > 216 / 24389 ? Math.cbrt(n) : ((24389 / 27) * n + 16) / 116);
  const xyz = times(TO_XYZ, map(rgb, toLinear));
  const [x, y, z] = xyz.map((n, i) => f(n / WHITE[i]));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function fromLab([l, a, b]: Three): Three {
  const y = (l + 16) / 116;
  const f = (n: number) => (cube(n) > 216 / 24389 ? cube(n) : (116 * n - 16) / (24389 / 27));
  const xyz: Three = [f(y + a / 500), f(y), f(y - b / 200)];
  return map(times(FROM_XYZ, xyz.map((n, i) => n * WHITE[i]) as Three), fromLinear);
}
export const toOklab = (rgb: Three): Three => times(LMS_TO_OKLAB, map(times(TO_LMS, map(rgb, toLinear)), Math.cbrt));
export const fromOklab = (lab: Three): Three => map(times(FROM_LMS, map(times(OKLAB_TO_LMS, lab), cube)), fromLinear);

const RADIAN = Math.PI / 180;
/** Lab to lightness, strength and hue. A gray has no hue, so it gets 0. */
export function toPolar([l, a, b]: Three, gray: number): Three {
  const chroma = Math.hypot(a, b);
  return chroma < gray ? [l, 0, 0] : [l, chroma, (Math.atan2(b, a) / RADIAN + 360) % 360];
}
export const fromPolar = ([l, c, h]: Three): Three => [l, c * Math.cos(h * RADIAN), c * Math.sin(h * RADIAN)];

/** Hue in degrees, with saturation and lightness from 0 to 1. */
export function toHsl([r, g, b]: Three): Three {
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [light, range] = [(high + low) / 2, high - low];
  if (range < 1e-9) return [0, 0, light];
  const hue = high === r ? ((g - b) / range + 6) % 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return [hue * 60, range / (1 - Math.abs(2 * light - 1)), light];
}
export function fromHsl([h, s, l]: Three): Three {
  const part = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [part(0), part(8), part(4)];
}

/** How different two colors look. Below 0.02 most people see no difference. */
export function distance(a: Three, b: Three): number {
  const other = toOklab(b);
  return Math.hypot(...toOklab(a).map((n, i) => n - other[i]));
}

/** Slightly outside is only a rounding error. */
export const isInRange = (rgb: Three) => rgb.every((n) => n > -0.0005 && n < 1.0005);
/** The nearest color a normal screen can show: the same lightness and hue, with less strength. */
export function intoRange(rgb: Three): Three {
  const clip = (color: Three) => map(color, (n) => Math.min(1, Math.max(0, n)));
  if (isInRange(rgb)) return clip(rgb);
  // Cutting off a little is not visible, and it keeps strong colors strong.
  const looksSame = (color: Three) => distance(color, clip(color)) < 0.02;
  if (looksSame(rgb)) return clip(rgb);
  const [l, c, h] = toPolar(toOklab(rgb), 0);
  if (l >= 1) return [1, 1, 1];
  if (l <= 0) return [0, 0, 0];
  let [low, high] = [0, c];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (looksSame(fromOklab(fromPolar([l, middle, h])))) low = middle;
    else high = middle;
  }
  return clip(fromOklab(fromPolar([l, low, h])));
}

export const toHex = ({ rgb, alpha }: Color) =>
  `#${[...rgb, ...(alpha < 1 ? [alpha] : [])]
    .map((n) =>
      Math.round(n * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
export const fromHex = (hex: string): Color => {
  const digits = hex.replace("#", "");
  const pairs = digits.length < 6 ? [...digits].map((digit) => digit + digit) : digits.match(/../g)!;
  const [r, g, b, alpha = 1] = pairs.map((pair) => parseInt(pair, 16) / 255);
  return { rgb: [r, g, b], alpha };
};

const luminance = (rgb: Three) => {
  const [r, g, b] = map(rgb, toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** From 1 for equal colors to 21 for black on white. */
export function contrast(a: Three, b: Three): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
