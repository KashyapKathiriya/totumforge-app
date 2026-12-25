import { readNumber } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** Grams in one US cup, from common baking tables. Brands and packing differ by about 10%. */
const INGREDIENTS: [RegExp, number, string][] = [
  [/bread flour|strong flour/, 120, "bread flour"],
  [/whole ?wheat|wholemeal/, 113, "whole wheat flour"],
  [/corn ?starch|cornflour/, 120, "cornstarch"],
  [/flour/, 125, "all-purpose flour"],
  [/brown sugar/, 213, "packed brown sugar"],
  [/(icing|powdered|confectioners'?) sugar/, 120, "icing sugar"],
  [/sugar/, 200, "granulated sugar"],
  [/peanut butter/, 258, "peanut butter"],
  [/butter(?!milk)/, 227, "butter"],
  [/buttermilk|milk/, 242, "milk"],
  [/water/, 237, "water"],
  [/(?<!b)oil\b/, 218, "oil"],
  [/honey/, 340, "honey"],
  [/syrup/, 315, "syrup"],
  [/yog(h)?urt/, 245, "yogurt"],
  [/cream(?! of)/, 238, "cream"],
  [/oats?\b/, 90, "rolled oats"],
  [/rice/, 185, "uncooked rice"],
  [/cocoa/, 85, "cocoa powder"],
  [/salt/, 288, "table salt"],
  [/baking soda|bicarb/, 288, "baking soda"],
  [/baking powder/, 192, "baking powder"],
  [/yeast/, 150, "dried yeast"],
  [/chocolate chips?/, 170, "chocolate chips"],
];

const VOLUME: Record<string, number> = { cup: 236.588, tbsp: 14.787, tsp: 4.929, "fl oz": 29.574, ml: 1, l: 1000 };
const WEIGHT: Record<string, number> = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
const NAMES: [RegExp, string][] = [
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
const FRACTIONS: Record<string, string> = { "½": " 1/2", "⅓": " 1/3", "⅔": " 2/3", "¼": " 1/4", "¾": " 3/4", "⅛": " 1/8" };
// "1 1/2", "3/4", "2.5" or "2", with an optional range such as "2-3".
const AMOUNT = "(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*[.,]?\\d+)";
const LINE = new RegExp(`^\\s*(?:[-*•]\\s+)?${AMOUNT}(?:\\s*(?:-|–|to)\\s*${AMOUNT})?\\s*(.*)$`);

function value(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .reduce((sum, part) => {
      const [top, bottom] = part.replace(",", ".").split("/");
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
  const text = String(inputs.recipe ?? "").replace(/[½⅓⅔¼¾⅛]/g, (mark) => FRACTIONS[mark]);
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
      const perCup = INGREDIENTS.find(([pattern]) => pattern.test(rest.toLowerCase()))?.[1];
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
