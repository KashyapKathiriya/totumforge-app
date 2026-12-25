export type Rgb = [number, number, number];

/** Color without its brightness (BT.709 Cb and Cr), so shadows on the screen still match. */
const chroma = (r: number, g: number, b: number): [number, number] => {
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [(b - y) / 1.8556, (r - y) / 1.5748];
};

/** The typical color along the top and the sides, where the screen usually shows. */
export function screenColor(data: ArrayLike<number>, width: number, height: number): Rgb {
  const samples: number[][] = [[], [], []];
  const take = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // Only clearly colored pixels can be a screen.
    if (data[i + 3] > 127 && Math.hypot(...chroma(r, g, b)) > 24) [r, g, b].forEach((v, c) => samples[c].push(v));
  };
  const step = Math.max(1, Math.floor(Math.max(width, height) / 500));
  for (let x = 0; x < width; x += step) take(x, 0);
  for (let y = 0; y < height; y += step) {
    take(0, y);
    take(width - 1, y);
  }
  if (!samples[0].length) return [0, 177, 64];
  return samples.map((list) => list.sort((a, b) => a - b)[list.length >> 1]) as Rgb;
}

/**
 * Makes pixels near the key color see-through, in place. `tolerance` and `softness` go from 0 to 100.
 * `spill` (0 to 100) takes the screen's tint off what stays. Returns how many pixels became fully see-through.
 */
export function chromaKey(data: Uint8ClampedArray, key: Rgb, tolerance: number, softness: number, spill: number): number {
  const [kb, kr] = chroma(...key);
  const strength = Math.max(1, Math.hypot(kb, kr));
  const near = (tolerance / 100) * strength * 1.4;
  const soft = (softness / 100) * strength;
  // The channel that the screen is made of.
  const main = key.indexOf(Math.max(...key));
  const [one, two] = [0, 1, 2].filter((c) => c !== main);
  let gone = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [cb, cr] = chroma(data[i], data[i + 1], data[i + 2]);
    const d = Math.hypot(cb - kb, cr - kr);
    const keep = d <= near ? 0 : d >= near + soft ? 1 : (d - near) / (soft || 1);
    data[i + 3] *= keep;
    if (keep === 0) gone++;
    else if (spill) {
      const most = Math.max(data[i + one], data[i + two]);
      if (data[i + main] > most) data[i + main] -= (data[i + main] - most) * (spill / 100);
    }
  }
  return gone;
}
