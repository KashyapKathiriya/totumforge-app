import type { Options, Plugin } from "prettier";
import { ToolError, type RunTool } from "../../core/contract";
import { byteLength, count, textOutput } from "../../core/text";

const LONGEST = 500_000;

const LANGUAGES: Record<string, { parser: string; plugins: () => Promise<unknown>[] }> = {
  javascript: { parser: "babel", plugins: () => [import("prettier/plugins/babel"), import("prettier/plugins/estree")] },
  typescript: { parser: "typescript", plugins: () => [import("prettier/plugins/typescript"), import("prettier/plugins/estree")] },
  html: {
    parser: "html",
    // The others format the scripts and styles inside the page.
    plugins: () => [
      import("prettier/plugins/html"),
      import("prettier/plugins/babel"),
      import("prettier/plugins/estree"),
      import("prettier/plugins/postcss"),
    ],
  },
  css: { parser: "css", plugins: () => [import("prettier/plugins/postcss")] },
  scss: { parser: "scss", plugins: () => [import("prettier/plugins/postcss")] },
  less: { parser: "less", plugins: () => [import("prettier/plugins/postcss")] },
  json: { parser: "json", plugins: () => [import("prettier/plugins/babel"), import("prettier/plugins/estree")] },
  graphql: { parser: "graphql", plugins: () => [import("prettier/plugins/graphql")] },
  markdown: { parser: "markdown", plugins: () => [import("prettier/plugins/markdown")] },
  yaml: { parser: "yaml", plugins: () => [import("prettier/plugins/yaml")] },
};

export const load = () => Promise.all([import("prettier/standalone"), ...Object.values(LANGUAGES).flatMap((language) => language.plugins())]);

export const run: RunTool = async (inputs, options) => {
  const source = String(inputs.code ?? "");
  if (!source.trim()) throw new ToolError("invalid_input", "There is no code to format.", { fix: "Paste some code." });
  if (source.length > LONGEST) throw new ToolError("too_large", "The code is longer than 500,000 characters.", { fix: "Format one file at a time." });

  const language = LANGUAGES[String(options.language)];
  const prettier = await import("prettier/standalone");
  const settings: Options = {
    parser: language.parser,
    plugins: (await Promise.all(language.plugins())) as Plugin[],
    useTabs: options.indent === "tab",
    tabWidth: options.indent === "4" ? 4 : 2,
    printWidth: Number(options.width),
    semi: Boolean(options.semi),
    singleQuote: Boolean(options.single),
    trailingComma: options.commas as Options["trailingComma"],
    bracketSpacing: Boolean(options.spacing),
    proseWrap: options.prose as Options["proseWrap"],
  };

  let output: string;
  try {
    output = await prettier.format(source, settings);
  } catch (error) {
    if (error instanceof RangeError)
      throw new ToolError("too_large", "The code is nested too deeply to format.", { fix: "Format a smaller part of it." });
    const { loc, message = String(error) } = error as { loc?: { start?: { line: number; column: number } }; message?: string };
    const at = loc?.start && Number.isFinite(loc.start.line) ? { line: loc.start.line, column: Math.max(1, loc.start.column) } : undefined;
    throw new ToolError(
      "invalid_input",
      at ? `The code cannot be read. It breaks at line ${at.line}, column ${at.column}.` : "The code cannot be read.",
      {
        fix: "Check the language choice, then look for a missing bracket or quote there.",
        at,
        details: message.slice(0, 800),
      },
    );
  }
  output = output.replace(/\n$/, "");
  return textOutput(output, [count(output.split("\n").length, "line"), count(byteLength(output), "byte")]);
};
