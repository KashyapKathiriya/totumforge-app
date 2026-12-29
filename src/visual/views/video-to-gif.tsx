"use client";
import { ImagePlay, Ruler } from "lucide-react";
import { useState } from "react";
import { formatBytes } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { gifWriter } from "@/visual/lib/media/gif";
import type { ViewProps } from ".";
import { choice, JobPanel, range, toggle, useJob, useSettings } from "./media/kit";
import { aborted, loadVideo, makeCanvas, MediaError, seek, stem, type Job } from "./media/media";
import { OneVideo, StretchPicker, type Meta, type Stretch, type VideoProps } from "./media/video";

const MAX_FRAMES = 600;

/** Encodes the whole stretch, or only a few frames spread over it when `sample` is set. */
async function encode(url: string, meta: Meta, part: Stretch, s: Record<string, unknown>, task: Job, sample = 0) {
  const fps = Number(s.fps);
  const count = Math.max(1, Math.round((part.to - part.from) * fps));
  if (part.to <= part.from) throw new MediaError("The part to use is empty.", "Set an end that is later than the start.");
  if (count > MAX_FRAMES)
    throw new MediaError(`That is ${count} frames, and the limit is ${MAX_FRAMES}.`, "Choose a shorter part or a lower frame rate.");
  const width = Math.max(1, Math.min(Number(s.width), meta.width));
  const height = Math.max(1, Math.round((meta.height * width) / meta.width));
  const { context } = makeCanvas(width, height);
  const video = await loadVideo(url);
  const writer = gifWriter({ width, height, colors: Number(s.colors), dither: Boolean(s.dither), loop: Boolean(s.loop) });
  const frames = sample ? Math.min(sample, count) : count;
  for (let i = 0; i < frames; i++) {
    if (task.signal.aborted) throw aborted();
    const n = sample ? Math.floor(((i + 0.5) * count) / frames) : i;
    await seek(video, part.from + n / fps, task.signal);
    context.drawImage(video, 0, 0, width, height);
    // Delays are whole hundredths, so the rounding is carried from frame to frame.
    writer.add(context.getImageData(0, 0, width, height).data, Math.round(((i + 1) * 100) / fps) - Math.round((i * 100) / fps));
    task.progress((i + 1) / frames, `Frame ${i + 1} of ${frames}`);
  }
  return { blob: writer.finish(), frames, count, width, height };
}

function Gif({ file, meta, playerRef }: VideoProps) {
  const [part, setPart] = useState({ from: 0, to: Math.min(meta.duration, 5) });
  const [settings, panel] = useSettings([
    choice("fps", "Frames a second", [
      ["10", "10"],
      ["5", "5"],
      ["15", "15"],
      ["25", "25"],
    ]),
    range("width", "Width", 80, 1280, Math.min(480, meta.width), "px"),
    choice("colors", "Colors", [
      ["256", "256"],
      ["128", "128"],
      ["64", "64"],
      ["32", "32"],
    ]),
    toggle("dither", "Smooth gradients with dithering", true),
    toggle("loop", "Repeat forever", true),
  ]);
  const job = useJob();
  const estimate = () =>
    job.run(async (task) => {
      const made = await encode(file.url, meta, part, settings, task, 5);
      return {
        results: [],
        note: `About ${formatBytes(Math.round((made.blob.size / made.frames) * made.count))} for ${made.count} frames at ${made.width} × ${made.height}.`,
      };
    });
  const go = () =>
    job.run(async (task) => {
      const made = await encode(file.url, meta, part, settings, task);
      return [{ name: `${stem(file.file.name)}.gif`, blob: made.blob }];
    });
  return (
    <>
      <StretchPicker value={part} onChange={setPart} meta={meta} playerRef={playerRef} />
      {panel}
      <div className="row wrap">
        <Button variant="default" icon={ImagePlay} disabled={job.busy} onClick={go}>
          Make GIF
        </Button>
        <Button icon={Ruler} disabled={job.busy} onClick={estimate}>
          Estimate size
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoToGifView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-to-gif" onBench={onBench}>
      {(props) => <Gif {...props} />}
    </OneVideo>
  );
}
