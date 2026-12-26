import { defineTool, type Option } from "../../core/contract";
import { PAPER_CHOICES } from "../../core/pdf-choices";

const only = (...is: string[]): Option["when"] => ({ option: "kind", is });

export default defineTool({
  slug: "printable-paper",
  ref: "DAY-16",
  name: "Printable paper",
  description: "Print grid, dot, ruled, music or calendar PDFs",
  category: "everyday",
  aliases: ["graph paper", "dot grid", "lined paper", "sheet music", "printable calendar"],
  layout: "generator",
  network: "none",
  inputs: [],
  options: [
    {
      id: "kind",
      type: "choice",
      label: "Paper with",
      default: "grid",
      choices: [
        { value: "grid", label: "Squares" },
        { value: "dots", label: "Dots" },
        { value: "lines", label: "Lines" },
        { value: "music", label: "Music staves" },
        { value: "calendar", label: "Calendar" },
      ],
    },
    { id: "paper", type: "choice", label: "Paper size", default: "a4", choices: PAPER_CHOICES },
    {
      id: "turn",
      type: "choice",
      label: "Orientation",
      default: "portrait",
      choices: [
        { value: "portrait", label: "Portrait" },
        { value: "landscape", label: "Landscape" },
      ],
    },
    { id: "spacing", type: "range", label: "Spacing", default: 5, min: 2, max: 20, unit: "mm", when: only("grid", "dots", "lines") },
    { id: "staff", type: "range", label: "Gap between lines", default: 2, min: 1, max: 4, unit: "mm", when: only("music") },
    { id: "marginLine", type: "switch", label: "Margin line", default: false, when: only("lines") },
    { id: "year", type: "text", label: "Year", default: "", placeholder: "This year", when: only("calendar") },
    {
      id: "month",
      type: "choice",
      label: "Month",
      default: "0",
      choices: [
        { value: "0", label: "This month" },
        ...["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map(
          (label, i) => ({ value: String(i + 1), label }),
        ),
      ],
      when: only("calendar"),
    },
    { id: "wholeYear", type: "switch", label: "Whole year, one month a page", default: false, when: only("calendar") },
    {
      id: "weekStart",
      type: "choice",
      label: "Week starts",
      default: "monday",
      choices: [
        { value: "monday", label: "Monday" },
        { value: "sunday", label: "Sunday" },
      ],
      when: only("calendar"),
    },
    { id: "pages", type: "range", label: "Pages", default: 1, min: 1, max: 50, typed: true, when: only("grid", "dots", "lines", "music") },
    { id: "margin", type: "range", label: "Margins", default: 10, min: 0, max: 30, unit: "mm" },
    { id: "color", type: "color", label: "Line color", default: "#9aa7b4" },
  ],
});
