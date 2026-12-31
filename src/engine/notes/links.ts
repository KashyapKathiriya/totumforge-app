/** Links between notes, written [[Title]] in the text. */

const LINK = /\[\[([^\[\]\n]{1,80})\]\]/g;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Text outside code, where [[ ]] means a link. */
const prose = (text: string) => text.replace(/```[\s\S]*?(```|$)|`[^`\n]*`/g, " ");

export const linkedTitles = (text: string): string[] => [...new Set([...prose(text).matchAll(LINK)].map((m) => m[1]!.trim()).filter(Boolean))];

export const backlinks = <T extends { title: string; text: string }>(notes: T[], of: T): T[] =>
  of.title.trim() ? notes.filter((note) => note !== of && linkedTitles(note.text).some((title) => same(title, of.title))) : [];

export const findByTitle = <T extends { title: string }>(notes: T[], title: string): T | undefined => notes.find((note) => same(note.title, title));

/** The Markdown with each link written as one to "#note:…", which the screen follows. Code is left as it is. */
export function linkify(text: string): string {
  return text
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(LINK, (whole, title: string) => (title.trim() ? `[${title.trim().replace(/[\\_*`<>]/g, "\\$&")}](#note:${encodeURIComponent(title.trim()).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})` : whole)),
    )
    .join("");
}
