import { describe, expect, test } from "vitest";
import { cleanOptions, defaultOptions } from "@/engine/core/contract";
import { DECLARATIONS } from "@/engine/registry.generated";

const unique = (values: string[]) => expect(new Set(values).size).toBe(values.length);

test("slugs and catalogue references are unique", () => {
  unique(DECLARATIONS.map((tool) => tool.slug));
  unique(DECLARATIONS.map((tool) => tool.ref));
  unique(DECLARATIONS.flatMap((tool) => tool.commands?.map((command) => command.name) ?? []));
});

test("the first ten tools keep their addresses", () => {
  expect(DECLARATIONS.map((tool) => tool.slug)).toEqual(
    expect.arrayContaining([
      "json-formatter",
      "base64-converter",
      "url-encoder",
      "uuid-generator",
      "word-counter",
      "text-cleaner",
      "password-generator",
      "image-converter",
      "pdf-merge",
      "ocr-extract",
    ]),
  );
});

describe.each(DECLARATIONS)("$name", (tool) => {
  test("is plain data", () => expect(JSON.parse(JSON.stringify(tool))).toEqual(tool));

  test("has unique ids and usable defaults", () => {
    unique(tool.inputs.map((input) => input.id));
    unique(tool.options.map((option) => option.id));
    expect(cleanOptions(tool, defaultOptions(tool))).toEqual(defaultOptions(tool));
  });

  test("only depends on options that exist", () => {
    for (const { when } of tool.options) if (when) expect(tool.options.map((o) => o.id)).toContain(when.option);
    for (const command of tool.commands ?? []) {
      expect(cleanOptions(tool, command.options)).toMatchObject(command.options ?? {});
      if (command.argument) expect(tool.options.map((o) => o.id)).toContain(command.argument);
    }
  });

  test("can be found and is honest about downloads", () => {
    expect(tool.aliases.length).toBeGreaterThan(1);
    expect(tool.aliases.every((alias) => alias === alias.toLowerCase())).toBe(true);
    expect(tool.network === "assets").toBe(Boolean(tool.asset));
  });
});

test("cleanOptions repairs bad values", () => {
  const tool = DECLARATIONS.find((t) => t.slug === "password-generator")!;
  expect(cleanOptions(tool, { length: 9999, count: "x", upper: "yes", gone: 1 })).toEqual({ ...defaultOptions(tool), length: 128 });
});
