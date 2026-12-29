/** Finds and changes words in Office XML, keeping the styles, even when a word is split into several runs. */
import type { OfficeFile } from "./office-zip";
import { xmlText } from "./xml-text";

const decode = (text: string) =>
  text.replace(/&(#x?[\da-fA-F]+|amp|lt|gt|quot|apos);/g, (whole, name: string) =>
    name[0] === "#"
      ? String.fromCodePoint(name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1)))
      : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[name as "amp"],
  );

/** The parts of a file that hold words people read. */
export function textParts(file: OfficeFile): string[] {
  const wanted = {
    word: /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/,
    powerpoint: /^ppt\/(slides|notesSlides)\/[^/]+\.xml$/,
    excel: /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/,
    opendocument: /^(content|styles)\.xml$/,
  }[file.kind];
  return [...file.parts.keys()].filter((path) => wanted.test(path));
}

export interface Match {
  from: number;
  to: number;
  with: string;
}

/**
 * Calls "find" with the text of each paragraph and changes what it returns.
 * A replacement takes the style of the first letter it replaces.
 */
export function editParagraphs(file: OfficeFile, find: (text: string) => Match[]): number {
  let changed = 0;
  const element = file.kind === "excel" ? "t" : file.kind === "opendocument" ? "(?:text:p|text:h|text:span|text:a)" : "(?:w|a):t";
  const end = { word: /(?<=<\/w:p>)/, powerpoint: /(?<=<\/a:p>)/, excel: /(?<=<\/(?:si|is)>)/, opendocument: /(?<=<\/text:[ph]>)/ }[file.kind];
  // In OpenDocument the words stand between tags rather than inside one kind of element.
  const texts = file.kind === "opendocument" ? /(>)([^<]+)(?=<)/g : new RegExp(`(<(${element})(?=[\\s>])[^>]*>)([^<]*)(?=</\\2>)`, "g");
  for (const path of textParts(file)) {
    const before = file.read(path);
    const after = before
      .split(end)
      .map((paragraph) => {
        const found = [...paragraph.matchAll(texts)].map((match) => {
          const raw = match[match.length - 1];
          const open = match[1];
          return { at: match.index + open.length, raw, open, start: match.index, text: decode(raw) };
        });
        const joined = found.map((one) => one.text).join("");
        const matches = joined ? find(joined) : [];
        if (!matches.length) return paragraph;
        changed += matches.length;
        const next = found.map((one) => one.text);
        // From the last match to the first, so that the places of the earlier ones still hold.
        for (const match of [...matches].reverse()) {
          let offset = 0;
          let placed = false;
          for (let i = 0; i < found.length; i++) {
            const length = found[i].text.length;
            const from = Math.max(0, match.from - offset);
            const to = Math.min(length, match.to - offset);
            if (from < to) {
              next[i] = next[i].slice(0, from) + (placed ? "" : match.with) + next[i].slice(to);
              placed = true;
            }
            offset += length;
          }
        }
        let out = "";
        let copied = 0;
        found.forEach((one, i) => {
          if (next[i] === one.text) return;
          let open = one.open;
          // Spaces at the ends of the text are only kept when the element asks for it.
          if ((file.kind === "word" || file.kind === "excel") && !open.includes("xml:space")) open = open.replace(/>$/, ' xml:space="preserve">');
          out += paragraph.slice(copied, one.start) + open + xmlText(next[i]);
          copied = one.at + one.raw.length;
        });
        return out + paragraph.slice(copied);
      })
      .join("");
    if (after !== before) file.write(path, after);
  }
  return changed;
}
