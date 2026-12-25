/**
 * Compares two pictures of the same size and returns a picture of the differences:
 * changed pixels in red over a pale copy of the first.
 */
export function difference(a: Uint8ClampedArray, b: Uint8ClampedArray, tolerance: number) {
  const out = new Uint8ClampedArray(a.length);
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    let most = 0;
    for (let c = 0; c < 4; c++) most = Math.max(most, Math.abs(a[i + c] - b[i + c]));
    if (most > tolerance) {
      changed++;
      out.set([230, 0, 60, 255], i);
    } else {
      const gray = 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2];
      const pale = 255 - (255 - gray) * 0.25 * (a[i + 3] / 255);
      out.set([pale, pale, pale, 255], i);
    }
  }
  return { out, changed };
}
