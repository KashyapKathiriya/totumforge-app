import type { OptionValues, Sample } from "../../core/contract";

const gives = (recipe: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${recipe} ${JSON.stringify(options)}`,
  inputs: { recipe },
  options,
  expect,
});

const samples: Sample[] = [
  gives("2 cups flour", "250 g flour"),
  gives("1,000 g flour", "8 cups flour", { to: "cups" }),
  gives("1,5 cups milk", "355 ml milk", { to: "ml" }),
  gives("1 1/2 cups sugar", "300 g sugar"),
  gives("½ cup butter, soft", "113 g butter, soft"),
  gives("200 g sugar", "1 cup sugar", { to: "cups" }),
  gives("1 cup milk", "237 ml milk", { to: "ml" }),
  gives("2 eggs\nBake until golden.", "4 eggs\nBake until golden.", { to: "same", scale: "2" }),
  gives("1 tsp salt", "1/2 tsp salt", { to: "same", scale: "0.5" }),
  gives("2-3 tbsp honey", "42.5-63.8 g honey"),
  gives("1 cup walnuts", "1 cup walnuts"),
  { name: "no amounts", inputs: { recipe: "salt to taste" }, error: "invalid_input" },
  { name: "empty", inputs: { recipe: "" }, error: "invalid_input" },
];
export default samples;
