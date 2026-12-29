import { describe, expect, test } from "vitest";
import { layoutMap, mapSvg } from "@/engine/diagram/layout";
import { fromOutline, MAP_FORMATS, readMap, toOutline, writeMap } from "@/engine/diagram/outline";
import { addChild, addSibling, cleanTree, countTopics, find, move, newTopic, remove, type Topic } from "@/engine/diagram/tree";

const map = fromOutline("# Workshop\n- Tools\n  - Saw <fine> & \"sharp\"\n  - Plane\n- Wood")!;
const shape = (topic: Topic): unknown => [topic.text, topic.children.map(shape)];

describe("a mind map survives the trip", () => {
  test.each(MAP_FORMATS.filter((format) => format.id !== "mermaid").map((format) => format.id))("%s", (format) => {
    expect(shape(readMap(writeMap(map, format))!)).toEqual(shape(map));
  });
  test("Mermaid keeps the words and the shape, without brackets", () => {
    const back = readMap(writeMap(map, "mermaid"))!;
    expect(shape(back)).toEqual(shape(map));
    expect(readMap("mindmap\n  root((Ideas))\n    a[One]\n      Two")!.children[0].children[0].text).toBe("Two");
  });
  test("folded branches stay folded in FreeMind and JSON", () => {
    const folded = { ...map, children: [{ ...map.children[0], folded: true }, map.children[1]] };
    for (const format of ["freemind", "json"] as const) expect(readMap(writeMap(folded, format))!.children[0].folded).toBe(true);
  });
  test("plain indented lines and several tops", () => {
    expect(shape(fromOutline("One\n\tTwo\nThree")!)).toEqual(["Mind map", [["One", [["Two", []]]], ["Three", []]]]);
  });
  test("what is not a map is refused", () => {
    for (const text of ["", "{oops", "<html></html>", "<opml><body/></opml>"]) expect(readMap(text), text).toBeNull();
  });
});

describe("changing a map", () => {
  test("adds, moves and removes without touching the old one", () => {
    const before = JSON.stringify(map);
    const added = addSibling(addChild(map, map.children[1].id, newTopic("Oak")), map.children[0].id, newTopic("Glue"));
    expect(added.children.map((one) => one.text)).toEqual(["Tools", "Glue", "Wood"]);
    expect(move(added, added.children[1].id, -1).children[0].text).toBe("Glue");
    expect(remove(added, added.children[0].id).children).toHaveLength(2);
    expect(remove(added, added.id)).toBe(added);
    expect(find(added, map.children[1].id)!.topic.children[0].text).toBe("Oak");
    expect(JSON.stringify(map)).toBe(before);
  });
  test("stored data is held to the limits", () => {
    const wide = { id: "r", text: "r", children: Array.from({ length: 5000 }, (_, i) => ({ id: "same", text: String(i), children: [] })) };
    const clean = cleanTree(wide)!;
    expect(countTopics(clean)).toBe(2000);
    expect(new Set(clean.children.map((one) => one.id)).size).toBe(clean.children.length);
    expect(cleanTree({ text: 5 })).toBeNull();
  });
});

describe("drawing", () => {
  test("no two topics overlap, and branches go both ways", () => {
    const big = fromOutline(Array.from({ length: 6 }, (_, i) => `- Branch ${i}\n  - ${"long words ".repeat(8)}\n  - B`).join("\n"))!;
    const { boxes } = layoutMap(big);
    for (const a of boxes)
      for (const b of boxes)
        if (a !== b) expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height, `${a.lines} / ${b.lines}`).toBe(false);
    expect(new Set(boxes.map((box) => box.side))).toEqual(new Set([-1, 0, 1]));
  });
  test("the SVG escapes what was typed", () => {
    expect(mapSvg(map)).toContain("&lt;fine&gt; &amp;");
    expect(toOutline(map)).toContain("- Tools");
  });
});
