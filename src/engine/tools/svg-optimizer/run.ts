import { optimize, type Config } from "svgo/browser";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { outputName } from "../../core/picture";
import { byteLength } from "../../core/text";

const MAX_BYTES = 10 * 1024 * 1024;
type Plugins = NonNullable<Config["plugins"]>;

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > MAX_BYTES)
    throw new ToolError("too_large", `${file.name} is ${formatBytes(file.blob.size)}.`, { fix: "Use an SVG up to 10 MB." });
  const source = await file.blob.text();
  const notSvg = (details?: string) =>
    new ToolError("invalid_input", `${file.name} is not a readable SVG drawing.`, { fix: "Export it again as SVG from your drawing app.", details });
  if (!/<svg[\s>/]/i.test(source)) throw notSvg();

  const preset = String(options.level);
  const ids = options.ids ? { cleanupIds: false as const } : {};
  const plugins: Plugins =
    preset === "light"
      ? ["removeDoctype", "removeXMLProcInst", "removeComments", "removeMetadata", "removeEditorsNSData", "cleanupAttrs"]
      : [{ name: "preset-default", params: { overrides: { ...ids } } }];
  if (preset === "strong") plugins.push("removeDimensions");
  if (options.scripts) plugins.push("removeScripts");
  let data: string;
  try {
    ({ data } = optimize(source, {
      multipass: preset !== "light",
      floatPrecision: preset === "strong" ? 1 : 3,
      js2svg: { pretty: Boolean(options.pretty), indent: 2 },
      plugins,
    }));
  } catch (error) {
    throw notSvg(error instanceof Error ? error.message : undefined);
  }
  const before = byteLength(source);
  const after = byteLength(data);
  const change = Math.round((1 - after / before) * 100);
  const blob = new Blob([data], { type: "image/svg+xml" });
  const facts = [`${formatBytes(before)} to ${formatBytes(after)}`, change >= 0 ? `${change}% smaller` : `${-change}% larger`];
  if (!options.scripts && /<script|\son\w+\s*=/i.test(data)) facts.push("Contains scripts");
  return { kind: "file", file: { name: outputName(file, "-optimized", blob.type), blob, type: blob.type }, facts };
};
