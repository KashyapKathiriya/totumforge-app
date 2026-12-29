"use client";
import { Combine } from "lucide-react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { choice, FileBar, JobPanel, Screen, useFiles, useJob, useSettings } from "./media/kit";
import { even, loadVideo, MediaError, render } from "./media/media";
import { OrderList } from "./media/order";
import { chosenFormat, formatSetting, qualitySetting, REAL_TIME, VIDEO, videoBits } from "./media/video";

export default function VideoJoinerView({ onBench }: ViewProps) {
  const files = useFiles("video-joiner", VIDEO, true, onBench);
  const [settings, panel] = useSettings([
    choice("size", "Size", [
      ["first", "As the first clip"],
      ["1920x1080", "1920 × 1080"],
      ["1280x720", "1280 × 720"],
      ["1080x1920", "1080 × 1920"],
      ["1080x1080", "1080 × 1080"],
    ]),
    choice("fps", "Frames a second", [
      ["30", "30"],
      ["24", "24"],
      ["60", "60"],
    ]),
    qualitySetting(),
    formatSetting(),
  ]);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      if (files.files.length < 2) throw new MediaError("Joining needs two or more videos.", "Add another video.");
      task.progress(0, "Reading the clips");
      const clips = [];
      let size = { width: 0, height: 0 };
      for (const { url } of files.files) {
        const video = await loadVideo(url);
        clips.push({ url, from: 0, to: video.duration });
        size.width ||= even(video.videoWidth);
        size.height ||= even(video.videoHeight);
        video.removeAttribute("src");
        video.load();
      }
      if (settings.size !== "first") {
        const [width, height] = String(settings.size).split("x").map(Number);
        size = { width, height };
      }
      const fps = Number(settings.fps);
      const format = chosenFormat(settings.format);
      const blob = await render(
        {
          clips,
          ...size,
          fps,
          // A clip of another shape is fitted inside, with black bars.
          draw: (context, video) => {
            const scale = Math.min(size.width / video.videoWidth, size.height / video.videoHeight);
            const width = video.videoWidth * scale;
            const height = video.videoHeight * scale;
            context.fillStyle = "#000";
            context.fillRect(0, 0, size.width, size.height);
            context.drawImage(video, (size.width - width) / 2, (size.height - height) / 2, width, height);
          },
          format,
          videoBits: videoBits(size.width, size.height, fps, settings.quality),
        },
        task,
      );
      return [{ name: `joined.${format.extension}`, blob }];
    });
  return (
    <Screen files={files}>
      <FileBar
        files={files}
        label={files.files.length ? "Add videos" : "Choose videos"}
        note={files.files.length ? `${files.files.length} videos` : undefined}
      />
      <OrderList files={files} />
      {panel}
      <p className="caption">{REAL_TIME}</p>
      <div className="row">
        <Button variant="default" icon={Combine} disabled={job.busy || files.files.length < 2} onClick={go}>
          Join videos
        </Button>
      </div>
      <JobPanel job={job} />
    </Screen>
  );
}
