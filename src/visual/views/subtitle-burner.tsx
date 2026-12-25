"use client";
import { Captions } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { parseCues, type Cue } from "@/visual/lib/media/cues";
import type { ViewProps } from ".";
import { choice, FileBar, JobPanel, Problem, range, Screen, useFiles, useJob, useSettings, type Picked } from "./media/kit";
import { render, stem } from "./media/media";
import { chosenFormat, formatSetting, qualitySetting, REAL_TIME, sourceSize, videoBits, type Meta } from "./media/video";

const FONTS: Record<string, string> = {
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "Consolas, monospace",
};

function drawCues(context: CanvasRenderingContext2D, cues: Cue[], time: number, s: Record<string, unknown>) {
  const { width, height } = context.canvas;
  const size = (height * Number(s.size)) / 100;
  context.font = `bold ${size}px ${FONTS[String(s.font)]}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const lines: string[] = [];
  for (const cue of cues.filter((c) => time >= c.from && time < c.to))
    for (const line of cue.text.split("\n")) {
      // Long lines are wrapped to fit nine tenths of the picture.
      let current = "";
      for (const word of line.split(/\s+/)) {
        if (current && context.measureText(`${current} ${word}`).width > width * 0.9) {
          lines.push(current);
          current = word;
        } else current = current ? `${current} ${word}` : word;
      }
      if (current) lines.push(current);
    }
  const leading = size * 1.25;
  const block = lines.length * leading;
  const margin = height * 0.05;
  const top = s.position === "top" ? margin : s.position === "middle" ? (height - block) / 2 : height - margin - block;
  lines.forEach((line, i) => {
    const y = top + leading * (i + 0.5);
    if (s.back === "box") {
      const w = context.measureText(line).width + size * 0.6;
      context.fillStyle = "rgba(0, 0, 0, 0.65)";
      context.fillRect((width - w) / 2, y - leading / 2, w, leading);
    } else {
      context.lineJoin = "round";
      context.lineWidth = size * 0.16;
      context.strokeStyle = "#000";
      context.strokeText(line, width / 2, y, width * 0.98);
    }
    context.fillStyle = String(s.color);
    context.fillText(line, width / 2, y, width * 0.98);
  });
}

function Burn({ video: file, subtitles }: { video: Picked; subtitles: Picked }) {
  const [settings, panel] = useSettings([
    choice("font", "Font", [
      ["sans", "Sans"],
      ["serif", "Serif"],
      ["mono", "Mono"],
    ]),
    range("size", "Text size", 2, 15, 5, "% of height"),
    choice("position", "Position", [
      ["bottom", "Bottom"],
      ["middle", "Middle"],
      ["top", "Top"],
    ]),
    { id: "color", label: "Text color", type: "color", default: "#ffffff" },
    choice("back", "Behind the text", [
      ["outline", "Outline"],
      ["box", "Dark box"],
    ]),
    qualitySetting(),
    formatSetting(),
  ]);
  const player = useRef<HTMLVideoElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [cues, setCues] = useState<Cue[] | null>(null);
  const job = useJob();
  useEffect(() => {
    void subtitles.file.text().then((text) => setCues(parseCues(text)));
  }, [subtitles]);
  const paint = () => {
    const video = player.current;
    const context = preview.current?.getContext("2d");
    if (!video || !context || !cues) return;
    context.drawImage(video, 0, 0, context.canvas.width, context.canvas.height);
    drawCues(context, cues, video.currentTime, settings);
  };
  useEffect(paint);
  const read = () => {
    const video = player.current!;
    if (Number.isFinite(video.duration)) setMeta({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
    else video.currentTime = 1e7;
  };
  // The first cue is shown at once, so that the look can be judged.
  const first = () => {
    if (cues?.[0] && player.current && player.current.currentTime === 0) player.current.currentTime = cues[0].from + 0.01;
  };
  const go = () =>
    job.run(async (task) => {
      const size = sourceSize(meta!);
      const format = chosenFormat(settings.format);
      const blob = await render(
        {
          clips: [{ url: file.url, from: 0, to: meta!.duration }],
          ...size,
          fps: 30,
          draw: (context, video, time) => {
            context.drawImage(video, 0, 0, size.width, size.height);
            drawCues(context, cues!, time, settings);
          },
          format,
          videoBits: videoBits(size.width, size.height, 30, settings.quality),
        },
        task,
      );
      return [{ name: `${stem(file.file.name)}-subtitled.${format.extension}`, blob }];
    });
  const size = meta && sourceSize(meta);
  return (
    <>
      <video
        ref={player}
        className="media-shot"
        src={file.url}
        controls
        playsInline
        preload="auto"
        aria-label={file.file.name}
        onLoadedMetadata={read}
        onDurationChange={read}
        onLoadedData={first}
        onSeeked={paint}
        onTimeUpdate={paint}
      />
      {cues && !cues.length && (
        <Problem
          message="No subtitles were found in the file."
          fix="Use an SRT or WebVTT file with time lines such as 00:00:01,000 --> 00:00:03,000."
        />
      )}
      {size && cues && cues.length > 0 && (
        <>
          <p className="caption">{cues.length} subtitles. The picture below is the player&apos;s current moment with the subtitles drawn on it.</p>
          <canvas ref={preview} className="media-shot" width={size.width} height={size.height} role="img" aria-label="Preview with subtitles" />
          {panel}
          <p className="caption">{REAL_TIME}</p>
          <div className="row">
            <Button variant="primary" icon={Captions} disabled={job.busy} onClick={go}>
              Burn in subtitles
            </Button>
          </div>
          <JobPanel job={job} />
        </>
      )}
    </>
  );
}

export default function SubtitleBurnerView({ onBench }: ViewProps) {
  const files = useFiles("subtitle-burner", "video/*,.mkv,.mov,.m4v,.srt,.vtt", true, onBench);
  const isText = (f: Picked) => /\.(srt|vtt)$/i.test(f.file.name);
  const video = files.files.filter((f) => !isText(f)).at(-1);
  const subtitles = files.files.filter(isText).at(-1);
  return (
    <Screen files={files}>
      <FileBar
        files={files}
        label="Choose video and subtitles"
        note={[video?.file.name ?? "No video yet", subtitles?.file.name ?? "no subtitle file yet (SRT or VTT)"].join(", ")}
      />
      {video && subtitles && <Burn key={`${video.id}-${subtitles.id}`} video={video} subtitles={subtitles} />}
    </Screen>
  );
}
