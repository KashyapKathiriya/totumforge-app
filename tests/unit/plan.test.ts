import { describe, expect, it } from "vitest";
import { boardCsv, boardMarkdown, moveCard, readBoard } from "@/engine/plan/board";
import { chart, cleanSchedule, isDate, place, readSchedule, scheduleCsv, scheduleMermaid, scheduleSvg, toDate, wouldLoop, type Schedule } from "@/engine/plan/schedule";

const plan: Schedule = cleanSchedule({
  name: "Plan",
  tasks: [
    { id: "a", title: "Dig: deep", start: "2027-01-04", days: 3, done: 100, lane: "Ground" },
    { id: "b", title: "=Pour", start: "2027-01-01", days: 2, after: "a", lane: "Ground" },
    { id: "c", title: "Open", start: "2027-01-12", days: 0, lane: "End" },
  ],
})!;

describe("schedule", () => {
  it("starts a task after the one it waits for", () => {
    expect(place(plan.tasks).map((t) => [toDate(t.from), toDate(t.to)])).toEqual([
      ["2027-01-04", "2027-01-07"],
      ["2027-01-07", "2027-01-09"],
      ["2027-01-12", "2027-01-12"],
    ]);
  });
  it("survives tasks that wait on each other", () => {
    expect(wouldLoop(plan.tasks, "a", "b")).toBe(true);
    expect(wouldLoop(plan.tasks, "c", "b")).toBe(false);
    expect(place([{ ...plan.tasks[0], after: "b" }, plan.tasks[1]])).toHaveLength(2);
  });
  it("shares a row in a lane only between tasks that do not overlap", () => {
    const lanes = chart(plan.tasks, "day", "lanes", "2027-01-05");
    expect(lanes.lanes.map((l) => l.name)).toEqual(["Ground", "End"]);
    expect(lanes.bars[0].y).toBe(lanes.bars[1].y);
    expect(lanes.today).not.toBeNull();
    expect(chart(plan.tasks, "week", "rows").links).toHaveLength(1);
  });
  it("round trips a CSV table, keeping formulas as words", () => {
    const csv = scheduleCsv(plan);
    expect(csv).toContain("'=Pour");
    const back = readSchedule(csv, "x.csv")!;
    expect(back.tasks.map((t) => [t.start, t.days, t.lane])).toEqual(plan.tasks.map((t) => [t.start, t.days, t.lane]));
    expect(back.tasks[1].after).toBe(back.tasks[0].id);
  });
  it("writes Mermaid and a picture", () => {
    expect(scheduleMermaid(plan)).toContain("Dig deep :done, t1, 2027-01-04, 3d");
    expect(scheduleMermaid(plan)).toContain("milestone, t3");
    for (const mode of ["rows", "lanes"] as const) expect(scheduleSvg(plan, "month", mode)).not.toContain("NaN");
  });
  it("refuses dates that do not exist", () => {
    expect(isDate("2027-02-30")).toBe(false);
    expect(readSchedule("nothing here")).toBeNull();
  });
});

describe("board", () => {
  const board = readBoard("# B\n\n## To do\n- one\n  more\n- two\n\n## Done\n")!;
  const titles = (b: typeof board) => b.columns.map((c) => c.cards.map((card) => card.title));
  it("moves a card within and between columns", () => {
    const [one, two] = board.columns[0].cards;
    expect(titles(moveCard(board, two.id, board.columns[0].id, 0))).toEqual([["two", "one"], []]);
    expect(titles(moveCard(board, one.id, board.columns[1].id, 9))).toEqual([["two"], ["one"]]);
  });
  it("round trips Markdown and reads CSV", () => {
    expect(readBoard(boardMarkdown(board))!.columns[0].cards[0].note).toBe("more");
    expect(titles(readBoard(boardCsv(board))!)).toEqual([["one", "two"]]);
  });
});
