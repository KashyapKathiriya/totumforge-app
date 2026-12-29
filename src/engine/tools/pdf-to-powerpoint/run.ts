import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { readContent } from "../../core/pdf-content";
import { count } from "../../core/text";
import { writeSlides } from "./pptx-write";

const TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const { pages, skipped } = await readContent(file, {
    password: String(options.password),
    fix: "Type its password under More options.",
    pictures: Boolean(options.pictures),
    signal,
    progress,
    most: 300,
  });
  if (!pages.some((page) => page.runs.length || page.pictures.length))
    throw new ToolError("invalid_input", `${file.name} has no text or pictures. It may be empty.`, { fix: "Add a PDF with something on its pages." });
  const blob = new Blob([writeSlides(pages)], { type: TYPE });
  const facts = [count(pages.length, "slide"), formatBytes(blob.size)];
  if (skipped) facts.push(`${count(skipped, "picture")} could not be carried over`);
  return { kind: "file", file: { name: `${safeName(baseName(file.name))}.pptx`, blob, type: TYPE }, facts };
};
