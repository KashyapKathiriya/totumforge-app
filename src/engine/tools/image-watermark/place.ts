/** Top left corners for a mark, either one position or rows that cover the picture. */
export function markPositions(
  picture: { width: number; height: number },
  mark: { width: number; height: number },
  position: string,
  margin: number,
): { x: number; y: number }[] {
  if (position !== "tile") {
    const [vertical, horizontal] = position.split("-");
    const x = horizontal === "left" ? margin : horizontal === "right" ? picture.width - mark.width - margin : (picture.width - mark.width) / 2;
    const y = vertical === "top" ? margin : vertical === "bottom" ? picture.height - mark.height - margin : (picture.height - mark.height) / 2;
    return [{ x: Math.round(x), y: Math.round(y) }];
  }
  const gap = Math.max(margin, 8);
  const [stepX, stepY] = [mark.width + gap, mark.height + gap * 2];
  const places = [];
  for (let row = 0, y = gap; y < picture.height; row++, y += stepY)
    // Every other row starts half a step to the left, so no straight line stays clean.
    for (let x = gap - (row % 2 ? stepX / 2 : 0); x < picture.width; x += stepX) {
      if (places.length >= 2000) return places;
      places.push({ x: Math.round(x), y: Math.round(y) });
    }
  return places;
}
