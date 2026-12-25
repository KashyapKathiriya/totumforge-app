export interface Frame {
  width: number;
  height: number;
  /** The window, with its bar. */
  window: { x: number; y: number; width: number; height: number };
  /** Height of the title bar. 0 without a window frame. */
  bar: number;
}

const RATIOS: Record<string, number> = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "4:5": 4 / 5, "9:16": 9 / 16, "1.91:1": 1.91 };

/** Padding is a percentage of the screenshot's longer side. A wider ratio adds space, never crops. */
export function frameLayout(shot: { width: number; height: number }, style: string, padding: number, ratio: string): Frame {
  const bar = style === "none" ? 0 : Math.max(24, Math.round(shot.width * (style === "browser" ? 0.045 : 0.032)));
  const inner = { width: shot.width, height: shot.height + bar };
  const space = Math.round((Math.max(shot.width, shot.height) * padding) / 100);
  let width = inner.width + space * 2;
  let height = inner.height + space * 2;
  const wanted = RATIOS[ratio];
  if (wanted) {
    if (width / height < wanted) width = Math.round(height * wanted);
    else height = Math.round(width / wanted);
  }
  return { width, height, bar, window: { x: Math.round((width - inner.width) / 2), y: Math.round((height - inner.height) / 2), ...inner } };
}
