import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const MORSE = new Map(
  (
    "a.- b-... c-.-. d-.. e. f..-. g--. h.... i.. j.--- k-.- l.-.. m-- n-. o--- p.--. q--.- r.-. s... t- u..- v...- w.-- x-..- y-.-- z--.. " +
    "0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----. ..-.-.- ,--..-- ?..--.. !-.-.-- '.----. /-..-. (-.--. )-.--.- &.-... :---... ;-.-.-. =-...- +.-.-. --....- _..--.- \".-..-. $...-..- @.--.-."
  )
    .split(" ")
    .map((entry) => [entry[0], entry.slice(1)] as const),
);
const UNMORSE = new Map([...MORSE].map(([letter, code]) => [code, letter]));
const NATO =
  "Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu".split(
    " ",
  );
const FLIPPED = new Map(
  [..."abcdefghijklmnopqrstuvwxyz0123456789.,!?'\"()[]{}<>_&"].map(
    (c, i) => [c, [..."ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz0ƖᄅƐㄣϛ9ㄥ86˙'¡¿,„)(][}{><‾⅋"][i]] as const,
  ),
);
const shifted = (text: string, by: number) =>
  text.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(base + ((c.charCodeAt(0) - base + by + 26) % 26));
  });

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const decoding = options.mode === "decode";
  let value = "";
  const unknown = new Set<string>();
  switch (options.code) {
    case "morse":
      if (decoding) {
        if (/[^.\-·−_\s/|]/.test(text))
          throw new ToolError("invalid_input", "This is not Morse code.", {
            fix: "Use dots and dashes, with spaces between letters and / between words.",
          });
        const clean = text.replaceAll("·", ".").replace(/[−_]/g, "-");
        value = clean
          .split("\n")
          .map((line) =>
            line
              .trim()
              .split(/\s*[/|]\s*|\s{3,}/)
              .map((word) =>
                word
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((code) => UNMORSE.get(code) ?? (unknown.add(code), "�"))
                  .join(""),
              )
              .join(" "),
          )
          .join("\n")
          .toUpperCase();
      } else
        value = text
          .split("\n")
          .map((line) =>
            line
              .trim()
              .split(/\s+/)
              .map((word) => [...word.toLowerCase()].flatMap((c) => MORSE.get(c) ?? (unknown.add(c), [])).join(" "))
              .filter(Boolean)
              .join(" / "),
          )
          .join("\n");
      break;
    case "nato":
      if (decoding)
        value = text
          .split("\n")
          .map((line) =>
            line
              .split("/")
              .map((word) =>
                word
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((w) => (/^\d$/.test(w) ? w : w[0]))
                  .join(""),
              )
              .join(" "),
          )
          .join("\n")
          .toUpperCase();
      else
        value = text
          .split("\n")
          .map((line) =>
            line
              .trim()
              .split(/\s+/)
              .map((word) => [...word].map((c) => NATO[c.toLowerCase().charCodeAt(0) - 97] ?? c).join(" "))
              .join(" / "),
          )
          .join("\n");
      break;
    case "caesar":
      value = shifted(text, decoding ? -Number(options.shift) : Number(options.shift));
      break;
    case "atbash":
      value = text.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= "Z" ? 155 : 219) - c.charCodeAt(0)));
      break;
    case "flip":
      value = [...text.toLowerCase()]
        .reverse()
        .map((c) => FLIPPED.get(c) ?? c)
        .join("");
      break;
    default:
      // By whole characters, so that accents and emoji stay together.
      value = [...new Intl.Segmenter().segment(text)]
        .map((part) => part.segment)
        .reverse()
        .join("");
  }
  const facts = [count([...value].length, "character")];
  if (unknown.size) facts.push(`No code for ${[...unknown].slice(0, 5).join(" ")}`);
  return { ...textOutput(value, facts), wrap: true };
};
