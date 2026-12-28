import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "speech-to-text",
  ref: "MED-26",
  name: "Speech to text",
  description: "Transcribe audio and video, or make subtitles",
  category: "media",
  aliases: ["transcribe", "audio to text", "video to text", "subtitle generator", "speech recognition", "voice to text"],
  layout: "files",
  network: "assets",
  asset: { name: "Speech recognition model (Whisper)", size: "about 45 MB", from: "huggingface.co" },
  limits: "A small model: expect mistakes, mostly with noise or several speakers",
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
      id: "language",
      type: "choice",
      label: "Spoken language",
      default: "english",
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
