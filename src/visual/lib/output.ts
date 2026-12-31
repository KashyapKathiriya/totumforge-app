import type { EngineFile, Output } from "@/bridge";
import { platform } from "@/platform/current";
import { toast } from "./ui";

/** The output as text, or null when it is a file. */
export function outputText(output: Output): string | null {
  if (output.kind === "text") return output.value;
  if (output.kind === "record") return output.rows.map((row) => `${row.label}: ${row.value}`).join("\n");
  if (output.kind === "diff") return output.patch;
  return null;
}
/** The ending for a download of that text. */
export const textExtension = (output: Output) =>
  output.kind === "diff" ? "patch" : output.kind === "text" && output.format === "json" ? "json" : "txt";

export async function copyText(text: string, message = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    // Pages opened over plain http have no clipboard access. The older command still works there.
    const area = document.createElement("textarea");
    area.value = text;
    (document.querySelector("[data-slot=dialog-content]") ?? document.body).append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    toast(copied ? message : "The browser blocked copying. Select the text and copy it by hand.");
  }
}

export async function downloadFile(file: EngineFile) {
  try {
    await platform.saveFile(file);
  } catch (error) {
    console.error("save:", error);
    toast(`${file.name} could not be saved.`);
  }
}

/** A short pause between files, because browsers can drop downloads that start at the same moment. */
export async function downloadFiles(files: EngineFile[]) {
  for (const [i, file] of files.entries()) {
    if (i) await new Promise((resolve) => setTimeout(resolve, 250));
    await downloadFile(file);
  }
}

export const downloadText = (text: string, name: string) => downloadFile({ name, blob: new Blob([text], { type: "text/plain;charset=utf-8" }) });

export function chooseFiles({ multiple = false, accept = "" }, onFiles: (files: EngineFile[]) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = multiple;
  input.accept = accept;
  input.onchange = () => {
    if (input.files?.length) onFiles(toEngineFiles(input.files));
  };
  input.click();
}
export const toEngineFiles = (files: Iterable<File>): EngineFile[] => [...files].map((file) => ({ name: file.name, blob: file }));
