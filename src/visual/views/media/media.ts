/** What the media screens need from the browser: decoding, video elements and recording. */
import { durationOf, type Sound } from "@/visual/lib/media/dsp";
import { probe, setWebmDuration } from "@/visual/lib/media/probe";

export interface Result {
  name: string;
  blob: Blob;
}
export interface Job {
  signal: AbortSignal;
  progress: (fraction: number, label?: string) => void;
}
/** A failure with words for the person using the page. */
export class MediaError extends Error {
  constructor(
    message: string,
    readonly fix = "",
  ) {
    super(message);
    this.name = "MediaError";
  }
}

export const stem = (name: string) => name.replace(/\.[^.]+$/, "") || "file";
export const aborted = () => new DOMException("Stopped", "AbortError");
export const clock = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00.0";
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const s = (tenths % 600) / 10;
  return `${Math.floor(tenths / 600)}:${s.toFixed(1).padStart(4, "0")}`;
};

export const MAX_SOUND_BYTES = 500 * 1024 * 1024;

/** Decodes any sound the browser can play, including the sound of a video, at the file's own sample rate. */
export async function decode(blob: Blob, rate?: number): Promise<Sound> {
  if (blob.size > MAX_SOUND_BYTES) throw new MediaError("This file is too large to open at once.", "Use a file under 500 MB.");
  const own = (await probe(blob))?.tracks.find((track) => track.kind === "audio")?.rate;
  const target = Math.min(96000, Math.max(8000, rate ?? own ?? 48000));
  // An offline context resamples to its own rate, so this keeps the rate the file was made with.
  const context = new OfflineAudioContext(1, 1, target);
  let buffer: AudioBuffer;
  try {
    buffer = await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    throw new MediaError(
      "This browser cannot read sound from this file.",
      "It may have no sound, or use a format such as AC-3 that the browser does not play.",
    );
  }
  if (buffer.length * buffer.numberOfChannels > 250_000_000)
    throw new MediaError("This recording is too long to hold in memory.", "Use a shorter file, up to about 40 minutes of stereo.");
  return { rate: buffer.sampleRate, channels: Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).slice()) };
}

export function toAudioBuffer(context: BaseAudioContext, sound: Sound): AudioBuffer {
  const buffer = context.createBuffer(sound.channels.length, Math.max(1, sound.channels[0].length), sound.rate);
  sound.channels.forEach((data, i) => buffer.getChannelData(i).set(data));
  return buffer;
}

/** Plays part of a sound. Returns the way to stop it. */
export function play(sound: Sound, from = 0, to = durationOf(sound), onEnd?: () => void) {
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = toAudioBuffer(context, sound);
  source.connect(context.destination);
  source.start(0, from, Math.max(0.01, to - from));
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    source.onended = null;
    void context.close();
    onEnd?.();
  };
  source.onended = stop;
  return stop;
}

/* ---------- Video elements ---------- */

export const once = (target: EventTarget, name: string, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      target.removeEventListener(name, ok);
      target.removeEventListener("error", failed);
      signal?.removeEventListener("abort", stop);
      if (error) reject(error);
      else resolve();
    };
    const ok = () => finish();
    const failed = () =>
      finish(new MediaError("This browser cannot play this file.", "Use MP4 (H.264) or WebM. MKV, AVI and some MOV files do not play in browsers."));
    const stop = () => finish(aborted());
    target.addEventListener(name, ok);
    target.addEventListener("error", failed);
    signal?.addEventListener("abort", stop);
    if (signal?.aborted) stop();
  });

export async function loadVideo(url: string, video = document.createElement("video")): Promise<HTMLVideoElement> {
  video.preload = "auto";
  video.playsInline = true;
  const loaded = once(video, "loadeddata");
  video.src = url;
  await loaded;
  // Recordings often carry no length. Seeking far past the end makes the browser work it out.
  if (!Number.isFinite(video.duration)) {
    const known = once(video, "seeked");
    video.currentTime = 1e7;
    await known;
    await seek(video, 0);
  }
  return video;
}

export async function seek(video: HTMLVideoElement, time: number, signal?: AbortSignal) {
  const target = Math.min(Math.max(0, time), Number.isFinite(video.duration) ? video.duration : time);
  if (Math.abs(video.currentTime - target) < 1e-4 && video.readyState >= 2) return;
  const done = once(video, "seeked", signal);
  video.currentTime = target;
  await done;
}

