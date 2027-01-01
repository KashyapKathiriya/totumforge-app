import { defineTool } from "../../core/contract";
import { SPOKEN } from "./languages";

export default defineTool({
  slug: "speech-to-text",
  ref: "MED-26",
  name: "Speech to text",
  description: "Transcribe audio and video, or make subtitles",
  category: "media",
  aliases: ["transcribe", "audio to text", "video to text", "subtitle generator", "speech recognition", "voice to text"],
  layout: "files",
  network: "assets",
  asset: { name: "Speech recognition model (TinyASR or Whisper)", size: "about 32 to 45 MB", from: "huggingface.co" },
  limits: "Small models: expect mistakes, mostly with noise, names, numbers or several speakers",
  manual: true,
  inputs: [
    {
      id: "files",
      kind: "files",
      label: "Audio or video",
      hint: "MP3, WAV, M4A, OGG, FLAC, MP4 or WebM",
      accept: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/flac", "audio/mp4", "audio/webm", "video/mp4", "video/webm", "video/quicktime"],
      run: "each",
      // The app turns any of these into the plain sound the model reads.
      decode: "speech",
    },
  ],
  options: [
    {
      id: "engine",
      type: "choice",
      label: "Model",
      hint: "TinyASR adds punctuation and paragraphs. Whisper tiny is the older choice.",
      default: "tinyasr",
      choices: [
        { value: "tinyasr", label: "TinyASR, 75 languages" },
        { value: "whisper", label: "Whisper tiny, 8 languages" },
      ],
    },
    {
      id: "spoken",
      type: "choice",
      label: "Spoken language",
      default: "en",
      when: { option: "engine", is: ["tinyasr"] },
      choices: SPOKEN.map(({ value, label }) => ({ value, label })),
    },
    {
      id: "language",
      type: "choice",
      label: "Whisper language",
      default: "english",
      when: { option: "engine", is: ["whisper"] },
      choices: [
        { value: "english", label: "English" },
        { value: "hindi", label: "Hindi" },
        { value: "spanish", label: "Spanish" },
        { value: "french", label: "French" },
        { value: "german", label: "German" },
        { value: "portuguese", label: "Portuguese" },
        { value: "japanese", label: "Japanese" },
        { value: "chinese", label: "Chinese" },
      ],
    },
    {
      id: "format",
      type: "choice",
      label: "Write",
      default: "text",
      choices: [
        { value: "text", label: "Text" },
        { value: "srt", label: "Subtitles (SRT)" },
      ],
    },
  ],
});
