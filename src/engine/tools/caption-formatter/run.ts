import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

interface Platform {
  name: string;
  limit: number;
  /** How the platform measures a piece of text. */
  size?: (text: string) => number;
  tags?: number;
}

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const graphemes = (text: string) => Array.from(segmenter.segment(text), (part) => part.segment);
/** What a reader sees as characters. */
const visible = (text: string) => graphemes(text).length;
const LINK = /https?:\/\/[^\s]*[^\s.,;:!?'")\]}]/g;
/** Every link counts as 23, whatever its length. */
const withLinks = (text: string, size: (rest: string) => number) => {
  const links = text.match(LINK)?.length ?? 0;
  return size(links ? text.replace(LINK, "") : text) + links * 23;
};
/** X counts emoji and most scripts outside Europe twice. */
const weighted = (text: string) => {
  let total = 0;
  for (const part of graphemes(text.normalize("NFC"))) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(part)) total += 2;
    else
      for (const char of part) {
        const code = char.codePointAt(0)!;
        const light = code <= 4351 || (code >= 8192 && code <= 8205) || (code >= 8208 && code <= 8223) || (code >= 8242 && code <= 8247);
        total += light ? 1 : 2;
      }
  }
  return total;
};

const PLATFORMS: Record<string, Platform> = {
  x: { name: "X", limit: 280, size: (text) => withLinks(text, weighted) },
  threads: { name: "Threads", limit: 500 },
  bluesky: { name: "Bluesky", limit: 300 },
  mastodon: { name: "Mastodon", limit: 500, size: (text) => withLinks(text, visible) },
  instagram: { name: "Instagram", limit: 2200, tags: 5 },
  linkedin: { name: "LinkedIn", limit: 3000 },
  tiktok: { name: "TikTok", limit: 4000 },
};

/** Packs words into posts, and would rather end a post at the end of a sentence or line. */
function split(text: string, limit: number, size: (text: string) => number): string[] {
  const words: { gap: string; word: string; length: number }[] = [];
  for (const [, gap, word] of text.matchAll(/(\s*)(\S+)/g)) {
    const length = size(word);
    if (length <= limit) words.push({ gap, word, length });
    else {
      // A single word that is too long is cut.
      let piece = "";
      let used = 0;
      let first = true;
      for (const part of graphemes(word)) {
        const more = size(part);
        if (used + more > limit && piece) {
          words.push({ gap: first ? gap : "", word: piece, length: used });
          first = false;
          piece = "";
          used = 0;
        }
        piece += part;
        used += more;
      }
      words.push({ gap: first ? gap : "", word: piece, length: used });
    }
  }
  const posts: string[] = [];
  let start = 0;
  while (start < words.length) {
    let used = 0;
    let end = start;
    let good = 0;
    for (; end < words.length; end++) {
      const next = used + words[end].length + (end > start ? size(words[end].gap) : 0);
      if (next > limit) break;
      used = next;
      const after = words[end + 1];
      if (after && used >= limit / 2 && (after.gap.includes("\n") || /[.!?…。！？]["')\]”’]*$/.test(words[end].word))) good = end + 1;
    }
    end = Math.max(end, start + 1);
    if (end < words.length && good) end = good;
    posts.push(
      words
        .slice(start, end)
        .map((w, i) => (i ? w.gap : "") + w.word)
        .join(""),
    );
    start = end;
  }
  return posts;
}

function readTags(text: string) {
  const seen = new Map<string, string>();
  for (const raw of text.split(/[\s,#]+/)) {
    const tag = raw.replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
    // A tag of digits alone is not a tag anywhere.
    if (tag && !/^\p{N}+$/u.test(tag) && !seen.has(tag.toLowerCase())) seen.set(tag.toLowerCase(), `#${tag}`);
  }
  return [...seen.values()];
}

export const run: RunTool = (inputs, options) => {
  let text = String(inputs.caption ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const tags = readTags(String(inputs.hashtags ?? ""));
  if (!text && !tags.length) throw new ToolError("invalid_input", "There is no caption yet.", { fix: "Type or paste the text of your post." });
  if (text.length > 50_000 || tags.length > 200)
    throw new ToolError("too_large", "That is too long for a caption or a thread.", { fix: "Use at most 50,000 characters and 200 hashtags." });

  const custom = options.platform === "custom";
  const platform: Platform = custom ? { name: "Your limit", limit: Number(options.limit) } : PLATFORMS[String(options.platform)];
  const size = platform.size ?? visible;
  // Instagram drops empty lines unless something invisible is on them.
  const spaced = (post: string) => (options.platform === "instagram" && options.breaks ? post.replace(/\n\n/g, "\n\u2800\n") : post);

  // A line with three dashes forces a new post.
  const sections = text
    .split(/^\s*---\s*$/m)
    .map((section) => section.trim())
    .filter(Boolean);
  const pack = (limit: number) => sections.flatMap((section) => split(section, limit, size));

  let posts = pack(platform.limit);
  const tagLine = tags.join(" ");
  const fits = (post: string) => size(spaced(post)) <= platform.limit;
  const addTags = (list: string[]) => {
    if (!tagLine) return list;
    const last = list.at(-1);
    const joined = last ? `${last}\n\n${tagLine}` : tagLine;
    if (fits(joined)) return [...list.slice(0, -1), joined];
    return [...list, ...split(tagLine, platform.limit, size)];
  };
  const numbered = (list: string[]) => (options.number && list.length > 1 ? list.map((post, i) => `${post} ${i + 1}/${list.length}`) : list);

  let result = addTags(posts);
  if (options.number && result.length > 1) {
    // Leaves room for the longest number, and grows it if the count gets another digit.
    for (let digits = String(result.length).length; ; digits++) {
      const room = platform.limit - 2 - 2 * digits;
      posts = pack(room);
      const last = posts.at(-1);
      const joined = last && tagLine ? `${last}\n\n${tagLine}` : "";
      result = !tagLine
        ? posts
        : joined && size(spaced(joined)) <= room
          ? [...posts.slice(0, -1), joined]
          : [...posts, ...split(tagLine, room, size)];
      if (String(result.length).length <= digits) break;
    }
  }
  result = numbered(result).map(spaced);

  const lengths = result.map(size);
  const facts = [
    count(result.length, "post"),
    `${platform.name}: ${Math.max(...lengths).toLocaleString("en")} of ${platform.limit.toLocaleString("en")} at most`,
  ];
  const used = result.join("\n").match(/(?<![\p{L}\p{N}_&/])#[\p{L}\p{M}\p{N}_]*\p{L}[\p{L}\p{M}\p{N}_]*/gu)?.length ?? 0;
  if (used) facts.push(count(used, "hashtag"));
  if (platform.tags && used > platform.tags) facts.push(`${platform.name} allows ${platform.tags} hashtags`);
  text = result.join("\n\n---\n\n");
  return { ...textOutput(text, facts), wrap: true };
};
