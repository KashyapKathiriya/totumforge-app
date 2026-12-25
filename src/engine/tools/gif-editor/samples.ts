import type { EngineFile, Output, Sample } from "../../core/contract";
import { decodeGif, type Gif } from "../../core/gif";
import { sampleFiles } from "./sample-files";

const read = async (file: EngineFile) => decodeGif(new Uint8Array(await file.blob.arrayBuffer()));
const gif = (check: (gif: Gif) => boolean) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const result = await read(output.file);
  if (!check(result))
    throw new Error(`${result.width}×${result.height}, ${result.frames.length} frames, ${result.frames[0].delay} ms, ${result.plays} plays`);
};
/** The color of one pixel of a frame. */
const pixel = (result: Gif, frame: number, x: number, y: number) => [
  ...result.frames[frame].data.subarray((y * result.width + x) * 4, (y * result.width + x) * 4 + 4),
];

export default async function samples(): Promise<Sample[]> {
  const [ball] = await sampleFiles();
  const inputs = { files: [ball] };
  return [
    {
      name: "the same frames come back",
      inputs,
      expect: gif(
        (g) =>
          g.frames.length === 10 &&
          g.width === 160 &&
          g.plays === 0 &&
          g.frames[0].delay === 100 &&
          pixel(g, 0, 20, 54).join() === "242,64,31,255" &&
          pixel(g, 9, 20, 54).join() === "233,221,204,255" &&
          pixel(g, 9, 137, 54).join() === "242,64,31,255",
      ),
    },
    { name: "trim", inputs, options: { first: 3, last: 5 }, expect: gif((g) => g.frames.length === 3 && pixel(g, 0, 46, 54)[0] === 242) },
    { name: "twice as fast", inputs, options: { speed: 200 }, expect: gif((g) => g.frames[0].delay === 50) },
    { name: "reverse", inputs, options: { order: "reverse" }, expect: gif((g) => pixel(g, 0, 137, 54)[0] === 242) },
    { name: "back and forth, once", inputs, options: { order: "bounce", loop: "once" }, expect: gif((g) => g.frames.length === 18 && g.plays === 1) },
    { name: "drop frames", inputs, options: { every: 2 }, expect: gif((g) => g.frames.length === 5 && g.frames[0].delay === 200) },
    { name: "resize", inputs, options: { width: 80 }, expect: gif((g) => g.width === 80 && g.height === 45) },
    {
      name: "split into PNG frames",
      inputs,
      options: { action: "split", last: 3 },
      expect: (output) => {
        if (output.kind !== "file" || output.parts?.map((p) => p.name).join() !== [1, 2, 3].map((n) => `rolling-ball-frame-0${n}.png`).join())
          throw new Error("Wrong parts");
      },
    },
    { name: "range past the end", inputs, options: { first: 40 }, error: "invalid_input" },
    { name: "not a GIF", inputs: { files: [{ name: "a.gif", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
    { name: "cut off", inputs: { files: [{ name: "a.gif", blob: new Blob(["GIF89a"]) }] }, error: "invalid_input" },
  ];
}
