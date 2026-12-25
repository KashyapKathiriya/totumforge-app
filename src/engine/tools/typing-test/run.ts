import type { RunTool } from "../../core/contract";
import { textOutput } from "../../core/text";

// An interactive screen. There is nothing to run.
export const run: RunTool = () => textOutput("", []);
