/** The person model reads pictures about 512 pixels on the shorter side, in steps of 32. */
export function inputSize(width: number, height: number): [number, number] {
  const scale = 512 / Math.min(width, height);
  // A very long picture is held to a size that still fits in memory.
  const fit = Math.min(scale, 1024 / Math.max(width, height));
  const step = (side: number) => Math.max(32, Math.round((side * fit) / 32) * 32);
  return [step(width), step(height)];
}

/** A model's scores as transparency. Some give scores in their own range, which is stretched to full. */
export function alpha(scores: Float32Array, stretch: boolean): Uint8ClampedArray<ArrayBuffer> {
  let [low, high] = [0, 1];
  if (stretch) {
    [low, high] = [Infinity, -Infinity];
    for (const score of scores) [low, high] = [Math.min(low, score), Math.max(high, score)];
  }
  const out = new Uint8ClampedArray(scores.length * 4);
  for (let i = 0; i < scores.length; i++) out[i * 4 + 3] = ((scores[i] - low) / (high - low || 1)) * 255;
  return out;
}
