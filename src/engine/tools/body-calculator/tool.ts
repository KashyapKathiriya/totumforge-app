import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "body-calculator",
  ref: "CAL-23",
  name: "BMI and daily energy",
  description: "Estimate BMI and daily energy use",
  category: "calculate",
  aliases: ["bmi", "bmr", "tdee", "calories", "body mass index", "healthy weight", "bmi calculator"],
  layout: "transform",
  network: "none",
  sensitive: true,
  inputs: [
    { id: "weight", kind: "text", label: "Weight", placeholder: "70 kg or 154 lb", sample: "70 kg", field: "text" },
    { id: "height", kind: "text", label: "Height", placeholder: "175 cm or 5 ft 9 in", sample: "175 cm", field: "text" },
    { id: "age", kind: "text", label: "Age", placeholder: "30", sample: "30", field: "text" },
  ],
  options: [
    {
      id: "sex",
      type: "choice",
      label: "Sex used by the formula",
      default: "female",
      choices: [
        { value: "female", label: "Female" },
        { value: "male", label: "Male" },
      ],
    },
    {
      id: "activity",
      type: "choice",
      label: "Activity",
      default: "light",
      choices: [
        { value: "sedentary", label: "Little exercise" },
        { value: "light", label: "1 to 3 days a week" },
        { value: "moderate", label: "3 to 5 days a week" },
        { value: "active", label: "6 to 7 days a week" },
        { value: "extra", label: "Hard physical work" },
      ],
    },
    {
      id: "units",
      type: "choice",
      label: "Units",
      default: "metric",
      choices: [
        { value: "metric", label: "Metric" },
        { value: "us", label: "US" },
      ],
    },
  ],
});
