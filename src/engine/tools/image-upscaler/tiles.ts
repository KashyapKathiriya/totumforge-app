/** Where each piece of one side starts and ends: pieces of `size`, sharing `overlap` pixels. */
export function spans(length: number, size: number, overlap: number): [number, number][] {
  if (length <= size) return [[0, length]];
  const found: [number, number][] = [];
  for (let start = 0; ; start += size - overlap) {
    if (start + size >= length) {
      found.push([length - size, length]);
      return found;
    }
    found.push([start, start + size]);
  }
}
