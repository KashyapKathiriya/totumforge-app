/** Picture settings from the sharpest to the smallest, as [DPI, JPEG quality]. */
export const STEPS = [
  [220, 85],
  [180, 75],
  [150, 65],
  [120, 55],
  [96, 50],
  [80, 40],
  [60, 35],
  [45, 25],
] as const;

export interface Fit<T> {
  result: T;
  fits: boolean;
}

/**
 * The sharpest step whose file fits, found by halving the list.
 * When none fits, the smallest step's file is returned and marked as too large.
 */
export async function sharpestFit<T extends { size: number }>(count: number, build: (step: number) => Promise<T>, target: number): Promise<Fit<T>> {
  let [low, high] = [0, count - 1];
  let found: T | null = null;
  let smallest: T | null = null;
  while (low <= high) {
    const step = Math.floor((low + high) / 2);
    const result = await build(step);
    if (!smallest || result.size < smallest.size) smallest = result;
    if (result.size <= target) {
      found = result;
      high = step - 1;
    } else low = step + 1;
  }
  return found ? { result: found, fits: true } : { result: smallest!, fits: false };
}
