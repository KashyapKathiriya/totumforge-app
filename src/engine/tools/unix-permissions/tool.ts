import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "unix-permissions",
  ref: "DEV-27",
  name: "Unix permissions",
  description: "Read and write file modes such as 755 and rwxr-xr-x",
  category: "developer",
  aliases: ["chmod", "file mode", "octal permissions", "rwx"],
  layout: "transform",
  network: "none",
  inputs: [{ id: "mode", kind: "text", label: "Mode", placeholder: "755 or rwxr-xr-x", sample: "754", field: "text" }],
  options: [],
});
