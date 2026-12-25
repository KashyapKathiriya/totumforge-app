import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "subtitle-editor",
  ref: "MED-20",
  name: "Subtitle editor",
  description: "Shift, retime, check and convert SRT and VTT",
  category: "media",
  aliases: ["srt", "vtt", "captions", "subtitle sync", "srt to vtt"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "subtitles",
      kind: "text",
      label: "Subtitles",
      placeholder: "Paste an SRT or WebVTT file",
      sample:
        "1\n00:00:01,000 --> 00:00:03,200\nDid you lock the door?\n\n2\n00:00:03,000 --> 00:00:05,400\nI thought you had the key.\n\n3\n00:00:06,000 --> 00:00:08,000\n<i>A long pause.</i>\n",
      format: "code",
    },
  ],
  options: [
    {
      id: "format",
      type: "choice",
      label: "Save as",
      default: "same",
      choices: [
        { value: "same", label: "Same" },
        { value: "srt", label: "SRT" },
        { value: "vtt", label: "WebVTT" },
      ],
    },
    { id: "shift", type: "text", label: "Shift by, seconds", default: "", placeholder: "2.5 or -1.2" },
    {
      id: "show",
      type: "choice",
      label: "Show",
      default: "subtitles",
      choices: [
        { value: "subtitles", label: "Subtitles" },
        { value: "report", label: "Problems" },
      ],
    },
    { id: "first", type: "text", label: "First subtitle starts at", default: "", placeholder: "00:00:12,400", advanced: true },
    {
      id: "last",
      type: "text",
      label: "Last subtitle starts at",
      default: "",
      placeholder: "01:31:05,000",
      hint: "With both, the times between are stretched to fit.",
      advanced: true,
    },
    {
      id: "rate",
      type: "choice",
      label: "Frame rate fix",
      default: "none",
      advanced: true,
      choices: [
        { value: "none", label: "None" },
        { value: "23.976>25", label: "23.976 to 25" },
        { value: "25>23.976", label: "25 to 23.976" },
        { value: "24>25", label: "24 to 25" },
        { value: "25>24", label: "25 to 24" },
        { value: "23.976>24", label: "23.976 to 24" },
        { value: "24>23.976", label: "24 to 23.976" },
      ],
    },
    { id: "sort", type: "switch", label: "Put in time order", default: false, advanced: true },
    { id: "cps", type: "range", label: "Reading speed limit", default: 20, min: 10, max: 40, unit: "per s", advanced: true },
    { id: "width", type: "range", label: "Line length limit", default: 42, min: 20, max: 80, advanced: true },
  ],
});
