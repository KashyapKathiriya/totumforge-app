type Map_ = (char: string) => string;

/** A run of styled letters in Unicode. Some code points are missing from the run because they existed earlier. */
function alphabet(upper: number, lower: number, digit?: number, holes: Record<string, number> = {}): Map_ {
  return (char) => {
    if (holes[char]) return String.fromCodePoint(holes[char]);
    const code = char.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(upper + code - 65);
    if (code >= 97 && code <= 122) return String.fromCodePoint(lower + code - 97);
    if (digit !== undefined && code >= 48 && code <= 57) return String.fromCodePoint(digit + code - 48);
    return char;
  };
}
const table =
  (from: string, to: string): Map_ =>
  (char) => {
    const at = from.indexOf(char);
    return at < 0 ? char : [...to][at];
  };

/** Accented letters are split, so that the letter takes the style and the accent stays on it. */
const each = (map: Map_) => (text: string) => [...text.normalize("NFD")].map(map).join("").normalize("NFC");
const after = (mark: string) => (text: string) =>
  [...new Intl.Segmenter().segment(text)].map(({ segment }) => (/^[\r\n]+$/.test(segment) ? segment : segment + mark)).join("");

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = LOWER.toUpperCase();
const FLIP_FROM = `${LOWER}${UPPER}1234567890.,!?'"()[]{}<>_&`;
const FLIP_TO = "ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz∀ꓭƆꓷƎℲ⅁HIſꓘ˥WNOԀῸꓤS⊥∩ΛMX⅄ZƖᄅƐㄣϛ9ㄥ860˙'¡¿,„)(][}{><‾⅋";
const flip = each(table(FLIP_FROM, FLIP_TO));

export const STYLES: { id: string; name: string; apply: (text: string) => string }[] = [
  { id: "bold", name: "Bold", apply: each(alphabet(0x1d400, 0x1d41a, 0x1d7ce)) },
  { id: "italic", name: "Italic", apply: each(alphabet(0x1d434, 0x1d44e, undefined, { h: 0x210e })) },
  { id: "bold-italic", name: "Bold italic", apply: each(alphabet(0x1d468, 0x1d482)) },
  {
    id: "script",
    name: "Script",
    apply: each(
      alphabet(0x1d49c, 0x1d4b6, undefined, {
        B: 0x212c,
        E: 0x2130,
        F: 0x2131,
        H: 0x210b,
        I: 0x2110,
        L: 0x2112,
        M: 0x2133,
        R: 0x211b,
        e: 0x212f,
        g: 0x210a,
        o: 0x2134,
      }),
    ),
  },
  { id: "bold-script", name: "Bold script", apply: each(alphabet(0x1d4d0, 0x1d4ea)) },
  {
    id: "fraktur",
    name: "Fraktur",
    apply: each(alphabet(0x1d504, 0x1d51e, undefined, { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 })),
  },
  { id: "bold-fraktur", name: "Bold fraktur", apply: each(alphabet(0x1d56c, 0x1d586)) },
  {
    id: "double",
    name: "Double struck",
    apply: each(alphabet(0x1d538, 0x1d552, 0x1d7d8, { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 })),
  },
  { id: "sans", name: "Sans", apply: each(alphabet(0x1d5a0, 0x1d5ba, 0x1d7e2)) },
  { id: "sans-bold", name: "Sans bold", apply: each(alphabet(0x1d5d4, 0x1d5ee, 0x1d7ec)) },
  { id: "sans-italic", name: "Sans italic", apply: each(alphabet(0x1d608, 0x1d622)) },
  { id: "sans-bold-italic", name: "Sans bold italic", apply: each(alphabet(0x1d63c, 0x1d656)) },
  { id: "mono", name: "Monospace", apply: each(alphabet(0x1d670, 0x1d68a, 0x1d7f6)) },
  { id: "small-caps", name: "Small caps", apply: each(table(LOWER, "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ")) },
  {
    id: "wide",
    name: "Wide",
    apply: each((char) => {
      const code = char.charCodeAt(0);
      if (char === " ") return "\u3000";
      return code > 32 && code < 127 ? String.fromCharCode(code + 0xfee0) : char;
    }),
  },
  {
    id: "circled",
    name: "Circled",
    apply: each((char) => {
      if (char === "0") return "⓪";
      if (char >= "1" && char <= "9") return String.fromCharCode(0x2460 + Number(char) - 1);
      return alphabet(0x24b6, 0x24d0)(char);
    }),
  },
  { id: "squared", name: "Squared", apply: (text) => each(alphabet(0x1f130, 0x1f130))(text) },
  {
    id: "superscript",
    name: "Superscript",
    apply: each(table("0123456789+-=()abcdefghijklmnoprstuvwxyz", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ")),
  },
  { id: "strike", name: "Struck through", apply: after("\u0336") },
  { id: "underline", name: "Underlined", apply: after("\u0332") },
  {
    id: "upside-down",
    name: "Upside down",
    apply: (text) =>
      text
        .split("\n")
        .reverse()
        .map((line) => [...flip(line)].reverse().join(""))
        .join("\n"),
  },
];
