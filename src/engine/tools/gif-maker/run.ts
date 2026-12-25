import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeGif, gifTooLarge, MAX_GIF_PIXELS, type GifFrame } from "../../core/gif";
import { makeCanvas, openImage } from "../../core/image";
import { paint } from "../../core/picture";
import { count } from "../../core/text";
import { frameDelay, frameOrder, playCount } from "./plan";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "An animation needs at least two pictures.", { fix: "Add another picture." });
  const delays = files.map((file, i) => frameDelay(file.fields?.time, Number(options.time), i));

  const frames: GifFrame[] = [];
  let width = 0;
  let height = 0;
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress((i / files.length) * 0.5, file.name);
    const image = await openImage(file);
    // The first picture sets the size of the animation.
    if (!i) {
      const scale = Math.min(1, Number(options.width) / image.width);
      [width, height] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
      if (width * height * files.length > MAX_GIF_PIXELS) {
        image.close();
        throw gifTooLarge("The animation");
      }
    }
    const [, c] = makeCanvas(width, height, file.name);
    if (!options.transparent) paint(c, String(options.background));
    const fit = options.fit === "cover" ? Math.max : Math.min;
    const scale = fit(width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    c.imageSmoothingQuality = "high";
    c.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    image.close();
    frames.push({ data: c.getImageData(0, 0, width, height).data, delay: delays[i] });
  }
  progress(0.5, "Writing the GIF");
  const ordered = frameOrder(frames.length, String(options.order)).map((i) => frames[i]);
  const bytes = encodeGif(
    { width, height, frames: ordered, plays: playCount(String(options.loop), Number(options.times)) },
    { dither: Boolean(options.dither), signal },
  );
  const blob = new Blob([bytes], { type: "image/gif" });
  const seconds = ordered.reduce((sum, f) => sum + f.delay, 0) / 1000;
  return {
    kind: "file",
    file: { name: "animation.gif", blob, type: "image/gif" },
    facts: [count(ordered.length, "frame"), `${width} × ${height}`, `${Number(seconds.toFixed(2))} s`, formatBytes(blob.size)],
  };
};
