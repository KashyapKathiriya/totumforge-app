import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const WORDS = (
  "ad adipiscing aliqua aliquip amet anim aute cillum commodo consectetur consequat culpa cupidatat deserunt do dolor dolore duis ea " +
  "eiusmod elit enim esse est et eu ex excepteur exercitation fugiat id in incididunt ipsum irure labore laboris laborum lorem magna " +
  "minim mollit nisi non nostrud nulla occaecat officia pariatur proident qui quis reprehenderit sed sint sit sunt tempor ullamco ut " +
  "velit veniam voluptate"
).split(" ");
const OPENING = ["lorem", "ipsum", "dolor", "sit", "amet"];

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));
const word = () => WORDS[between(0, WORDS.length - 1)];
const several = (n: number) => Array.from({ length: n }, word);
const sentence = (words: string[]) => `${words[0][0].toUpperCase()}${words.join(" ").slice(1)}.`;

export const run: RunTool = (_, options) => {
  const total = Number(options.count);
  const opens = (i: number, rest: number) => (options.classic && i === 0 ? [...OPENING, ...several(rest)] : several(OPENING.length + rest));
  const line = (i: number) => sentence(opens(i, between(3, 9)));

  const prose = (text: string, fact: string) => ({ ...textOutput(text, [fact]), wrap: true });
  if (options.unit === "words") {
    const words = [...(options.classic ? OPENING : []), ...several(total)].slice(0, total);
    return prose(words.join(" "), count(total, "word"));
  }
  if (options.unit === "sentences") return prose(Array.from({ length: total }, (_, i) => line(i)).join(" "), count(total, "sentence"));
  if (options.unit === "list") {
    const items = Array.from({ length: total }, (_, i) => sentence(opens(i, between(0, 3))).slice(0, -1));
    const text = options.html ? `<ul>\n${items.map((item) => `  <li>${item}</li>`).join("\n")}\n</ul>` : items.map((item) => `- ${item}`).join("\n");
    return textOutput(text, [count(total, "item")]);
  }
  const paragraphs = Array.from({ length: total }, (_, i) => Array.from({ length: between(3, 6) }, (_, j) => line(i + j)).join(" "));
  const text = options.html ? paragraphs.map((p) => `<p>${p}</p>`).join("\n") : paragraphs.join("\n\n");
  return { ...textOutput(text, [count(total, "paragraph")]), wrap: true };
};
