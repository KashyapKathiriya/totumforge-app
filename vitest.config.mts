import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The build for Node writes a book's pictures to disk. Tests use the one the browser gets.
      "@lingo-reader/mobi-parser": fileURLToPath(new URL("./node_modules/@lingo-reader/mobi-parser/dist/index.browser.mjs", import.meta.url)),
    } },
  test: { include: ["tests/unit/**/*.test.ts"], setupFiles: ["tests/unit/setup.ts"] },
});
