/** An unbiased random whole number from 0 up to, but not including, `limit`. */
export function randomBelow(limit: number): number {
  const ceiling = Math.floor(2 ** 32 / limit) * limit;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= ceiling);
  return box[0] % limit;
}
