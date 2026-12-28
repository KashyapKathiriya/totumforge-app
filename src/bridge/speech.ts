import { ToolError, type FileItem } from "@/engine/core/contract";

const RATE = 16000;

/** 16-bit mono WAV. */
function wav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Blob([view], { type: "audio/wav" });
}

/** The sound of each file as speech recognition reads it: one channel, 16,000 samples a second. */
export const toSpeech = (files: FileItem[]) =>
  Promise.all(
    files.map(async (file) => {
      // An offline context resamples to its own rate while decoding.
      const context = new OfflineAudioContext(1, 1, RATE);
      const buffer = await context.decodeAudioData(await file.blob.arrayBuffer()).catch(() => {
        throw new ToolError("unsupported_format", `This browser cannot read sound from ${file.name}.`, {
          fix: "Check that it has sound, or convert it to MP3 or WAV.",
        });
      });
      const mono = new Float32Array(buffer.length);
      for (let c = 0; c < buffer.numberOfChannels; c++)
        buffer.getChannelData(c).forEach((value, i) => (mono[i] += value / buffer.numberOfChannels));
      return { ...file, blob: wav(mono), type: "audio/wav" };
    }),
  );
