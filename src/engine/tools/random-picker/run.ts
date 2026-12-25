import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

/** A whole number from 0 up to, not including, the limit, each equally likely. */
function below(limit: number) {
  const fair = Math.floor(0x1_0000_0000 / limit) * limit;
  const random = new Uint32Array(1);
  do crypto.getRandomValues(random);
  while (random[0] >= fair);
  return random[0] % limit;
}
function shuffle(items: string[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.list ?? "").trim();
  const dice = /^(\d{0,3})d(\d{1,4})$/i.exec(text);
  if (dice) {
    const [times, sides] = [Number(dice[1] || 1), Number(dice[2])];
    if (times < 1 || times > 100 || sides < 2)
      throw new ToolError("invalid_input", "Roll 1 to 100 dice with at least 2 sides.", { fix: "Write it like 2d6." });
    const rolls = Array.from({ length: times }, () => below(sides) + 1);
    return textOutput(rolls.join(", "), [`Total ${rolls.reduce((a, b) => a + b, 0)}`, `${times}d${sides}`]);
  }
  const items = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!items.length)
    throw new ToolError("invalid_input", "There is nothing to pick from.", { fix: "Write one choice on each line, or dice such as 2d6." });
  const total = items.length;
  const wanted = Number(options.count);
  shuffle(items);
  if (options.action === "teams") {
    const teams = Math.min(Math.max(wanted, 2), total);
    const lists = Array.from({ length: teams }, (_, t) => `Team ${t + 1}\n${items.filter((_item, i) => i % teams === t).join("\n")}`);
    return textOutput(lists.join("\n\n"), [count(teams, "team"), count(total, "person", "people")]);
  }
  const picked = options.action === "shuffle" ? items : items.slice(0, wanted);
  return textOutput(picked.join("\n"), [`${picked.length} of ${total}`]);
};
