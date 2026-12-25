"use client";
/** What the video screens share: opening one video, choosing a stretch of it and the output settings. */
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/visual/components/controls";
import type { ViewProps } from "..";
import { choice, FileBar, Problem, Screen, Seconds, useFiles, type Picked } from "./kit";
import { clock, even, videoFormats } from "./media";

export const VIDEO = "video/*,.mkv,.mov,.m4v";

export interface Meta {
  duration: number;
  width: number;
  height: number;
}
export interface VideoProps {
  file: Picked;
  meta: Meta;
  playerRef: RefObject<HTMLVideoElement | null>;
}

function Opened({ file, children }: { file: Picked; children: (props: VideoProps) => ReactNode }) {
  const playerRef = useRef<HTMLVideoElement>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [failed, setFailed] = useState(false);
  const read = () => {
    const video = playerRef.current!;
    // A recording with no length in its header gets one after a seek far past the end.
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e7;
      return;
    }
    if (!meta && video.currentTime > video.duration - 0.01) video.currentTime = 0;
    setMeta({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
  };
  return (
    <>
      <video
        ref={playerRef}
        className="media-shot"
        src={file.url}
        controls
        playsInline
        preload="auto"
        aria-label={file.file.name}
        onLoadedMetadata={read}
        onDurationChange={read}
        onError={() => setFailed(true)}
      />
      {failed && (
        <Problem message="This browser cannot play this file." fix="Use MP4 (H.264) or WebM. MKV, AVI and some MOV files do not play in browsers." />
      )}
      {meta && !failed && (
        <>
          <p className="caption">
            {meta.width} × {meta.height}, {clock(meta.duration)}
          </p>
          {children({ file, meta, playerRef })}
        </>
      )}
    </>
  );
}

/** A screen that works on one video. The body starts afresh for each new file. */
export function OneVideo({ slug, onBench, children }: ViewProps & { slug: string; children: (props: VideoProps) => ReactNode }) {
  const files = useFiles(slug, VIDEO, false, onBench);
  const file = files.files[0];
  return (
    <Screen files={files}>
      <FileBar files={files} label={file ? "Choose another video" : "Choose a video"} />
      {file && (
        <Opened key={file.id} file={file}>
          {children}
        </Opened>
      )}
    </Screen>
  );
}

export interface Stretch {
  from: number;
  to: number;
}
/** Start and end of the part to use, typed or taken from the player. */
export function StretchPicker({
  value,
  onChange,
  meta,
  playerRef,
  steps,
}: {
  value: Stretch;
  onChange: (value: Stretch) => void;
  meta: Meta;
  playerRef: VideoProps["playerRef"];
  steps?: boolean;
}) {
  const now = () => playerRef.current?.currentTime ?? 0;
  const step = (by: number) => {
    const video = playerRef.current!;
    video.pause();
    video.currentTime = Math.min(meta.duration, Math.max(0, video.currentTime + by));
  };
  return (
    <>
      <div className="media-settings">
        <Seconds
          label="Start, seconds"
          value={value.from}
          max={meta.duration}
          onChange={(from) => onChange({ from, to: Math.max(from, value.to) })}
        />
        <Seconds label="End, seconds" value={value.to} max={meta.duration} onChange={(to) => onChange({ from: Math.min(value.from, to), to })} />
      </div>
      <div className="row wrap">
        <Button onClick={() => onChange({ from: now(), to: Math.max(now(), value.to) })}>Start here</Button>
        <Button onClick={() => onChange({ from: Math.min(value.from, now()), to: now() })}>End here</Button>
        {steps && (
          <>
            <Button onClick={() => step(-1 / 30)}>Back one frame</Button>
            <Button onClick={() => step(1 / 30)}>On one frame</Button>
          </>
        )}
        <span className="caption">{clock(value.to - value.from)} selected</span>
      </div>
    </>
  );
}

export const formatSetting = () => {
  const list = videoFormats();
  return choice("format", "Save as", list.length ? list.map((f) => [f.value, f.label]) : [["webm", "WebM"]]);
};
export const qualitySetting = () =>
  choice("quality", "Quality", [
    ["high", "High"],
    ["medium", "Medium"],
    ["low", "Small"],
  ]);
export const chosenFormat = (value: unknown) => videoFormats().find((f) => f.value === value) ?? videoFormats()[0];
/** A bit rate that suits the picture size and frame rate. */
export const videoBits = (width: number, height: number, fps: number, quality: unknown) =>
  Math.round(Math.min(40e6, Math.max(200e3, width * height * fps * ({ high: 0.18, medium: 0.1, low: 0.05 }[String(quality)] ?? 0.1))));
export const sourceSize = (meta: Meta) => ({ width: even(meta.width), height: even(meta.height) });
export const drawFull = (width: number, height: number) => (context: CanvasRenderingContext2D, video: HTMLVideoElement) =>
  context.drawImage(video, 0, 0, width, height);
export const REAL_TIME = "The video is played through once and recorded again, so this takes as long as the result lasts. Keep this tab in front.";
