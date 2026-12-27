/** How the platforms count. Each does it a little differently. */

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
export const letters = (text: string) => Array.from(graphemes.segment(text), (part) => part.segment);

const URL = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]']/gi;
/** X also makes a link of a bare name such as example.com, though not of one in an address. */
const BARE =
  /(?<![\w@./-])(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+(?:com|org|net|io|co|dev|app|ai|uk|in|de|edu|gov)(?![\w-]|\.\w)(?:\/[^\s<>"]*[^\s<>".,;:!?)\]'])?/gi;
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
/** X counts these ranges as one and everything else as two (twitter-text, version 3). */
const LIGHT: [number, number][] = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];

/** X counts every link as 23, an emoji as 2 and most East Asian letters as 2. */
export function xLength(text: string): number {
  let total = 0;
  const link = () => {
    total += 23;
    return "";
  };
  const rest = text.normalize("NFC").replace(URL, link).replace(BARE, link);
  for (const letter of letters(rest)) {
    if (EMOJI.test(letter)) total += 2;
    // A line break of two characters counts as one.
    else if (letter === "\r\n") total += 1;
    else
      for (const c of letter) {
        const code = c.codePointAt(0)!;
        total += LIGHT.some(([from, to]) => code >= from && code <= to) ? 1 : 2;
      }
  }
  return total;
}

/** Mastodon counts every link as 23 and leaves the server name out of a mention. */
export function mastodonLength(text: string): number {
  let links = 0;
  const rest = text.replace(URL, () => {
    links += 23;
    return "";
  });
  return links + letters(rest.replace(/(^|[^\w/])@(\w+)@[\w.-]+\w/g, "$1@$2")).length;
}

/** The 7-bit alphabet of text messages (GSM 03.38), and the signs that take two places. */
const GSM = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM_TWO = new Set("^{}\\[~]|€\f");

export function sms(text: string) {
  const all = [...text];
  const plain = all.every((c) => GSM.has(c) || GSM_TWO.has(c));
  // A character that takes two places is never split between two parts.
  const sizes = all.map((c) => (plain ? (GSM_TWO.has(c) ? 2 : 1) : c.length));
  const units = sizes.reduce((sum, n) => sum + n, 0);
  const [single, part] = plain ? [160, 153] : [70, 67];
  let parts = units ? 1 : 0;
  if (units > single) {
    let used = 0;
    for (const size of sizes) {
      if (used + size > part) {
        parts++;
        used = 0;
      }
      used += size;
    }
  }
  return { units, parts, plain };
}
