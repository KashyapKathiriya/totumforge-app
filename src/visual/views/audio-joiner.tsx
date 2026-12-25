"use client";
import { Combine } from "lucide-react";
import { Button } from "@/visual/components/controls";
import { durationOf, join, type Sound } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import type { ViewProps } from ".";
import { choice, FileBar, JobPanel, range, Screen, useFiles, useJob, useSettings } from "./media/kit";
import { clock, decode, MediaError } from "./media/media";
import { OrderList } from "./media/order";
import { SOUND } from "./media/sound";

export default function AudioJoinerView({ onBench }: ViewProps) {
  const files = useFiles("audio-joiner", SOUND, true, onBench);
  const [settings, panel] = useSettings([
    choice("seam", "Between files", [
      ["none", "Nothing"],
      ["gap", "A silent gap"],
      ["fade", "Crossfade"],
    ]),
    range("seconds", "Length of the gap or fade", 1, 15, 2, "s", { when: { option: "seam", is: ["gap", "fade"] } }),
  ]);
  const job = useJob();
  const go = () =>
    job.run(async (task) => {
      if (files.files.length < 2) throw new MediaError("Joining needs two or more files.", "Add another file.");
      const sounds: Sound[] = [];
      let total = 0;
      for (const [i, { file }] of files.files.entries()) {
        task.progress(i / files.files.length, `Reading ${file.name}`);
        // Every file is read at the rate of the first.
        const sound = await decode(file, sounds[0]?.rate);
        total += durationOf(sound);
        if (total > 3600) throw new MediaError("Together these last over an hour, which is too much to hold in memory.", "Join fewer files.");
        sounds.push(sound);
      }
      const seconds = Number(settings.seconds);
      const joined = join(sounds, settings.seam === "gap" ? seconds : 0, settings.seam === "fade" ? seconds : 0);
      return { results: [{ name: "joined.wav", blob: wavBlob(joined) }], note: `${files.files.length} files, ${clock(durationOf(joined))} long.` };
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
      <div className="row">
        <Button variant="primary" icon={Combine} disabled={job.busy || files.files.length < 2} onClick={go}>
          Join audio
        </Button>
      </div>
      <JobPanel job={job} />
    </Screen>
  );
}
