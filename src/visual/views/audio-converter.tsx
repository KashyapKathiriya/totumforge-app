"use client";
import { Repeat } from "lucide-react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { FileBar, JobPanel, Screen, useFiles, useJob, useSettings } from "./media/kit";
import type { Result } from "./media/media";
import { OrderList } from "./media/order";
import { SOUND, soundOptions, writeSound } from "./media/sound";

export default function AudioConverterView({ onBench }: ViewProps) {
  const files = useFiles("audio-converter", SOUND, true, onBench);
  const [settings, panel] = useSettings(soundOptions());
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      const results: Result[] = [];
      for (const [i, { file }] of files.files.entries())
        results.push(
          await writeSound(file, settings, { signal: task.signal, progress: (part, label) => task.progress((i + part) / files.files.length, label) }),
        );
      return results;
    });
  return (
    <Screen files={files}>
      <FileBar
        files={files}
        label={files.files.length ? "Add files" : "Choose sound files"}
        note={files.files.length ? `${files.files.length} files` : undefined}
      />
      <OrderList files={files} />
      {panel}
      <p className="caption">WAV is written at once. The compressed formats are recorded in real time, and the choice depends on the browser.</p>
      <div className="row">
        <Button variant="primary" icon={Repeat} disabled={job.busy || !files.files.length} onClick={go}>
          Convert
        </Button>
      </div>
      <JobPanel job={job} />
    </Screen>
  );
}
