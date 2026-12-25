import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "cooking-converter",
  ref: "CAL-20",
  name: "Cooking converter",
  description: "Turn cups into grams and scale a recipe",
  category: "calculate",
  aliases: ["cups to grams", "recipe scaler", "baking", "tablespoons", "kitchen"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "recipe",
      kind: "text",
      label: "Ingredients",
      placeholder: "2 cups flour",
      sample: "2 1/4 cups flour\n3/4 cup brown sugar\n1 cup butter\n2 eggs\n1 tsp baking soda",
      format: "wrap",
    },
  ],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Convert to",
      default: "g",
      choices: [
        { value: "g", label: "Grams" },
        { value: "cups", label: "Cups" },
        { value: "ml", label: "ml" },
        { value: "same", label: "Keep" },
      ],
    },
    { id: "scale", type: "text", label: "Scale by", default: "1", hint: "2 doubles the recipe, 0.5 halves it" },
  ],
});
