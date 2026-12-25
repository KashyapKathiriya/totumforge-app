import { WORDS } from "../../core/word-list";

export interface Part {
  text: string;
  /** Empty when nothing is special about this stretch. */
  reason: string;
  guesses: number;
  start: number;
  end: number;
}

/** Common passwords, most common first, as found in published breach counts. */
const COMMON = (
  "123456 password 123456789 12345678 12345 qwerty 1234567 111111 1234567890 123123 abc123 1234 password1 iloveyou 1q2w3e4r 000000 " +
  "qwerty123 zaq12wsx dragon sunshine princess letmein 654321 monkey 27653 1qaz2wsx 123321 qwertyuiop superman asdfghjkl football " +
  "baseball welcome shadow master michael mustang jennifer jordan superman harley ranger trustno1 hunter buster soccer batman andrew " +
  "tigger charlie robert thomas hockey daniel starwars klaster 112233 george computer michelle jessica pepper zxcvbn zxcvbnm 555555 " +
  "11111111 131313 freedom 777777 pass maggie 159753 aaaaaa ginger joshua cheese amanda summer love ashley nicole chelsea biteme " +
  "matthew access yankees 987654321 dallas austin thunder taylor matrix william corvette hello martin heather secret merlin diamond " +
  "1234qwer gfhjkm hammer silver 222222 88888888 anthony justin test bailey q1w2e3r4t5 patrick internet scooter orange 11111 golfer " +
  "cookie richard samantha bigdog guitar jackson whatever mickey chicken sparky snoopy maverick phoenix camaro peanut morgan welcome1 " +
  "falcon cowboy ferrari samsung andrea smokey steelers joseph mercedes dakota arsenal eagles melissa boomer booboo spider nascar " +
  "monster tigers yellow gateway marina diablo bulldog qwer1234 compaq purple banana junior hannah 123654 porsche lakers iceman money " +
  "cowboys london tennis 999999 ncc1701 coffee scooby 0000 miller boston q1w2e3r4 brandon yamaha chester mother forever johnny edward " +
  "333333 oliver redsox player nikita knight fender barney midnight please brandy chicago badboy slayer rangers charles angel flower " +
  "rabbit wizard jasper enter rachel chris steven winner adidas victoria natasha 1q2w3e4r5t jasmine winter prince marine ghbdtn " +
  "fishing cocacola casper james 232323 raiders 888888 marlboro gandalf asdfasdf crystal 87654321 12344321 golden 8675309 panther " +
  "lauren angela spanky thx1138 angels madison winston shannon mike toyota jordan23 canada sophie password123 apples tiger 123qwe " +
  "abcd1234 qazwsx admin administrator root toor passw0rd changeme default guest login qwerty1 iloveyou1 princess1 monkey1 " +
  "123456a a123456 123abc google facebook linkedin whatsapp india bangalore mumbai krishna ganesh qwerty12 pass123 admin123 root123 " +
  "welcome123 test123 demo letmein1 football1 baseball1 sunshine1 aa123456 donald lovely azerty hottie loveme zaq1zaq1 solo starwars1"
).split(" ");
const NAMES = (
  "james mary robert patricia john jennifer michael linda david elizabeth william barbara richard susan joseph jessica thomas sarah " +
  "charles karen chris nancy daniel lisa matthew betty anthony margaret mark sandra donald ashley steven kimberly paul emily andrew " +
  "donna joshua michelle kevin carol brian amanda george melissa edward deborah emma olivia sophia liam noah aarav vivaan aditya " +
  "arjun rahul priya pooja neha amit anita sunil ravi deepak sanjay vijay asha meera kabir zoya isha ahmed mohammed fatima ali maria " +
  "jose juan carlos anna peter alex max sam ben tom jack harry lucy kate"
).split(" ");

const DICTIONARIES: { rank: Map<string, number>; reason: string }[] = [
  { rank: ranks(COMMON), reason: "One of the most common passwords" },
  { rank: ranks(NAMES), reason: "A common first name" },
  // The word list is alphabetical, so every word costs the whole list.
  { rank: new Map(WORDS.map((word) => [word, WORDS.length])), reason: "A common English word" },
];
function ranks(list: string[]) {
  const map = new Map<string, number>();
  for (const word of list) if (!map.has(word)) map.set(word, map.size + 1);
  return map;
}

const SWAPS: Record<string, string> = {
  "@": "a",
  "4": "a",
  "8": "b",
  "(": "c",
  "3": "e",
  "6": "g",
  "9": "g",
  "1": "i",
  "!": "i",
  "|": "l",
  "0": "o",
  $: "s",
  "5": "s",
  "7": "t",
  "+": "t",
  "2": "z",
};

