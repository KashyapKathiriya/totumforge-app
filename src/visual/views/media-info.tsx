"use client";
import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { formatBytes } from "@/bridge";
import { Button } from "@/visual/components/controls";
import { probe, type Track } from "@/visual/lib/media/probe";
import { copyText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Problem, Screen, useFiles, type Picked } from "./media/kit";
import { clock } from "./media/media";

type Rows = [string, string][];

const describe = (t: Track) =>
  [
    t.codec,
    t.width && t.height && `${t.width} × ${t.height}`,
    t.fps && `${t.fps} frames a second`,
    t.rate && `${t.rate.toLocaleString("en")} Hz`,
    t.channels && (t.channels === 1 ? "mono" : t.channels === 2 ? "stereo" : `${t.channels} channels`),
    t.bits && `${t.bits}-bit`,
    t.language,
  ]
    .filter(Boolean)
    .join(", ");

/** How long the browser says the file is, or nothing when it cannot play it. */
const browserDuration = (url: string) =>
  new Promise<number | undefined>((resolve) => {
    const media = document.createElement("video");
    media.preload = "metadata";
    media.onloadedmetadata = () => resolve(Number.isFinite(media.duration) ? media.duration : undefined);
    media.onerror = () => resolve(undefined);
    media.src = url;
  });

async function read({ file, url }: Picked): Promise<Rows> {
  const facts = await probe(file);
  const duration = facts?.duration ?? (await browserDuration(url));
  if (!facts && duration === undefined) throw new Error("unknown");
  const rows: Rows = [
    ["File", file.name],
    ["Size", `${formatBytes(file.size)} (${file.size.toLocaleString("en")} bytes)`],
    ["Container", facts?.container ?? (file.type || "Not recognized")],
  ];
  if (duration) {
    rows.push(["Duration", `${clock(duration)} (${duration.toFixed(3)} s)`]);
    rows.push(["Overall bit rate", `${Math.round((file.size * 8) / duration / 1000).toLocaleString("en")} kbps`]);
  }
  const count: Record<string, number> = {};
  for (const track of facts?.tracks ?? []) {
    const name = { video: "Video", audio: "Audio", text: "Subtitles", other: "Other track" }[track.kind];
    count[name] = (count[name] ?? 0) + 1;
    rows.push([count[name] > 1 ? `${name} ${count[name]}` : name, describe(track)]);
  }
  return rows;
}

function Info({ file }: { file: Picked }) {
  const [rows, setRows] = useState<Rows | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    read(file).then(setRows, () => setFailed(true));
  }, [file]);
  if (failed)
    return (
      <Problem message="This file is not a video or sound file that can be read." fix="Choose an MP4, MOV, WebM, MKV, MP3, WAV, FLAC or Ogg file." />
    );
  if (!rows)
    return (
      <p className="caption" role="status">
        Reading
      </p>
    );
  return (
    <>
      <dl className="view-facts">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="row">
        <Button icon={Copy} onClick={() => void copyText(rows.map(([a, b]) => `${a}: ${b}`).join("\n"))}>
          Copy
        </Button>
      </div>
    </>
  );
}

export default function MediaInfoView({ onBench }: ViewProps) {
  const files = useFiles("media-info", "audio/*,video/*,.mkv,.mka,.flac,.m4a,.mov,.opus,.ogg,.mp3,.wav", false, onBench);
  const file = files.files[0];
  return (
    <Screen files={files}>
      <FileBar files={files} label={file ? "Choose another file" : "Choose a video or sound file"} />
      {file && <Info key={file.id} file={file} />}
    </Screen>
  );
}
