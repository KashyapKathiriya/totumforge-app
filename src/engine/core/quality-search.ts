/**
 * The highest quality whose file fits, found by halving the range.
 * Returns null when even the lowest quality is too large.
 */
export async function bestQuality(encode: (quality: number) => Promise<Blob>, target: number): Promise<{ blob: Blob; quality: number } | null> {
  let [low, high] = [10, 95];
  let best: { blob: Blob; quality: number } | null = null;
  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const blob = await encode(quality);
    if (blob.size <= target) {
      best = { blob, quality };
      low = quality + 1;
    } else high = quality - 1;
  }
  return best;
}
