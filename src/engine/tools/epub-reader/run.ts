import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { blocksToMarkdown, blocksToText } from "../../core/html-blocks";
import { count, textOutput } from "../../core/text";
import { readBook } from "./book";

/** Returns the whole book. The screen shows it and saves it as text or Markdown. */
export const run: RunTool = async (inputs) => {
  const [file] = (inputs.files ?? []) as FileItem[];
  if (!file) throw new ToolError("invalid_input", "There is no book yet.", { fix: "Add an .epub file." });
  const book = await readBook(file);
  const chapters = book.chapters.map(({ title, blocks }) => ({
    title,
    blocks,
    text: blocksToText(blocks),
    // Pictures would make the text file huge, so only their descriptions stay.
    markdown: blocksToMarkdown(blocks.filter((b) => b.type !== "image")),
  }));
  return textOutput(JSON.stringify({ details: book.details, cover: book.cover, chapters }), [count(chapters.length, "chapter")], "json");
};
