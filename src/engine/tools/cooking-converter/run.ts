import { readNumber, ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Grams in one US cup, from common baking tables. Brands and packing differ by about 10%. */
const INGREDIENTS: [RegExp, number, string][] = [
  [/\b(bread|strong) flour/, 120, "bread flour"],
  [/\b(whole[- ]?wheat|wholemeal)( flour)?/, 113, "whole wheat flour"],
  [/\b(corn ?starch|cornflour)/, 120, "cornstarch"],
  [/\balmond (flour|meal)/, 96, "almond flour"],
  [/\brice flour/, 158, "rice flour"],
  [/\bcoconut flour/, 112, "coconut flour"],
  // Other named flours weigh differently, so only wheat flour is assumed.
  [/(?<![a-z] |[a-z]-)\bflour|\b(all[- ]purpose|plain|white|wheat|self[- ]rai?sing|unbleached|sifted|the) flour/, 125, "all-purpose flour"],
  [/\bbrown sugar/, 213, "packed brown sugar"],
  [/\b(icing|powdered|confectioners'?) sugar/, 120, "icing sugar"],
  [/\bsugar/, 200, "granulated sugar"],
  [/\bpeanut butter/, 258, "peanut butter"],
  [/(?<!\b(almond|cashew|apple|cocoa|shea|seed|nut|sunflower) )\bbutter/, 227, "butter"],
  [/\b(buttermilk|milk)/, 242, "milk"],
  [/\bwater/, 237, "water"],
  [/\boil/, 218, "oil"],
  [/\bhoney/, 340, "honey"],
  [/\bsyrup/, 315, "syrup"],
  [/\byogh?urt/, 245, "yogurt"],
  [/(?<!\bice[- ])\bcream/, 238, "cream"],
  [/\boats?/, 90, "rolled oats"],
  [/\brice/, 185, "uncooked rice"],
  [/\bcocoa( powder)?/, 85, "cocoa powder"],
  [/(?<!\bkosher )\bsalt/, 288, "table salt"],
  [/\b(baking soda|bicarb(onate( of soda)?)?)/, 288, "baking soda"],
  [/\bbaking powder/, 192, "baking powder"],
  [/\byeast/, 150, "dried yeast"],
  [/\bchocolate chips?/, 170, "chocolate chips"],
];
/** Words that may follow the name of an ingredient without changing what it is. */
const AFTER = /(\b(for|to|or|plus|at|as|if)\b.*|[,(;].*|\s+(sifted|melted|softened|divided|packed|chopped|chilled|warmed|cooled))$/;

/** Grams in a cup of the food a line names, which is its last words: "cream cheese" is cheese. */
function weightOfCup(rest: string): number | undefined {
  const name = rest.toLowerCase().replace(AFTER, "").replace(/^of\s+/, "").trim();
  if (/\b(milk powder|condensed)\b/.test(name)) return undefined;
  return INGREDIENTS.find(([pattern]) => new RegExp(`(?:${pattern.source})$`).test(name))?.[1];
}

const VOLUME: Record<string, number> = { cup: 236.588, tbsp: 14.787, tsp: 4.929, "fl oz": 29.574, ml: 1, l: 1000 };
const WEIGHT: Record<string, number> = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
const NAMES: [RegExp, string][] = [
  // In recipes a capital T is a tablespoon and a small t a teaspoon.
  [/^T$/, "tbsp"],
  [/^t$/, "tsp"],
  [/^(cups?|c)$/i, "cup"],
  [/^(tablespoons?|tbsps?|tbs)$/i, "tbsp"],
  [/^(teaspoons?|tsps?)$/i, "tsp"],
  [/^(fl\.? ?oz|fluid ounces?)$/i, "fl oz"],
  [/^(ml|millilit(er|re)s?)$/i, "ml"],
  [/^(l|lit(er|re)s?)$/i, "l"],
  [/^(g|grams?)$/i, "g"],
  [/^(kg|kilos?|kilograms?)$/i, "kg"],
  [/^(oz|ounces?)$/i, "oz"],
  [/^(lbs?|pounds?)$/i, "lb"],
];
const UNIT = "(fl\\.? ?oz|fluid ounces?|[a-zA-Z]+)";
const FRACTIONS: Record<string, string> = { "½": " 1/2", "⅓": " 1/3", "⅔": " 2/3", "¼": " 1/4", "¾": " 3/4", "⅛": " 1/8", "⅜": " 3/8", "⅝": " 5/8", "⅞": " 7/8", "⅕": " 1/5", "⅖": " 2/5", "⅗": " 3/5", "⅘": " 4/5", "⅙": " 1/6", "⅚": " 5/6" };
// "1 1/2", "3/4", "2.5" or "2", with an optional range such as "2-3".
const AMOUNT = "(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*[.,]?\\d+)";
const LINE = new RegExp(`^\\s*(?:[-*•]\\s+)?${AMOUNT}(?:\\s*(?:-|–|to)\\s*${AMOUNT})?\\s*(.*)$`);

function value(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .reduce((sum, part) => {
      const [top, bottom] = ungroup(part).split("/");
      return sum + Number(top) / Number(bottom ?? 1);
    }, 0);
}

/** Cups and spoons as the nearest eighth or third. */
function kitchen(amount: number): string {
  const whole = Math.floor(amount);
  const rest = amount - whole;
  const marks: [number, string][] = [
    [0, ""],
    [1 / 8, "1/8"],
    [1 / 4, "1/4"],
    [1 / 3, "1/3"],
    [3 / 8, "3/8"],
    [1 / 2, "1/2"],
    [5 / 8, "5/8"],
    [2 / 3, "2/3"],
    [3 / 4, "3/4"],
    [7 / 8, "7/8"],
    [1, ""],
  ];
  const [at, mark] = marks.reduce((best, next) => (Math.abs(next[0] - rest) < Math.abs(best[0] - rest) ? next : best));
  const number = whole + Number(at === 1);
  if (!number && !mark) return String(Number(amount.toPrecision(2)));
  return [number || "", mark].filter(Boolean).join(" ");
}
const plain = (amount: number) => String(amount >= 100 ? Math.round(amount) : Number(amount.toPrecision(amount >= 10 ? 3 : 2)));

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.recipe ?? "")
    .replace(/[½⅓⅔¼¾⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚]/g, (mark) => FRACTIONS[mark])
    // The fraction slash, and "1-1/2", which is one and a half and not a range.
    .replace(/(\d)\u2044(?=\d)/g, "$1/")
    .replace(/^(\s*(?:[-*•]\s+)?[1-9]\d*)-(?=(\d+)\/(\d+)\b)/gm, (whole, start: string, top: string, bottom: string) => (Number(top) < Number(bottom) ? `${start} ` : whole));
  if (!text.trim()) throw new ToolError("invalid_input", "There is nothing to convert.", { fix: "Write a line such as 2 cups flour." });
  if (text.length > 100_000) throw new ToolError("too_large", "This recipe is too long.", { fix: "Paste only the ingredient list." });
  const scale = readNumber(options.scale, "Scale", { min: 0.01, max: 1000, empty: 1 });
  const to = String(options.to);
  const missed: number[] = [];
  let changed = 0;

  const lines = text.split("\n").map((line, i) => {
    const found = LINE.exec(line);
    if (!found) return line;
    const [, first, second, tail] = found;
    const amounts = [first, second].filter(Boolean).map((part) => value(part) * scale);
    if (amounts.some((n) => !Number.isFinite(n))) return line;
    const unitMatch = new RegExp(`^${UNIT}\\.?(?=\\s|$)`).exec(tail);
    const unit = unitMatch && NAMES.find(([pattern]) => pattern.test(unitMatch[1]))?.[1];
    const rest = (unit ? tail.slice(unitMatch![0].length) : tail).trim();
    changed++;

    let target = unit ?? "";
    let factor = 1;
    if (unit && to !== "same") {
      const perCup = weightOfCup(rest);
      const millilitres = VOLUME[unit] ? amounts[0] * VOLUME[unit] : perCup ? (amounts[0] * WEIGHT[unit] * VOLUME.cup) / perCup : 0;
      const grams = WEIGHT[unit] ? amounts[0] * WEIGHT[unit] : perCup ? (millilitres * perCup) / VOLUME.cup : 0;
      if (to === "g" && grams) [target, factor] = ["g", grams / amounts[0]];
      else if (to === "cups" && millilitres) {
        target = millilitres < VOLUME.tbsp ? "tsp" : millilitres < VOLUME.cup / 4 ? "tbsp" : "cup";
        factor = millilitres / VOLUME[target] / amounts[0];
      } else if (to === "ml" && VOLUME[unit]) [target, factor] = ["ml", VOLUME[unit]];
      // Spoonfuls weigh too little to be worth a guess, and unknown foods stay as written.
      else if (to !== "ml") missed.push(i + 1);
    }
    const spoon = ["cup", "tbsp", "tsp"].includes(target);
    const written = amounts.map((n) => (spoon || !target ? kitchen : plain)(n * factor)).join("-");
    const word = target === "cup" && amounts[amounts.length - 1] * factor > 1 ? "cups" : target;
    return [written, word, rest].filter(Boolean).join(" ");
  });

  if (!changed)
    throw new ToolError("invalid_input", "No line starts with an amount.", { fix: "Start each ingredient with a number, such as 250 g sugar." });
  const facts = [count(changed, "ingredient")];
  if (scale !== 1) facts.push(`scaled × ${scale}`);
  if (missed.length) facts.push(`kept as written (unknown food): line ${missed.slice(0, 8).join(", ")}`);
  return { ...textOutput(lines.join("\n"), facts), wrap: true };
};
