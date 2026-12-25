import type { OptionValues, Sample } from "../../core/contract";

const srt = "1\n00:00:01,000 --> 00:00:03,000\nHello there.\n\n2\n00:00:04,000 --> 00:00:06,500\n<i>General Kenobi.</i>\n";
const gives = (name: string, subtitles: string, expect: string, options: OptionValues = {}): Sample => ({
  name,
  inputs: { subtitles },
  options,
  expect,
});

const samples: Sample[] = [
  gives("tidy SRT stays as it is", srt, srt),
  gives(
    "shift and convert to WebVTT",
    srt,
    "WEBVTT\n\n00:00:03.500 --> 00:00:05.500\nHello there.\n\n00:00:06.500 --> 00:00:09.000\n<i>General Kenobi.</i>\n",
    { shift: "2.5", format: "vtt" },
  ),
  gives(
    "WebVTT to SRT drops settings and speaker tags",
    "WEBVTT\n\nNOTE made by hand\n\nintro\n00:01.000 --> 00:02.000 line:0\n<v Ana>Fish &amp; chips\n",
    "1\n00:00:01,000 --> 00:00:02,000\nFish & chips\n",
    { format: "srt" },
  ),
  gives("negative shift removes what ends before zero", srt, "1\n00:00:00,000 --> 00:00:02,500\n<i>General Kenobi.</i>\n", { shift: "-4" }),
  gives("two-point sync", srt, "1\n00:00:10,000 --> 00:00:14,000\nHello there.\n\n2\n00:00:16,000 --> 00:00:21,000\n<i>General Kenobi.</i>\n", {
    first: "10",
    last: "00:00:16,000",
  }),
  gives("25 to 23.976 frames a second", "1\n00:16:00,000 --> 00:16:01,000\nLater.\n", "1\n00:16:41,001 --> 00:16:42,044\nLater.\n", {
    rate: "25>23.976",
  }),
  {
    name: "report of overlap and speed",
    inputs: {
      subtitles:
        "1\n00:00:01,000 --> 00:00:04,000\nOne\n\n2\n00:00:03,500 --> 00:00:04,000\nThis line is far too long to be read in half a second of time\n",
    },
    options: { show: "report" },
    expect: (output) => {
      const value = output.kind === "text" ? output.value : "";
      for (const part of ["overlaps an earlier subtitle by 0.500 s", "only 0.500 s", "characters a second", "line of 61"])
        if (!value.includes(part)) throw new Error(`Missing: ${part}\n${value}`);
    },
  },
  { name: "empty", inputs: { subtitles: " " }, error: "invalid_input" },
  { name: "not subtitles", inputs: { subtitles: "hello\nworld" }, error: "invalid_input" },
  { name: "bad time", inputs: { subtitles: "1\n00:00:xx --> 00:00:02,000\nA\n" }, error: "invalid_input" },
];
export default samples;
