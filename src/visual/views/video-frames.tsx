"use client";
import { Images } from "lucide-react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { choice, JobPanel, range, toggle, useJob, useSettings, words } from "./media/kit";
import { aborted, canvasBlob, clock, loadVideo, makeCanvas, MediaError, seek, stem, type Result } from "./media/media";
import { OneVideo, type VideoProps } from "./media/video";

const MAX_FRAMES = 300;

function Frames({ file, meta, playerRef }: VideoProps) {
  const [settings, panel] = useSettings([
    choice("mode", "Take", [
      ["current", "The frame shown"],
      ["interval", "Every few seconds"],
      ["count", "A number of frames"],
    ]),
    words("every", "Seconds between frames", "1", { when: { option: "mode", is: ["interval"] } }),
    range("count", "Frames", 2, 100, 12, undefined, { when: { option: "mode", is: ["count"] } }),
    choice("format", "Picture type", [
      ["png", "PNG"],
      ["jpeg", "JPEG"],
    ]),
    toggle("sheet", "Put them on one contact sheet", false, { when: { option: "mode", is: ["interval", "count"] } }),
    range("columns", "Columns on the sheet", 2, 10, 4, undefined, { when: { option: "sheet", is: [true] } }),
  ]);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      let times: number[];
      if (settings.mode === "current") times = [playerRef.current!.currentTime];
      else if (settings.mode === "count")
        times = Array.from({ length: Number(settings.count) }, (_, i) => ((i + 0.5) * meta.duration) / Number(settings.count));
      else {
        const every = Number(settings.every || 1);
        if (!(every > 0)) throw new MediaError("The time between frames must be a number above zero.", "Type a number such as 1 or 0.5.");
        const count = Math.ceil(meta.duration / every);
        if (count > MAX_FRAMES) throw new MediaError(`That is ${count} frames, and the limit is ${MAX_FRAMES}.`, "Leave more time between frames.");
        times = Array.from({ length: count }, (_, i) => i * every);
      }
      const sheet = settings.mode !== "current" && settings.sheet;
      const columns = Math.min(Number(settings.columns), times.length);
      // Sheet cells are small, so that a hundred of them still fit in one picture.
      const width = sheet ? Math.min(320, meta.width) : meta.width;
      const height = Math.round((meta.height * width) / meta.width);
      const label = 18;
      const page = sheet ? makeCanvas(columns * width, Math.ceil(times.length / columns) * (height + label)) : null;
      if (page) {
        page.context.fillStyle = "#111";
        page.context.fillRect(0, 0, page.canvas.width, page.canvas.height);
      }
      const { canvas, context } = makeCanvas(width, height);
      const video = await loadVideo(file.url);
      const type = `image/${settings.format}`;
      const extension = settings.format === "jpeg" ? "jpg" : "png";
      const results: Result[] = [];
      for (const [i, time] of times.entries()) {
        if (task.signal.aborted) throw aborted();
        await seek(video, time, task.signal);
        context.drawImage(video, 0, 0, width, height);
        if (page) {
          const x = (i % columns) * width;
          const y = Math.floor(i / columns) * (height + label);
          page.context.drawImage(canvas, x, y);
          page.context.fillStyle = "#fff";
          page.context.font = "12px sans-serif";
          page.context.fillText(clock(time), x + 4, y + height + 13);
        } else
          results.push({
            name: `${stem(file.file.name)}-${String(i + 1).padStart(3, "0")}.${extension}`,
            blob: await canvasBlob(canvas, type, 0.92),
          });
        task.progress((i + 1) / times.length, `Frame ${i + 1} of ${times.length}`);
      }
      if (page) results.push({ name: `${stem(file.file.name)}-sheet.${extension}`, blob: await canvasBlob(page.canvas, type, 0.92) });
      return results;
    });
  return (
    <>
      {panel}
      <div className="row">
        <Button variant="primary" icon={Images} disabled={job.busy} onClick={go}>
          Extract
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoFramesView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-frames" onBench={onBench}>
      {(props) => <Frames {...props} />}
    </OneVideo>
  );
}
