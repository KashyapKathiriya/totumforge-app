import { ToolError, type OptionValues } from "../../core/contract";
import type { Gif, GifFrame } from "../../core/gif";

/** Frame numbers start at 1. A last frame of 0 means the end. */
export function selectFrames(gif: Gif, first: number, last: number): GifFrame[] {
  const end = last || gif.frames.length;
  if (first > gif.frames.length || end < first)
    throw new ToolError("invalid_input", `There is no range from frame ${first} to ${end}.`, {
      fix: `This GIF has frames 1 to ${gif.frames.length}.`,
    });
  return gif.frames.slice(first - 1, end);
}

/** Keeps every nth frame. Its time grows by that of the frames dropped, so the speed stays. */
export function thin(frames: GifFrame[], every: number): GifFrame[] {
  if (every <= 1) return frames;
  const kept: GifFrame[] = [];
  frames.forEach((frame, i) => {
    if (i % every === 0) kept.push({ ...frame });
    else kept[kept.length - 1].delay += frame.delay;
  });
  return kept;
}

/** Averages the source pixels under each new pixel, weighted by how solid they are. */
export function resizeFrame(data: Uint8ClampedArray, width: number, height: number, to: number, down: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(to * down * 4);
  for (let y = 0; y < down; y++) {
    const top = Math.floor((y * height) / down);
    const bottom = Math.max(top + 1, Math.floor(((y + 1) * height) / down));
    for (let x = 0; x < to; x++) {
      const left = Math.floor((x * width) / to);
      const right = Math.max(left + 1, Math.floor(((x + 1) * width) / to));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let row = top; row < bottom; row++)
        for (let i = (row * width + left) * 4; i < (row * width + right) * 4; i += 4) {
          r += data[i] * data[i + 3];
          g += data[i + 1] * data[i + 3];
          b += data[i + 2] * data[i + 3];
          a += data[i + 3];
        }
      const at = (y * to + x) * 4;
      if (!a) continue;
      out.set([r / a, g / a, b / a], at);
      out[at + 3] = a / ((bottom - top) * (right - left));
    }
  }
  return out;
}

export function editGif(gif: Gif, options: OptionValues): Gif {
  let frames = thin(selectFrames(gif, Number(options.first), Number(options.last)), Number(options.every));
  const speed = Number(options.speed) / 100;
  // Browsers play frames of under 20 ms slowly, so that is the shortest.
  frames = frames.map((f) => ({ data: f.data, delay: Math.max(20, Math.round((f.delay || 100) / speed / 10) * 10) }));
  if (options.order === "reverse") frames.reverse();
  if (options.order === "bounce") frames = [...frames, ...frames.slice(1, -1).reverse()];
  let { width, height } = gif;
  const wanted = Number(options.width);
  if (wanted && wanted !== width) {
    const down = Math.max(1, Math.round((height * wanted) / width));
    if (wanted * down * frames.length > 80_000_000)
      throw new ToolError("too_large", "The resized animation would be too large.", { fix: "Choose a smaller width or fewer frames." });
    frames = frames.map((f) => ({ data: resizeFrame(f.data, width, height, wanted, down), delay: f.delay }));
    [width, height] = [wanted, down];
  }
  const plays = options.loop === "forever" ? 0 : options.loop === "once" ? 1 : gif.plays;
  return { width, height, frames, plays };
}