const choose = (n: number, k: number) => {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return result;
};
function capitalFactor(token: string) {
  const upper = (token.match(/\p{Lu}/gu) ?? []).length;
  const lower = (token.match(/\p{Ll}/gu) ?? []).length;
  if (!upper) return 1;
  // The first letter, the last letter or all of them are tried early.
  if (!lower || /^\p{Lu}[^\p{Lu}]*$/u.test(token) || /^[^\p{Lu}]*\p{Lu}$/u.test(token)) return 2;
  let ways = 0;
  for (let i = 1; i <= Math.min(upper, lower); i++) ways += choose(upper + lower, i);
  return ways;
}

function dictionaryParts(chars: string[]): Part[] {
  const found: Part[] = [];
  for (let start = 0; start < chars.length; start++) {
    for (let end = start + 3; end <= Math.min(chars.length, start + 24); end++) {
      const token = chars.slice(start, end).join("");
      const lower = token.toLowerCase();
      const swapped = [...lower].map((c) => SWAPS[c] ?? c).join("");
      // "1" can stand for l as well as i.
      const forms: [string, number, string][] = [
        [lower, 1, ""],
        [[...lower].reverse().join(""), 2, " spelled backwards"],
      ];
      if (swapped !== lower && /[a-z]/.test(lower)) {
        forms.push([swapped, 2, " with look-alike characters"]);
        if (lower.includes("1")) forms.push([lower.replaceAll("1", "l").replace(/./g, (c) => SWAPS[c] ?? c), 2, " with look-alike characters"]);
      }
      for (const [word, factor, how] of forms) {
        const hit = DICTIONARIES.find(({ rank }) => rank.has(word));
        if (hit) found.push({ text: token, start, end, reason: hit.reason + how, guesses: hit.rank.get(word)! * factor * capitalFactor(token) });
      }
    }
  }
  return found;
}

const ROWS = ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"];
const SHIFTED: Record<string, string> = Object.fromEntries([...'~!@#$%^&*()_+{}|:"<>?'].map((c, i) => [c, "`1234567890-=[]\\;',./"[i]]));
const KEYS = new Map<string, [number, number]>();
ROWS.forEach((row, y) => [...row].forEach((key, x) => KEYS.set(key, [y, y === 0 ? x : x + 1 + (y - 1) * 0.25])));
const place = (c: string) => KEYS.get(SHIFTED[c] ?? c.toLowerCase());
const neighbours = (a: string, b: string) => {
  const [p, q] = [place(a), place(b)];
  return Boolean(p && q && a.toLowerCase() !== b.toLowerCase() && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1.3);
};

function runParts(chars: string[]): Part[] {
  const found: Part[] = [];
  const add = (start: number, end: number, reason: string, guesses: number) =>
    found.push({ text: chars.slice(start, end).join(""), start, end, reason, guesses });

  // Keyboard runs: each key touches the one before.
  for (let start = 0; start < chars.length;) {
    let end = start + 1;
    let turns = 0;
    let way = "";
    while (end < chars.length && neighbours(chars[end - 1], chars[end])) {
      const [p, q] = [place(chars[end - 1])!, place(chars[end])!];
      const next = `${q[0] - p[0]},${Math.sign(q[1] - p[1])}`;
      if (next !== way) turns++;
      way = next;
      end++;
    }
    if (end - start >= 3) add(start, end, "Keys next to each other on a keyboard", 47 * (end - start) * 4 ** turns);
    start = end - start >= 3 ? end : start + 1;
  }

  // Alphabet and number sequences.
  const code = (i: number) => chars[i].codePointAt(0)!;
  for (let start = 0; start + 2 < chars.length;) {
    const step = code(start + 1) - code(start);
    let end = start + 1;
    while (end < chars.length && code(end) - code(end - 1) === step) end++;
    if (end - start >= 3 && Math.abs(step) === 1 && /^[a-z\d]+$/i.test(chars.slice(start, end).join(""))) {
      const first = chars[start].toLowerCase();
      const base = "a1z09".includes(first) ? 4 : /\d/.test(first) ? 10 : 26;
      add(start, end, "Characters in order", base * (end - start) * (step < 0 ? 2 : 1));
    }
    start = Math.max(start + 1, end - 1);
  }

  // The same thing again and again.
  for (let start = 0; start < chars.length; start++) {
    for (let size = 1; start + size * 2 <= chars.length; size++) {
      const unit = chars.slice(start, start + size).join("");
      // A unit that is itself a repeat, or a run that began earlier, is counted elsewhere.
      if ((unit + unit).indexOf(unit, 1) < unit.length) continue;
      if (start >= size && chars.slice(start - size, start).join("") === unit) continue;
      let end = start + size;
      while (chars.slice(end, end + size).join("") === unit) end += size;
      const times = (end - start) / size;
      if (times < 2 || end - start < 3) continue;
      const one = size === 1 ? alphabet(chars[start]) : estimate(unit).guesses;
      add(start, end, size === 1 ? "The same character repeated" : `“${unit}” repeated`, one * times);
    }
  }
  return found;
}