export const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export const canvasBlob = (canvas: HTMLCanvasElement, type = "image/png", quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new MediaError("The picture could not be made.", "Choose a smaller size."))),
      type,
      quality,
    ),
  );

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: false });
  if (!context) throw new MediaError("The picture is too large for this browser.", "Choose a smaller size.");
  return { canvas, context };
}

/* ---------- Recording ---------- */

export interface Format {
  value: string;
  label: string;
  mime: string;
  extension: string;
}
const VIDEO_FORMATS: Format[] = [
  { value: "webm", label: "WebM (VP9)", mime: "video/webm;codecs=vp9,opus", extension: "webm" },
  { value: "webm8", label: "WebM (VP8)", mime: "video/webm;codecs=vp8,opus", extension: "webm" },
  { value: "mp4", label: "MP4 (H.264)", mime: "video/mp4;codecs=avc1.640028,mp4a.40.2", extension: "mp4" },
  { value: "mp4-av", label: "MP4", mime: "video/mp4", extension: "mp4" },
];
const AUDIO_FORMATS: Format[] = [
  { value: "opus", label: "Opus (WebM)", mime: "audio/webm;codecs=opus", extension: "webm" },
  { value: "ogg", label: "Opus (Ogg)", mime: "audio/ogg;codecs=opus", extension: "ogg" },
  { value: "m4a", label: "AAC (M4A)", mime: "audio/mp4;codecs=mp4a.40.2", extension: "m4a" },
];
const supported = (list: Format[]) => (typeof MediaRecorder === "undefined" ? [] : list.filter((f) => MediaRecorder.isTypeSupported(f.mime)));
/** What this browser can record. */
export const videoFormats = () => supported(VIDEO_FORMATS).filter((f, i, all) => f.value !== "mp4-av" || !all.some((o) => o.value === "mp4"));
export const audioFormats = () => supported(AUDIO_FORMATS);

/** A recorder that gathers its file and counts the time it was running. */
export function recorder(stream: MediaStream, format: Format | undefined, bits: { video?: number; audio?: number } = {}) {
  if (!format)
    throw new MediaError("This browser cannot record in any format this tool knows.", "Use a current version of Chrome, Edge, Firefox or Safari.");
  const media = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: bits.video, audioBitsPerSecond: bits.audio });
  const chunks: Blob[] = [];
  let since = 0;
  let total = 0;
  const count = () => {
    if (since) total += performance.now() - since;
    since = 0;
  };
  media.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  return {
    media,
    format,
    time: () => total + (since ? performance.now() - since : 0),
    start() {
      media.start(1000);
      since = performance.now();
    },
    pause() {
      if (media.state !== "recording") return;
      media.pause();
      count();
    },
    resume() {
      if (media.state !== "paused") return;
      media.resume();
      since = performance.now();
    },
    async stop(): Promise<Blob> {
      count();
      if (media.state !== "inactive") {
        const stopped = new Promise((resolve) => (media.onstop = resolve));
        media.stop();
        await stopped;
      }
      const type = format.mime.split(";")[0];
      const blob = new Blob(chunks, { type });
      if (!type.endsWith("webm") || blob.size > 1.5e9) return blob;
      return new Blob(setWebmDuration(new Uint8Array(await blob.arrayBuffer()), total), { type });
    },
  };
}

/** Sends a sound through a recorder, which takes as long as the sound lasts. */
export async function encodeCompressed(sound: Sound, format: Format, bits: number, job: Job): Promise<Blob> {
  const context = new AudioContext({ sampleRate: 48000 });
  try {
    const out = context.createMediaStreamDestination();
    out.channelCount = Math.min(2, sound.channels.length);
    const source = context.createBufferSource();
    source.buffer = toAudioBuffer(context, sound);
    source.connect(out);
    await context.resume();
    const tape = recorder(out.stream, format, { audio: bits });
    const ended = once(source, "ended", job.signal);
    tape.start();
    const started = context.currentTime;
    source.start();
    const timer = setInterval(() => job.progress((context.currentTime - started) / durationOf(sound), "Recording in real time"), 200);
    try {
      await ended;
      await new Promise((resolve) => setTimeout(resolve, 150));
    } finally {
      clearInterval(timer);
      if (job.signal.aborted) void tape.stop();
    }
    return await tape.stop();
  } finally {
    void context.close();
  }
}

