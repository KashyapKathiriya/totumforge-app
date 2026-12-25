/** The box around everything that is not (almost) white, in pixels from the top left. Null for an empty page. */
export function inkBounds(rgba: Uint8ClampedArray, width: number, height: number) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) >= 248) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      bottom = y;
    }
  return right < 0 ? null : { left, top, right: right + 1, bottom: bottom + 1 };
}
