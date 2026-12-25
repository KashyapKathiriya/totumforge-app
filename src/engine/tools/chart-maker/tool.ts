import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "chart-maker",
  ref: "DAT-08",
  name: "Chart maker",
  description: "Turn a table into a chart as SVG or PNG",
  category: "data",
  aliases: ["graph", "bar chart", "line chart", "scatter plot", "histogram", "csv to chart"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [],
});
