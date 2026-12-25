/** Saving a sound in the format the user chose. */
import type { Option, OptionValues } from "@/bridge";
import { withChannels, type Sound } from "@/visual/lib/media/dsp";
import { wavBlob, type Depth } from "@/visual/lib/media/wav";
import { choice } from "./kit";
import { audioFormats, decode, encodeCompressed, stem, type Job, type Result } from "./media";

export const SOUND = "audio/*,video/*,.mkv,.mka,.flac,.m4a,.opus,.ogg,.oga,.wav,.mp3,.aac";

export const soundOptions = (): Option[] => [
  choice("format", "Save as", [["wav", "WAV"], ...audioFormats().map((f): [string, string] => [f.value, f.label])]),
  choice(
    "depth",
    "Bits",
    [
      ["16", "16"],
      ["24", "24"],
      ["32", "32 float"],
    ],
    "16",
    { when: { option: "format", is: ["wav"] } },
  ),
  choice(
    "rate",
    "Sample rate",
    [
      ["0", "As it is"],
      ["48000", "48 kHz"],
      ["44100", "44.1 kHz"],
      ["22050", "22.05 kHz"],
      ["16000", "16 kHz"],
    ],
    "0",
    { when: { option: "format", is: ["wav"] } },
  ),
  choice(
    "bitrate",
    "Bit rate",
    [
      ["128000", "128 kbps"],
      ["64000", "64 kbps"],
      ["96000", "96 kbps"],
      ["192000", "192 kbps"],
    ],
    "128000",
    { when: { option: "format", is: audioFormats().map((f) => f.value) } },
  ),
  choice("channels", "Channels", [
    ["0", "As they are"],
    ["1", "Mono"],
    ["2", "Stereo"],
  ]),
];

export async function writeSound(file: File, settings: OptionValues, job: Job): Promise<Result> {
  job.progress(0, `Reading ${file.name}`);
  const compressed = audioFormats().find((f) => f.value === settings.format);
  let sound: Sound = await decode(file, compressed ? 48000 : Number(settings.rate) || undefined);
  if (Number(settings.channels)) sound = withChannels(sound, Number(settings.channels));
  if (!compressed) return { name: `${stem(file.name)}.wav`, blob: wavBlob(sound, Number(settings.depth) as Depth) };
  // Browser encoders take at most two channels.
  if (sound.channels.length > 2) sound = withChannels(sound, 2);
  return { name: `${stem(file.name)}.${compressed.extension}`, blob: await encodeCompressed(sound, compressed, Number(settings.bitrate), job) };
}
