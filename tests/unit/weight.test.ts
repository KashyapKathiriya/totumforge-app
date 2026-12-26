import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every page loads what the interface imports from the engine. A library that slips in there, even
 * for one constant, is downloaded by every visitor. This follows those imports and names any package.
 */
describe("what every page loads from the engine", () => {
  it("brings no library with it", () => {
    const seen = new Set<string>();
    const packages: string[] = [];
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const source = readFileSync(file, "utf8");
      // Type imports are dropped when built, so they cost nothing.
      for (const [, path] of source.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;"]*?\sfrom\s+)?"([^"]+)"/gm)) {
        if (path.startsWith(".")) visit(resolve(dirname(file), `${path}.ts`));
        else if (path.startsWith("@/")) visit(join("src", `${path.slice(2)}.ts`));
        else packages.push(`${path} in ${file}`);
      }
    };
    visit(resolve("src/bridge/index.ts"));
    expect(seen.size).toBeGreaterThan(270);
    expect(packages).toEqual([]);
  });
});
