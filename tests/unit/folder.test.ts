import { describe, expect, it } from "vitest";
import { backupName, mirrorNames, rotate } from "@/engine/backup/folder";
import { mirrorOf } from "@/engine/backup/mirror";

describe("the backup folder", () => {
  it("keeps the last ten and touches nothing else", async () => {
    const files = new Set(["notes.txt", "totumforge-mine.totum"]);
    const folder = { list: async () => [...files], write: async (name: string) => void files.add(name), remove: async (name: string) => void files.delete(name) };
    for (let day = 1; day <= 12; day++) await rotate(folder, new Blob(), new Date(Date.UTC(2026, 0, day, 10, 5, 6)));
    expect(files.size).toBe(12);
    expect(files.has("notes.txt") && files.has("totumforge-mine.totum")).toBe(true);
    expect(files.has(backupName(new Date(Date.UTC(2026, 0, 1, 10, 5, 6))))).toBe(false);
    expect(files.has("totumforge-2026-01-12-100506.totum")).toBe(true);
  });
  it("names mirrored files safely and apart", () => {
    const names = mirrorNames([
      { id: "a", name: "../Plan: Q1", extension: "svg" },
      { id: "b", name: "../plan: q1", extension: "svg" },
      { id: "c", name: "...", extension: "md" },
    ]);
    expect([...names.values()]).toEqual(["Plan Q1.svg", "plan q1 (2).svg", "Untitled.md"]);
  });
  it("turns a file into the ordinary form of its kind", () => {
    expect(mirrorOf("markdown", "# Hi")).toEqual({ extension: "md", data: "# Hi" });
    expect(mirrorOf("flowchart", { nonsense: 1 })).toBeNull();
    expect(mirrorOf("passwordvault", new Uint8Array(3))).toBeNull();
  });
});
