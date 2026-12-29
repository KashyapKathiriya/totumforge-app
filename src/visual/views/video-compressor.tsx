"use client";
import { Minimize2 } from "lucide-react";
import { formatBytes } from "@/bridge";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { choice, JobPanel, range, toggle, useJob, useSettings } from "./media/kit";
import { even, MediaError, render, stem } from "./media/media";
import { chosenFormat, drawFull, formatSetting, OneVideo, qualitySetting, REAL_TIME, videoBits, type VideoProps } from "./media/video";

function Compress({ file, meta }: VideoProps) {
  const [settings, panel] = useSettings([
    choice("by", "Aim for", [
      ["size", "A file size"],
      ["quality", "A quality"],
    ]),
    range("target", "Target size", 1, 4000, Math.max(1, Math.round(file.file.size / 1024 ** 2 / 2)), "MB", {
      typed: true,
      when: { option: "by", is: ["size"] },
    } as never),
    { ...qualitySetting(), when: { option: "by", is: ["quality"] } },
    choice("height", "Height", [
      ["0", "As it is"],
      ["1080", "1080p"],
      ["720", "720p"],
      ["480", "480p"],
      ["360", "360p"],
    ]),
    choice("fps", "Frames a second", [
      ["30", "30"],
      ["24", "24"],
      ["15", "15"],
      ["60", "60"],
    ]),
    toggle("sound", "Keep the sound", true),
    formatSetting(),
  ]);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      const wanted = Number(settings.height);
      const scale = wanted && wanted < meta.height ? wanted / meta.height : 1;
      const width = even(meta.width * scale);
      const height = even(meta.height * scale);
      const fps = Number(settings.fps);
      const audio = settings.sound ? 128_000 : 0;
      let bits = videoBits(width, height, fps, settings.quality);
      if (settings.by === "size") {
        bits = Math.floor((Number(settings.target) * 1024 ** 2 * 8 * 0.96) / meta.duration - audio);
        if (bits < 50_000)
          throw new MediaError(
            "That size is too small for a video this long.",
            `Ask for at least ${Math.ceil(((50_000 + audio) * meta.duration) / 8 / 0.96 / 1024 ** 2)} MB.`,
          );
      }
      const format = chosenFormat(settings.format);
      const blob = await render(
        {
          clips: [{ url: file.url, from: 0, to: meta.duration }],
          width,
          height,
          fps,
          draw: drawFull(width, height),
          level: settings.sound ? 1 : 0,
          format,
          videoBits: bits,
        },
        task,
      );
      const change = Math.round((1 - blob.size / file.file.size) * 100);
      return {
        results: [{ name: `${stem(file.file.name)}-small.${format.extension}`, blob }],
        note: `${formatBytes(file.file.size)} became ${formatBytes(blob.size)}, ${change >= 0 ? `${change}% smaller` : `${-change}% larger. Ask for a smaller size or height`}.`,
      };
    });
  return (
    <>
      {panel}
      <p className="caption">{REAL_TIME} Browsers only aim at a bit rate, so the size is close to the target and not exact.</p>
      <div className="row">
        <Button variant="default" icon={Minimize2} disabled={job.busy} onClick={go}>
          Compress video
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoCompressorView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-compressor" onBench={onBench}>
      {(props) => <Compress {...props} />}
    </OneVideo>
  );
}
