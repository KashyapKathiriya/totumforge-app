import type { RunTool } from "../../core/contract";
import { count, recordOutput } from "../../core/text";

const SPEAKING_SPEED = 130;

// Uses the browser's own rules, so Chinese, Japanese and Thai are counted too.
const segments = (text: string, granularity: "word" | "sentence") => [...new Intl.Segmenter("en", { granularity }).segment(text)];

function countWords(text: string): number {
  // The segmenter splits "well-made" in two. People count it as one word.
  const joined = text.replace(/(?<=[\p{L}\p{N}])[-‐‑](?=[\p{L}\p{N}])/gu, "");
  return segments(joined, "word").filter((part) => part.isWordLike).length;
}

const duration = (words: number, perMinute: number) => {
  const seconds = Math.round((words / perMinute) * 60);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

export const run: RunTool = ({ text: input }, options) => {
  const text = String(input);
  const words = countWords(text);
  const characters = [...new Intl.Segmenter("en").segment(text)];
  const number = (n: number) => n.toLocaleString("en");
  return recordOutput(
    [
      ["Words", number(words)],
      ["Characters", number(characters.length)],
      ["Without spaces", number(characters.filter((c) => c.segment.trim()).length)],
      ["Sentences", number(segments(text, "sentence").filter((part) => /[\p{L}\p{N}]/u.test(part.segment)).length)],
      ["Paragraphs", number(text.split(/\n\s*\n/).filter((part) => part.trim()).length)],
      ["Lines", number(text ? text.split("\n").length : 0)],
      ["Reading time", duration(words, Number(options.speed))],
      ["Speaking time", duration(words, SPEAKING_SPEED)],
    ],
    [count(words, "word")],
  );
};
