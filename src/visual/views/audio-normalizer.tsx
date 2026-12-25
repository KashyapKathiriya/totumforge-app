"use client";
import { Activity } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { normalize } from "@/visual/lib/media/dsp";
import { wavBlob } from "@/visual/lib/media/wav";
import type { ViewProps } from ".";
import { choice, FileBar, JobPanel, range, Screen, useFiles, useJob, useSettings } from "./media/kit";
import { decode, stem, type Result } from "./media/media";
import { OrderList } from "./media/order";
import { SOUND } from "./media/sound";

const db = (value: number) => (Number.isFinite(value) ? value.toFixed(1) : "silent");

export default function AudioNormalizerView({ onBench }: ViewProps) {
  const files = useFiles("audio-normalizer", SOUND, true, onBench);
  const [settings, panel] = useSettings([
    choice("mode", "Target", [
      ["loudness", "Loudness"],
      ["peak", "Peak"],
    ]),
    choice(
      "lufs",
      "Loudness",
      [
        ["-14", "-14 LUFS, streaming music"],
        ["-16", "-16 LUFS, podcasts"],
        ["-19", "-19 LUFS, mono podcasts"],
        ["-23", "-23 LUFS, broadcast (EBU R128)"],
      ],
      "-14",
      { when: { option: "mode", is: ["loudness"] } },
    ),
    range("peak", "Peak level", -24, 0, -1, "dBFS", { when: { option: "mode", is: ["peak"] } }),
  ]);
  const job = useJob();
  const [report, setReport] = useState<string[]>([]);
  const go = () => {
    setReport([]);
    void job.run(async (task) => {
      const results: Result[] = [];
      const lines: string[] = [];
      for (const [i, { file }] of files.files.entries()) {
        task.progress(i / files.files.length, `Measuring ${file.name}`);
        const sound = await decode(file);
        const mode = settings.mode as "peak" | "loudness";
        const made = normalize(sound, mode, Number(mode === "peak" ? settings.peak : settings.lufs));
        lines.push(
          `${file.name}: ${db(made.before.lufs)} LUFS and peak ${db(made.before.peak)} dBFS before, ${db(made.after.lufs)} LUFS and peak ${db(made.after.peak)} dBFS after (${made.applied >= 0 ? "+" : ""}${made.applied.toFixed(1)} dB)${made.limited ? ". Held back so that the peak stays under -1 dBFS" : ""}`,
        );
        results.push({ name: `${stem(file.name)}-normalized.wav`, blob: wavBlob(made.sound, 24) });
      }
      setReport(lines);
      return results;
    });
  };
  return (
    <Screen files={files}>
      <FileBar
        files={files}
        label={files.files.length ? "Add files" : "Choose sound files"}
        note={files.files.length ? `${files.files.length} files` : undefined}
      />
      <OrderList files={files} />
      {panel}
      <p className="caption">Loudness is measured as in ITU-R BS.1770. Only the level changes, with no compression. Results are 24-bit WAV.</p>
      <div className="row">
        <Button variant="primary" icon={Activity} disabled={job.busy || !files.files.length} onClick={go}>
          Normalize
        </Button>
      </div>
      {report.length > 0 && !job.busy && (
        <ul className="view-list" aria-label="Before and after">
          {report.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      <JobPanel job={job} />
    </Screen>
  );
}