export interface Clip {
  url: string;
  from: number;
  to: number;
}
export interface RenderPlan {
  clips: Clip[];
  width: number;
  height: number;
  fps: number;
  /** Draws one frame. `time` is the time in the source. */
  draw: (context: CanvasRenderingContext2D, video: HTMLVideoElement, time: number) => void;
  speed?: number;
  keepPitch?: boolean;
  /** Level of the video's own sound. 0 leaves it out. */
  level?: number;
  /** A second sound mixed under or instead of the first. */
  extra?: { sound: Sound; level: number; loop: boolean };
  format: Format | undefined;
  videoBits: number;
}

/**
 * Plays the clips, draws each frame on a canvas and records canvas and sound together.
 * It runs in real time. A hidden tab draws nothing, so the work pauses until the tab is shown again.
 */
export async function render(plan: RenderPlan, job: Job): Promise<Blob> {
  const { canvas, context } = makeCanvas(plan.width, plan.height);
  const audio = new AudioContext();
  const video = document.createElement("video");
  const speed = plan.speed ?? 1;
  const total = plan.clips.reduce((sum, clip) => sum + (clip.to - clip.from), 0);
  let tape: ReturnType<typeof recorder> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  let playing = false;
  const visibility = () => {
    if (!playing) return;
    if (document.hidden) {
      video.pause();
      tape?.pause();
      void audio.suspend();
    } else {
      void audio.resume();
      void video.play().then(() => tape?.resume());
    }
  };
  document.addEventListener("visibilitychange", visibility);
  try {
    await audio.resume();
    const out = audio.createMediaStreamDestination();
    const level = plan.level ?? 1;
    // Routed through the graph, the video is never heard from the speakers.
    const own = audio.createGain();
    own.gain.value = level;
    audio.createMediaElementSource(video).connect(own).connect(out);
    let extra: AudioBufferSourceNode | undefined;
    if (plan.extra) {
      extra = audio.createBufferSource();
      extra.buffer = toAudioBuffer(audio, plan.extra.sound);
      extra.loop = plan.extra.loop;
      const mix = audio.createGain();
      mix.gain.value = plan.extra.level;
      extra.connect(mix).connect(out);
    }
    const stream = canvas.captureStream(plan.fps);
    if (level > 0 || plan.extra) stream.addTrack(out.stream.getAudioTracks()[0]);
    tape = recorder(stream, plan.format, { video: plan.videoBits, audio: 128_000 });
    let done = 0;
    for (const [i, clip] of plan.clips.entries()) {
      await loadVideo(clip.url, video);
      video.defaultPlaybackRate = speed;
      video.playbackRate = speed;
      video.preservesPitch = plan.keepPitch ?? true;
      await seek(video, clip.from, job.signal);
      plan.draw(context, video, video.currentTime);
      if (job.signal.aborted) throw aborted();
      await video.play();
      if (tape.media.state === "inactive") {
        tape.start();
        extra?.start();
      } else tape.resume();
      playing = true;
      visibility();
      await new Promise<void>((resolve, reject) => {
        const stop = () => reject(aborted());
        job.signal.addEventListener("abort", stop, { once: true });
        const failed = () => reject(new MediaError("Playback failed part way through.", "The file may be damaged."));
        video.addEventListener("error", failed, { once: true });
        interval = setInterval(
          () => {
            if (document.hidden) return job.progress((done + video.currentTime - clip.from) / total, "Paused while the tab is hidden");
            const time = video.currentTime;
            const over = video.ended || time >= clip.to;
            if (!over) plan.draw(context, video, time);
            job.progress(
              (done + time - clip.from) / total,
              plan.clips.length > 1 ? `Clip ${i + 1} of ${plan.clips.length}` : "Recording in real time",
            );
            if (!over) return;
            job.signal.removeEventListener("abort", stop);
            video.removeEventListener("error", failed);
            resolve();
          },
          Math.max(4, 1000 / plan.fps),
        );
      });
      clearInterval(interval);
      playing = false;
      video.pause();
      tape.pause();
      done += clip.to - clip.from;
    }
    return await tape.stop();
  } finally {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", visibility);
    if (tape && tape.media.state !== "inactive") void tape.stop();
    video.pause();
    video.removeAttribute("src");
    video.load();
    void audio.close();
  }
}
