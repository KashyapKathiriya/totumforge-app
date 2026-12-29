import { describe, expect, it } from "vitest";
import { cleanOrg, layoutOrg, orgCsv, orgSvg, readOrg } from "@/engine/diagram/org";
import { boardSvg, readBoard } from "@/engine/plan/board";
import { cleanSchedule, critical } from "@/engine/plan/schedule";

const csv = (text: string) => readOrg(new TextEncoder().encode(text), "team.csv")!;

describe("org chart", () => {
  const org = csv("Name,Title,Reports to\nA,Head,\nB,Lead,A\nC,One,B\nD,Two,B\nE,Three,B\nF,Peer,A\n");
  it("reads a table, lays it out without overlap and writes it back", () => {
    const { boxes, width } = layoutOrg(org.people);
    expect(boxes).toHaveLength(6);
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(Math.abs(a.x - b.x) >= 168 || Math.abs(a.y - b.y) >= 56).toBe(true);
    expect(width).toBeLessThan(600);
    expect(csv(orgCsv(org)).people.map((p) => [p.name, p.boss])).toEqual(org.people.map((p) => [p.name, p.boss]));
    expect(orgSvg(org)).not.toContain("NaN");
  });
  it("cuts loops and unknown managers", () => {
    const loop = cleanOrg({ people: [{ id: "a", boss: "b" }, { id: "b", boss: "a" }, { id: "c", boss: "z" }] })!;
    expect(loop.people.filter((p) => !p.boss).length).toBeGreaterThanOrEqual(2);
    expect(layoutOrg(loop.people).boxes).toHaveLength(3);
    expect(readOrg(new TextEncoder().encode("x,y\n1,2"), "a.csv")).toBeNull();
  });
});

describe("critical path", () => {
  it("is the chain that sets the end date", () => {
    const task = (id: string, days: number, after?: string) => ({ id, start: "2027-01-01", days, after });
    const plan = cleanSchedule({ tasks: [task("a", 3), task("b", 5, "a"), task("c", 1, "a"), task("d", 2)] })!;
    expect([...critical(plan.tasks)].sort()).toEqual(["a", "b"]);
  });
});

describe("board picture", () => {
  it("draws every column with its cards", () => {
    const svg = boardSvg(readBoard("## A <one>\n- first & last\n## B\n## C\n")!, 2);
    expect(svg).toContain("A &lt;one&gt;");
    expect(svg).toContain("first &amp; last");
    expect(svg).not.toContain("NaN");
  });
});
