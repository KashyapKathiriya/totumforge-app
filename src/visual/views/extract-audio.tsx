"use client";
import { AudioLines } from "lucide-react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from ".";
import { FileBar, JobPanel, Screen, useFiles, useJob, useSettings, type Picked } from "./media/kit";
import { SOUND, soundOptions, writeSound } from "./media/sound";

function Extract({ file }: { file: Picked }) {
  const [settings, panel] = useSettings(soundOptions());
  const job = useJob();
  const go = () => job.run(async (task) => [await writeSound(file.file, settings, task)]);
  return (
    <>
      {panel}
      <div className="row">
        <Button variant="primary" icon={AudioLines} disabled={job.busy} onClick={go}>
          Extract audio
        </Button>
      </div>
      <JobPanel job={job} />
    </>
  );
}

export default function ExtractAudioView({ onBench }: ViewProps) {
  const files = useFiles("extract-audio", SOUND, false, onBench);
  const file = files.files[0];
  return (
    <Screen files={files}>
      <FileBar files={files} label={file ? "Choose another video" : "Choose a video"} />
      {file && <Extract key={file.id} file={file} />}
    </Screen>
  );
}
