import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const KG_PER_LB = 0.45359237;
const M_PER_IN = 0.0254;
const ACTIVITY: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, extra: 1.9 };

const bad = (what: string, text: string, fix: string) => new ToolError("invalid_input", `“${text.slice(0, 30)}” is not ${what}.`, { fix });

/** Kilograms. A bare number is in the chosen units. */
function readWeight(text: string, us: boolean) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(kg|kgs|kilos?|kilograms?|lb|lbs|pounds?)?$/i.exec(text);
  const stone = /^(\d+)\s*st(?:one)?\s*(?:(\d+(?:\.\d+)?)\s*(?:lb|lbs)?)?$/i.exec(text);
  let kg = NaN;
  if (stone) kg = (Number(stone[1]) * 14 + Number(stone[2] ?? 0)) * KG_PER_LB;
  else if (match) {
    const unit = match[2]?.toLowerCase() ?? (us ? "lb" : "kg");
    kg = Number(match[1].replace(",", ".")) * (/^(lb|pound)/.test(unit) ? KG_PER_LB : 1);
  }
  if (!(kg >= 25 && kg <= 400)) throw bad("a weight this tool can use", text, "Write it like 70 kg, 154 lb or 11 st 2.");
  return kg;
}

/** Metres. */
function readHeight(text: string, us: boolean) {
  let metres = NaN;
  const feet = /^(\d)\s*(?:ft|feet|foot|'|′)\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inches|inch|"|″|'')?)?$/i.exec(text);
  const single = /^(\d+(?:[.,]\d+)?)\s*(cm|m|in|inches|inch)?$/i.exec(text);
  if (feet && Number(feet[2] ?? 0) < 12) metres = (Number(feet[1]) * 12 + Number(feet[2] ?? 0)) * M_PER_IN;
  else if (single) {
    const number = Number(single[1].replace(",", "."));
    const unit = single[2]?.toLowerCase() ?? (us ? "in" : number < 3 ? "m" : "cm");
    metres = number * (unit === "cm" ? 0.01 : unit === "m" ? 1 : M_PER_IN);
  }
  if (!(metres >= 1 && metres <= 2.5)) throw bad("a height this tool can use", text, "Write it like 175 cm, 1.75 m or 5 ft 9 in.");
  return metres;
}

export const run: RunTool = (inputs, options) => {
  const us = options.units === "us";
  const [weightText, heightText, ageText] = [inputs.weight, inputs.height, inputs.age].map((v) => String(v ?? "").trim());
  const kg = readWeight(weightText, us);
  const metres = readHeight(heightText, us);
  const age = Number(ageText);
  if (!/^\d{1,3}$/.test(ageText) || age < 18 || age > 120)
    throw bad("an adult age", ageText, "Write whole years from 18 to 120. Children need growth charts instead.");

  const bmi = kg / metres ** 2;
  const shown = Math.round(bmi * 10) / 10;
  const band = shown < 18.5 ? "Underweight" : shown < 25 ? "Healthy range" : shown < 30 ? "Overweight" : "Obesity";
  const weight = (value: number) => (us ? `${Math.round(value / KG_PER_LB)} lb` : `${(Math.round(value * 10) / 10).toFixed(1)} kg`);
  // Mifflin-St Jeor equation.
  const resting = 10 * kg + 625 * metres - 5 * age + (options.sex === "male" ? 5 : -161);
  const daily = resting * ACTIVITY[String(options.activity)];
  const energy = (value: number) => `${(Math.round(value / 10) * 10).toLocaleString("en")} kcal (${Math.round((value * 4.184) / 10) * 10} kJ)`;

  return recordOutput(
    [
      ["BMI", shown.toFixed(1)],
      ["BMI group", band],
      ["Healthy weight for this height", `${weight(18.5 * metres ** 2)} to ${weight(24.9 * metres ** 2)}`],
      ["Energy at rest", `${energy(resting)} a day`],
      ["Energy used", `${energy(daily)} a day`],
    ],
    [
      "Estimates only, not medical advice",
      "BMI does not tell muscle from fat",
      ...(age < 20 ? ["Under 20, BMI groups are read from age charts"] : []),
    ],
  );
};
