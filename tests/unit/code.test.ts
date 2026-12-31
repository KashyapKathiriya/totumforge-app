import { describe, expect, it } from "vitest";
import { cleanName, cleanProject, compile, sampleProject } from "@/engine/code/project";

describe("code sandbox", () => {
  it("compiles TypeScript and imports to what the runner can join", () => {
    const made = compile([...sampleProject().files, { name: "d.json", text: "{}" }]);
    expect(Object.keys(made)).toEqual(["main.ts", "greet.ts", "d.json"]);
    expect(made["main.ts"]).toContain("require('./greet')");
    expect(made["main.ts"]).not.toContain("string[]");
    expect(() => compile([{ name: "bad.ts", text: "const = 1" }])).toThrow("bad.ts:");
  });
  it("keeps only file names that stay inside the project", () => {
    expect(cleanName("./a/b.ts")).toBe("a/b.ts");
    for (const bad of ["../a", "/etc/x", "a//b", "", "a b"]) expect(cleanName(bad)).toBeNull();
    expect(cleanProject({ files: [{ name: "../x", text: "1" }], open: "x" })).toEqual({ files: [{ name: "main.js", text: "" }], open: "main.js" });
  });
});
