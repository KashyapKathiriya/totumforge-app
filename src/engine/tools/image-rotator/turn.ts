/** The box that holds a picture after turning it clockwise by this many degrees. */
export function turnedSize(width: number, height: number, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  // Rounding first stops 90° from growing the box by one pixel.
  const whole = (n: number) => Math.max(1, Math.ceil(Math.round(n * 1000) / 1000));
  return { width: whole(width * cos + height * sin), height: whole(width * sin + height * cos) };
}
