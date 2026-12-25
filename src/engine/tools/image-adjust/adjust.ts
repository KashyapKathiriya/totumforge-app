import { boxBlur } from "../../core/pixels";

export interface Settings {
  /** All from -100 to 100. */
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  highlights: number;
  shadows: number;
  /** From 0 to 100. */
  gray: number;
  sepia: number;
  vignette: number;
  sharpen: number;
  /** Pixels. */
  blur: number;
}

export const NONE: Settings = {
  exposure: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  gray: 0,
  sepia: 0,
  vignette: 0,
  sharpen: 0,
  blur: 0,
};

export const LOOKS: Record<string, Partial<Settings>> = {
  none: {},
  vivid: { contrast: 15, saturation: 30 },
  warm: { warmth: 30, saturation: 8 },
  cool: { warmth: -30, contrast: 5 },
  mono: { gray: 100, contrast: 10 },
  noir: { gray: 100, contrast: 45, exposure: -8, vignette: 40 },
  sepia: { sepia: 100, contrast: 5 },
  faded: { contrast: -25, shadows: 30, saturation: -20 },
  dramatic: { contrast: 35, highlights: -30, shadows: 20, saturation: 10, vignette: 25 },
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The look's values with the sliders added on top. */
export function withLook(look: string, sliders: Settings): Settings {
  const base = LOOKS[look] ?? {};
  return Object.fromEntries(
    (Object.keys(NONE) as (keyof Settings)[]).map((key) => {
      const least = ["gray", "sepia", "vignette", "sharpen", "blur"].includes(key) ? 0 : -100;
      return [key, clamp(sliders[key] + (base[key] ?? 0), least, 100)];
    }),
  ) as unknown as Settings;
}

/** Changes the pixels in place. Order: light, color, blur, sharpen, vignette. */
export function adjust(data: Uint8ClampedArray, width: number, height: number, s: Settings) {
  // ±100 exposure is two stops.
  const gain = 2 ** (s.exposure / 50);
  const contrast = 1 + s.contrast / 100;
  const saturation = (1 + s.saturation / 100) * (1 - s.gray / 100);
  const curve = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    let v = Math.min(1, (i / 255) * gain);
    // Highlights and shadows lift or lower one end without moving black or white.
    v += (s.highlights / 100) * v ** 3 * (1 - v) * 1.5 + (s.shadows / 100) * (1 - v) ** 3 * v * 1.5;
    curve[i] = ((v - 0.5) * contrast + 0.5) * 255;
  }
  const shift = [s.warmth * 0.4 + s.tint * 0.15, -s.tint * 0.3, -s.warmth * 0.4 + s.tint * 0.15];
  const color = saturation !== 1 || s.warmth || s.tint || s.sepia;
  for (let i = 0; i < data.length; i += 4) {
    let r = curve[data[i]];
    let g = curve[data[i + 1]];
    let b = curve[data[i + 2]];
    if (color) {
      r += shift[0];
      g += shift[1];
      b += shift[2];
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = gray + (r - gray) * saturation;
      g = gray + (g - gray) * saturation;
      b = gray + (b - gray) * saturation;
      if (s.sepia) {
        const t = s.sepia / 100;
        const toned = [0.393 * r + 0.769 * g + 0.189 * b, 0.349 * r + 0.686 * g + 0.168 * b, 0.272 * r + 0.534 * g + 0.131 * b];
        r += (toned[0] - r) * t;
        g += (toned[1] - g) * t;
        b += (toned[2] - b) * t;
      }
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  const whole = { x: 0, y: 0, width, height };
  if (s.blur) boxBlur(data, width, whole, Math.max(1, Math.round(s.blur / Math.sqrt(3))));
  if (s.sharpen) {
    // Unsharp mask: add back the difference from a slightly blurred copy.
    const soft = data.slice();
    boxBlur(soft, width, whole, 1);
    const amount = s.sharpen / 40;
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) data[i + c] += (data[i + c] - soft[i + c]) * amount;
  }
  if (s.vignette) {
    const [cx, cy] = [width / 2, height / 2];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const far = ((x + 0.5 - cx) / cx) ** 2 + ((y + 0.5 - cy) / cy) ** 2;
        const dim = 1 - (s.vignette / 100) * clamp((far - 0.25) / 1.75, 0, 1) * 0.9;
        const i = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) data[i + c] *= dim;
      }
  }
}
