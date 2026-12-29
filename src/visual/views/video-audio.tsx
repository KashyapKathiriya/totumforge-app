"use client";
import { Music, Volume2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { chooseFiles } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { choice, JobPanel, range, toggle, useJob, useSettings } from "./media/kit";
import { decode, MediaError, render, stem } from "./media/media";
import { chosenFormat, drawFull, formatSetting, OneVideo, qualitySetting, REAL_TIME, sourceSize, videoBits, type VideoProps } from "./media/video";

function Sound({ file, meta }: VideoProps) {
  const [settings, panel] = useSettings([
    choice("mode", "Sound", [
      ["mute", "Remove"],
      ["replace", "Replace"],
      ["mix", "Mix in"],
    ]),
    range("level", "New sound level", 0, 200, 100, "%", { when: { option: "mode", is: ["replace", "mix"] } }),
    range("own", "Original sound level", 0, 200, 100, "%", { when: { option: "mode", is: ["mix"] } }),
    toggle("loop", "Repeat a short sound until the video ends", true, { when: { option: "mode", is: ["replace", "mix"] } }),
    qualitySetting(),
    formatSetting(),
  ]);
  const [music, setMusic] = useState<{ name: string; blob: Blob } | null>(null);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      const adding = settings.mode !== "mute";
      if (adding && !music) throw new MediaError("No new sound is chosen.", "Choose a sound file first.");
      const sound = adding ? await decode(music!.blob) : null;
      const format = chosenFormat(settings.format);
      const size = sourceSize(meta);
      const blob = await render(
        {
          clips: [{ url: file.url, from: 0, to: meta.duration }],
          ...size,
          fps: 30,
          draw: drawFull(size.width, size.height),
          level: settings.mode === "mix" ? Number(settings.own) / 100 : 0,
          extra: sound ? { sound, level: Number(settings.level) / 100, loop: Boolean(settings.loop) } : undefined,
          format,
          videoBits: videoBits(size.width, size.height, 30, settings.quality),
        },
        task,
      );
      return [{ name: `${stem(file.file.name)}-${settings.mode === "mute" ? "muted" : "sound"}.${format.extension}`, blob }];
    });
  return (
    <>
      {panel}
      {settings.mode !== "mute" && (
        <div className="media-pick">
          <Button icon={Music} onClick={() => chooseFiles({ accept: "audio/*,video/*" }, ([chosen]) => setMusic(chosen))}>
            {music ? "Choose another sound" : "Choose a sound"}
          </Button>
          <span className="caption">{music?.name}</span>
        </div>
      )}
      <p className="caption">{REAL_TIME}</p>
      <div className="row">
        <Button variant="default" icon={Volume2} disabled={job.busy} onClick={go}>
          Make video
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function VideoAudioView({ onBench }: ViewProps) {
  return (
    <OneVideo slug="video-audio" onBench={onBench}>
      {(props) => <Sound {...props} />}
    </OneVideo>
  );
}
