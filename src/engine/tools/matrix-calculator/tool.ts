import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "matrix-calculator",
  ref: "CAL-14",
  name: "Matrix calculator",
  description: "Multiply, invert and solve matrices",
  category: "calculate",
  aliases: ["linear algebra", "determinant", "inverse matrix", "linear equations", "rref"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "a", kind: "text", label: "Matrix A", placeholder: "One row on each line", sample: "2 1 -1\n-3 -1 2\n-2 1 2", format: "code" },
    {
      id: "b",
      kind: "text",
      label: "Matrix B",
      placeholder: "One row on each line",
      sample: "8\n-11\n-3",
      format: "code",
      when: { option: "operation", is: ["multiply", "add", "subtract", "solve"] },
    },
  ],
  options: [
    {
      id: "operation",
      type: "choice",
      label: "Do",
      default: "solve",
      choices: [
        { value: "solve", label: "Solve A·x = B" },
        { value: "multiply", label: "A × B" },
        { value: "add", label: "A + B" },
        { value: "subtract", label: "A − B" },
        { value: "inverse", label: "Inverse of A" },
        { value: "determinant", label: "Determinant of A" },
        { value: "transpose", label: "Transpose of A" },
        { value: "rank", label: "Rank of A" },
        { value: "rref", label: "Reduced row form of A" },
      ],
    },
    { id: "digits", type: "range", label: "Digits", default: 6, min: 2, max: 15 },
  ],
});
