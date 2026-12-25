"use client";
import { Gauge } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { choice, JobPanel, toggle, useJob, useSettings } from "./media/kit";
import { clock, render, stem } from "./media/media";
import { chosenFormat, drawFull, formatSetting, OneVideo, qualitySetting, REAL_TIME, sourceSize, videoBits, type VideoProps } from "./media/video";

function Speed({ file, meta, playerRef }: VideoProps) {
  const [settings, panel] = useSettings([
    choice(
      "speed",
      "Speed",
      ["0.25", "0.5", "0.75", "1.25", "1.5", "2", "3", "4"].map((v) => [v, `${v}×`]),
      "2",
    ),
    toggle("sound", "Keep the sound", true),
    toggle("pitch", "Keep voices at their normal pitch", true, { when: { option: "sound", is: [true] } }),
    qualitySetting(),
    formatSetting(),
  ]);
  const job = useJob();
  const speed = Number(settings.speed);
  // The player shows how the result will sound and move.
  useEffect(() => {
    const video = playerRef.current!;
    video.playbackRate = speed;
    video.preservesPitch = Boolean(settings.pitch);
  });
  const go = () =>
    job.run(async (task) => {
      const format = chosenFormat(settings.format);
      const size = sourceSize(meta);
      const blob = await render(
        {
          clips: [{ url: file.url, from: 0, to: meta.duration }],
          ...size,
          fps: 30,
          draw: drawFull(size.width, size.height),
          speed,
          keepPitch: Boolean(settings.pitch),
          level: settings.sound ? 1 : 0,
          format,
          videoBits: videoBits(size.width, size.height, 30, settings.quality),
        },
        task,
      );
      return [{ name: `${stem(file.file.name)}-${speed}x.${format.extension}`, blob }];
    });
  return (
    <>
      {panel}
      <p className="caption">
        The result will last {clock(meta.duration / speed)}. {REAL_TIME}
      </p>
      <div className="row">
        <Button variant="primary" icon={Gauge} disabled={job.busy} onClick={go}>
          Change speed
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoSpeedView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-speed" onBench={onBench}>
      {(props) => <Speed {...props} />}
    </OneVideo>
  );
}