function dateParts(chars: string[]): Part[] {
  const found: Part[] = [];
  const isDate = (a: number, b: number, year: number) => {
    const full = year < 100 ? (year > 40 ? 1900 : 2000) + year : year;
    return full >= 1900 && full <= 2060 && a >= 1 && b >= 1 && a <= 31 && b <= 31 && (a <= 12 || b <= 12);
  };
  const yearSpace = (year: string) => Math.max(20, Math.abs(Number(year) - 2026));
  for (let start = 0; start < chars.length; start++) {
    for (let end = start + 4; end <= Math.min(chars.length, start + 10); end++) {
      const text = chars.slice(start, end).join("");
      let guesses = 0;
      let reason = "A date";
      const split = /^(\d{1,4})([-/._ ])(\d{1,2})\2(\d{1,4})$/.exec(text);
      if (split) {
        const [, x, , y, z] = split;
        const year = x.length === 4 ? x : z;
        if (isDate(x.length === 4 ? Number(z) : Number(x), Number(y), Number(year)))
          guesses = 365 * yearSpace(year.length === 2 ? `20${year}` : year) * 4;
      } else if (/^(19|20)\d\d$/.test(text)) {
        guesses = yearSpace(text);
        reason = "A year";
      } else if (/^(\d{6}|\d{8})$/.test(text)) {
        const long = text.length === 8;
        const tries: [string, string, string][] = long
          ? [
              [text.slice(0, 2), text.slice(2, 4), text.slice(4)],
              [text.slice(6), text.slice(4, 6), text.slice(0, 4)],
            ]
          : [
              [text.slice(0, 2), text.slice(2, 4), text.slice(4)],
              [text.slice(4), text.slice(2, 4), text.slice(0, 2)],
            ];
        if (tries.some(([d, m, y]) => isDate(Number(d), Number(m), Number(y)))) guesses = 365 * 100;
      }
      if (guesses) found.push({ text, start, end, reason, guesses });
    }
  }
  return found;
}

function alphabet(c: string) {
  if (/\d/.test(c)) return 10;
  if (/[a-z]/i.test(c)) return 26;
  return c.codePointAt(0)! < 128 ? 33 : 100;
}
/** How many characters an attacker has to try at each position when nothing else helps. */
function cardinality(chars: string[]) {
  let size = 0;
  if (chars.some((c) => /[a-z]/.test(c))) size += 26;
  if (chars.some((c) => /[A-Z]/.test(c))) size += 26;
  if (chars.some((c) => /\d/.test(c))) size += 10;
  if (chars.some((c) => /[ -/:-@[-`{-~]/.test(c))) size += 33;
  if (chars.some((c) => c.codePointAt(0)! > 127)) size += 100;
  return size || 33;
}

/**
 * Splits the password into the stretches that are cheapest to guess, the way zxcvbn does:
 * the cost of n stretches is n! times the product of their costs, plus a charge for each extra one.
 */
export function estimate(password: string): { guesses: number; parts: Part[] } {
  const chars = [...password];
  const length = chars.length;
  const size = cardinality(chars);
  const ending: Part[][] = Array.from({ length: length + 1 }, () => []);
  for (const part of [...dictionaryParts(chars), ...runParts(chars), ...dateParts(chars)])
    ending[part.end].push({ ...part, guesses: Math.max(part.guesses, part.end - part.start === length ? 1 : 50) });

  interface Path {
    product: number;
    parts: Part[];
  }
  // best[end] holds the cheapest path for each number of stretches.
  const best: Map<number, Path>[] = [new Map([[0, { product: 1, parts: [] }]])];
  for (let end = 1; end <= length; end++) {
    const here = new Map<number, Path>();
    const offer = (part: Part) => {
      for (const [n, path] of best[part.start]) {
        // Two unexplained stretches side by side are one stretch.
        if (!part.reason && path.parts.at(-1) && !path.parts.at(-1)!.reason) continue;
        const product = path.product * part.guesses;
        if (!here.has(n + 1) || product < here.get(n + 1)!.product) here.set(n + 1, { product, parts: [...path.parts, part] });
      }
    };
    ending[end].forEach(offer);
    for (let start = 0; start < end; start++)
      offer({ text: chars.slice(start, end).join(""), start, end, reason: "", guesses: size ** (end - start) });
    best.push(here);
  }

  let guesses = Infinity;
  let parts: Part[] = [];
  let factorial = 1;
  for (let n = 1; n <= length; n++) {
    factorial *= n;
    const path = best[length].get(n);
    if (!path) continue;
    const total = factorial * path.product + (n > 1 ? 1000 ** (n - 1) : 0);
    if (total < guesses) [guesses, parts] = [total, path.parts];
  }
  return { guesses: Math.min(Math.max(1, guesses), 1e300), parts };
}
