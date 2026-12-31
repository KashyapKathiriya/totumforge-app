import { describe, expect, it } from "vitest";
import { best, daysBefore, streak, toCsv, toggle } from "@/engine/habits";

describe("habits", () => {
  const habit = { id: "a", name: "=Read", done: ["2027-02-28", "2027-03-01", "2027-03-02", "2027-01-05"] };
  it("counts runs of days across months, and keeps today's open", () => {
    expect(daysBefore("2027-03-01", 1)).toBe("2027-02-28");
    expect(streak(habit, "2027-03-03")).toBe(3);
    expect(streak(habit, "2027-03-02")).toBe(3);
    expect(streak(habit, "2027-03-04")).toBe(0);
    expect(best(habit)).toBe(3);
    expect(toggle(habit, "2027-03-02").done).not.toContain("2027-03-02");
    expect(toCsv([habit]).split("\n")[1]).toBe(`"'=Read",2027-01-05`);
  });
});
