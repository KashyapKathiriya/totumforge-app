import type { EngineFile } from "../../core/contract";

/** Draws a short printed note, so trying the tool needs no picture. */
export async function sampleFiles(): Promise<EngineFile[]> {
  const canvas = new OffscreenCanvas(1000, 520);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fbf8f1";
  c.fillRect(0, 0, 1000, 520);
  c.fillStyle = "#1d1b18";
  c.font = "600 46px Arial, Helvetica, sans-serif";
  c.fillText("Bench notes", 60, 100);
  c.font = "34px Arial, Helvetica, sans-serif";
  ["Square the fence before the first cut.", "Clamp both ends.", "Leave 2 mm for sanding."].forEach((line, i) => c.fillText(line, 60, 200 + i * 76));
  return [{ name: "bench-notes.png", blob: await canvas.convertToBlob({ type: "image/png" }), type: "image/png" }];
}
