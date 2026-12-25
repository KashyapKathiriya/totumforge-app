import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "data-size",
  ref: "CAL-04",
  name: "Data size and transfer time",
  description: "Convert KB and KiB, and time a download",
  category: "calculate",
  aliases: ["file size", "mb to mib", "bandwidth", "download time", "megabits"],
  layout: "transform",
  network: "none",
  inputs: [
    { id: "size", kind: "text", label: "Size", placeholder: "4.7 GB", sample: "4.7 GB", field: "text" },
    { id: "speed", kind: "text", label: "Speed", placeholder: "100 Mbps (optional)", sample: "100 Mbps", field: "text", optional: true },
  ],
  options: [],
});
