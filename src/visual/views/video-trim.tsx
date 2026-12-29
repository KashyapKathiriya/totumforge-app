"use client";
import { Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { JobPanel, useJob, useSettings } from "./media/kit";
import { MediaError, render, stem } from "./media/media";
import {
  chosenFormat,
  drawFull,
  formatSetting,
  OneVideo,
  qualitySetting,
  REAL_TIME,
  sourceSize,
  StretchPicker,
  videoBits,
  type VideoProps,
} from "./media/video";

function Trim({ file, meta, playerRef }: VideoProps) {
  const [part, setPart] = useState({ from: 0, to: meta.duration });
  const [settings, panel] = useSettings([formatSetting(), qualitySetting()]);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      if (part.to - part.from < 0.1) throw new MediaError("The part to keep is empty.", "Set an end that is later than the start.");
      const format = chosenFormat(settings.format);
      const size = sourceSize(meta);
      const blob = await render(
        {
          clips: [{ url: file.url, ...part }],
          ...size,
          fps: 30,
          draw: drawFull(size.width, size.height),
          format,
          videoBits: videoBits(size.width, size.height, 30, settings.quality),
        },
        task,
      );
      return [{ name: `${stem(file.file.name)}-trimmed.${format.extension}`, blob }];
    });
  return (
    <>
      <StretchPicker value={part} onChange={setPart} meta={meta} playerRef={playerRef} steps />
      {panel}
      <p className="caption">{REAL_TIME}</p>
      <div className="row">
        <Button variant="default" icon={Scissors} disabled={job.busy} onClick={go}>
          Trim video
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoTrimView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-trim" onBench={onBench}>
      {(props) => <Trim {...props} />}
    </OneVideo>
  );
}
