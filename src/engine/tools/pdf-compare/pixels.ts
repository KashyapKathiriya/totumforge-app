/**
 * Marks the pixels that differ between two pictures of the same size. The second picture is faded,
 * changes are painted red, and the count of changed pixels is returned.
 */
export function markChanges(a: Uint8ClampedArray, b: Uint8ClampedArray, tolerance = 24): number {
  let changed = 0;
  for (let i = 0; i < b.length; i += 4) {
    const differs = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > tolerance;
    if (differs) {
      changed++;
      b[i] = 220;
      b[i + 1] = 20;
      b[i + 2] = 60;
    } else for (let c = 0; c < 3; c++) b[i + c] = 255 - (255 - b[i + c]) * 0.3;
    b[i + 3] = 255;
  }
  return changed;
}
