import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "gpa-calculator",
  ref: "CAL-33",
  name: "GPA calculator",
  description: "Work out a grade average weighted by credits",
  category: "calculate",
  aliases: ["sgpa calculator", "grade point average", "credits", "semester gpa", "college gpa"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "courses",
      kind: "text",
      label: "One course on each line: name, grade, credits",
      placeholder: "Maths, A, 4",
      sample: "Maths, A, 4\nPhysics, B+, 3\nEnglish, A-, 2\nLab, B, 1",
      format: "plain",
    },
  ],
  options: [
    {
      id: "scale",
      type: "choice",
      label: "Scale",
      default: "4",
      choices: [
        { value: "4", label: "Letters, out of 4" },
        { value: "10", label: "Points, out of 10" },
      ],
    },
  ],
});
