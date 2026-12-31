/** A small project of code files, and what is done to them before they run. No DOM, so it could run anywhere. */
import { transform } from "sucrase";

export interface CodeFile {
  name: string;
  text: string;
}
export interface Project {
  files: CodeFile[];
  open: string;
}
export type Language = "javascript" | "typescript" | "python" | "data";

export const MOST_FILES = 50;
export const MOST_TEXT = 500_000;

export const languageOf = (name: string): Language => (/\.py$/i.test(name) ? "python" : /\.(ts|mts)$/i.test(name) ? "typescript" : /\.(js|mjs)$/i.test(name) ? "javascript" : "data");

/** A file name with no folders climbing out and nothing odd in it. Null when it cannot be used. */
export function cleanName(name: string): string | null {
  const clean = name.trim().replace(/^\.\//, "");
  return /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/.test(clean) && clean.length <= 100 ? clean : null;
}

export const sampleProject = (): Project => ({
  open: "main.ts",
  files: [
    {
      name: "main.ts",
      text: 'import { greet } from "./greet";\n\nconst names: string[] = ["Ada", "Linus", "Grace"];\nfor (const name of names) console.log(greet(name));\n\nawait new Promise((done) => setTimeout(done, 200));\nconsole.log("done");\n',
    },
    { name: "greet.ts", text: "export const greet = (name: string): string => `Hello, ${name}!`;\n" },
    { name: "main.py", text: 'from helpers import squares\n\nprint("Squares:", squares(8))\nname = input()\nprint("Hello,", name or "stranger")\n' },
    { name: "helpers.py", text: "def squares(n):\n    return [i * i for i in range(n)]\n" },
  ],
});

export function cleanProject(value: unknown): Project {
  const raw = (value && typeof value === "object" ? value : {}) as { files?: unknown; open?: unknown };
  if (!Array.isArray(raw.files)) return sampleProject();
  const files: CodeFile[] = [];
  for (const item of raw.files.slice(0, MOST_FILES)) {
    const file = (item ?? {}) as { name?: unknown; text?: unknown };
    const name = typeof file.name === "string" ? cleanName(file.name) : null;
    if (!name || files.some((f) => f.name === name)) continue;
    files.push({ name, text: typeof file.text === "string" ? file.text.slice(0, MOST_TEXT) : "" });
  }
  if (!files.length) files.push({ name: "main.js", text: "" });
  return { files, open: files.some((f) => f.name === raw.open) ? String(raw.open) : files[0]!.name };
}

/**
 * JavaScript and TypeScript files as CommonJS, which the runner can put together without a server.
 * Data files stay as they are. Throws with the file's name when one cannot be read.
 */
export function compile(files: CodeFile[]): Record<string, string> {
  return Object.fromEntries(
    files
      .filter((f) => languageOf(f.name) !== "python")
      .map((file) => {
        const language = languageOf(file.name);
        if (language === "data") return [file.name, file.text];
        try {
          const { code } = transform(file.text, { transforms: language === "typescript" ? ["typescript", "imports"] : ["imports"], disableESTransforms: true, production: true });
          return [file.name, code];
        } catch (error) {
          throw new Error(`${file.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }),
  );
}
