import type { FileItem, RunTool } from "../../core/contract";
import { convert } from "../../convert/run";

export const run: RunTool = (inputs, options, context) => convert((inputs.files as FileItem[])[0], String(options.to), options, context);
