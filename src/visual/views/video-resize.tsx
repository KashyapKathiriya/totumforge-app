"use client";
import { Crop } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { choice, JobPanel, range, toggle, useJob, useSettings } from "./media/kit";
import { even, render, stem } from "./media/media";
import { chosenFormat, formatSetting, OneVideo, qualitySetting, REAL_TIME, videoBits, type Meta, type VideoProps } from "./media/video";

/** The part of the source to keep and the size of the result. */
function plan(meta: Meta, s: Record<string, unknown>) {
  const turned = s.rotate === "90" || s.rotate === "270";
  // The ratio is meant for the picture after turning, so it is flipped for the source.
  const [a, b] = String(s.ratio).split(":").map(Number);
  const ratio = b ? (turned ? b / a : a / b) : meta.width / meta.height;
  const zoom = Number(s.zoom) / 100;
  const width = Math.min(meta.width, meta.height * ratio) / zoom;
  const height = width / ratio;
  const x = ((meta.width - width) * Number(s.x)) / 100;
  const y = ((meta.height - height) * Number(s.y)) / 100;
  const outW = turned ? height : width;
  const outH = turned ? width : height;
  const short = Number(s.size);
  const scale = short ? short / Math.min(outW, outH) : 1;
  return { x, y, width, height, out: { width: even(outW * scale), height: even(outH * scale) } };
}

function draw(context: CanvasRenderingContext2D, video: HTMLVideoElement, p: ReturnType<typeof plan>, s: Record<string, unknown>) {
  const { width, height } = context.canvas;
  const angle = (Number(s.rotate) * Math.PI) / 180;
  const turned = s.rotate === "90" || s.rotate === "270";
  const w = turned ? height : width;
  const h = turned ? width : height;
  context.save();
  context.translate(width / 2, height / 2);
  // Flips apply to the picture as it is seen, after turning.
  context.scale(s.mirror ? -1 : 1, s.upside ? -1 : 1);
  context.rotate(angle);
  context.drawImage(video, p.x, p.y, p.width, p.height, -w / 2, -h / 2, w, h);
  context.restore();
}

function Resize({ file, meta, playerRef }: VideoProps) {
  const [settings, panel] = useSettings([
    choice("ratio", "Shape", [
      ["0", "As it is"],
      ["1:1", "Square 1:1"],
      ["4:5", "Portrait 4:5"],
      ["9:16", "Story 9:16"],
      ["16:9", "Wide 16:9"],
      ["4:3", "Classic 4:3"],
    ]),
    range("zoom", "Zoom", 100, 300, 100, "%"),
    range("x", "Crop from left to right", 0, 100, 50, "%"),
    range("y", "Crop from top to bottom", 0, 100, 50, "%"),
    choice("rotate", "Turn", [
      ["0", "None"],
      ["90", "90°"],
      ["180", "180°"],
      ["270", "270°"],
    ]),
    toggle("mirror", "Mirror left to right"),
    toggle("upside", "Flip top to bottom"),
    choice("size", "Shorter side", [
      ["0", "As cropped"],
      ["1080", "1080 px"],
      ["720", "720 px"],
      ["480", "480 px"],
      ["360", "360 px"],
    ]),
    qualitySetting(),
    formatSetting(),
  ]);
  const preview = useRef<HTMLCanvasElement>(null);
  const job = useJob();
  const p = plan(meta, settings);
  useEffect(() => {
    const video = playerRef.current!;
    const canvas = preview.current!;
    const paint = () => draw(canvas.getContext("2d")!, video, p, settings);
    paint();
    const events = ["seeked", "timeupdate", "loadeddata"];
    events.forEach((name) => video.addEventListener(name, paint));
    return () => events.forEach((name) => video.removeEventListener(name, paint));
  });
  const go = () =>
    job.run(async (task) => {
      const format = chosenFormat(settings.format);
      const blob = await render(
        {
          clips: [{ url: file.url, from: 0, to: meta.duration }],
          ...p.out,
          fps: 30,
          draw: (context, video) => draw(context, video, p, settings),
          format,
          videoBits: videoBits(p.out.width, p.out.height, 30, settings.quality),
        },
        task,
      );
      return [{ name: `${stem(file.file.name)}-${p.out.width}x${p.out.height}.${format.extension}`, blob }];
    });
  return (
    <>
      {panel}
      <p className="caption">
        Result: {p.out.width} × {p.out.height}
      </p>
      <canvas ref={preview} className="media-shot" width={p.out.width} height={p.out.height} role="img" aria-label="Preview of the result" />
      <p className="caption">{REAL_TIME}</p>
      <div className="row">
        <Button variant="default" icon={Crop} disabled={job.busy} onClick={go}>
          Make video
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoResizeView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-resize" onBench={onBench}>
      {(props) => <Resize {...props} />}
    </OneVideo>
  );
}
