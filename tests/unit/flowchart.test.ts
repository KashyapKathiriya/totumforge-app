import { deflateSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { cleanFlow, flowSvg, keepPlaces, tidy, type Flow } from "@/engine/diagram/flow";
import { readFlow, toDrawio, toMermaid, writeFlow } from "@/engine/diagram/flow-io";

const chart: Flow = tidy({
  direction: "TB",
  steps: [
    { id: "a", text: "Start", shape: "terminal", x: 0, y: 0 },
    { id: "b", text: 'Is it "ready" & <done>?', shape: "decision", x: 0, y: 0, tint: "green" },
    { id: "c", text: "Save\nit", shape: "database", x: 0, y: 0 },
    { id: "end", text: "Report", shape: "document", x: 0, y: 0 },
  ],
  arrows: [
    { id: "1", from: "a", to: "b", label: "" },
    { id: "2", from: "b", to: "c", label: "yes" },
    { id: "3", from: "b", to: "end", label: "no | maybe", dashed: true },
    { id: "4", from: "c", to: "a", label: "" },
  ],
});
const gist = (flow: Flow) => ({
  steps: flow.steps.map((s) => [s.text, s.shape, s.tint]),
  arrows: flow.arrows.map((a) => [flow.steps.find((s) => s.id === a.from)!.text, flow.steps.find((s) => s.id === a.to)!.text, a.label, !!a.dashed]),
});

describe("flowchart", () => {
  it("lays out downwards without overlap", () => {
    expect(chart.steps[1].y).toBeGreaterThan(chart.steps[0].y);
    expect(chart.steps[2].x).not.toBe(chart.steps[3].x);
  });

  it.each(["mermaid", "drawio", "json"] as const)("keeps shapes, words and arrows through %s", (format) => {
    const read = readFlow(writeFlow(chart, format))!;
    expect(gist(read.flow)).toEqual(gist(chart));
  });

  it("reads a deflated draw.io page, with a group and a loose line", () => {
    const xml = toDrawio(chart).match(/<mxGraphModel>.*<\/mxGraphModel>/s)![0].replace("</root>", '<mxCell id="x" edge="1" parent="1" source="n1"/></root>');
    const packed = Buffer.from(deflateSync(strToU8(encodeURIComponent(xml)))).toString("base64");
    const read = readFlow(`<mxfile><diagram>${packed}</diagram></mxfile>`)!;
    expect(gist(read.flow)).toEqual(gist(chart));
    expect(read.dropped).toContain("loose end");
  });

  it("keeps the places of steps that stay when the text changes", () => {
    const moved = { ...chart, steps: chart.steps.map((s) => ({ ...s, x: s.x + 500 })) };
    const read = readFlow(`${toMermaid(moved)}  c --> d["New"]\n`, moved)!;
    expect(read.flow.steps.find((s) => s.id === "a")!.x).toBe(moved.steps[0].x);
    const added = read.flow.steps.find((s) => s.id === "d")!;
    expect(added.x).toBeGreaterThan(300);
    expect(keepPlaces(moved, moved)).toEqual(moved);
  });

  it("refuses what is not a chart, and drops arrows to nowhere", () => {
    expect(readFlow("hello there")).toBeNull();
    expect(readFlow("<svg/>")).toBeNull();
    expect(readFlow("sequenceDiagram\n a->>b: hi")).toBeNull();
    expect(cleanFlow({ steps: [], arrows: [{ from: "a", to: "b" }] })!.arrows).toEqual([]);
  });

  it("draws a picture with escaped words", () => {
    const svg = flowSvg(chart);
    expect(svg).toContain("&lt;done&gt;");
    expect(svg).not.toContain("NaN");
  });
});
