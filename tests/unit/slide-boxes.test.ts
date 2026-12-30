import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { cleanDeck, fitBox, newSlide } from "@/engine/slides/deck";
import { deckPptx } from "@/engine/slides/pptx";

describe("boxes placed on a slide", () => {
  it("are kept on the slide, and anything odd is dropped or pulled back", () => {
    expect(fitBox({ x: 950, y: -5, width: 100, height: 5 })).toEqual({ x: 860, y: 0, width: 100, height: 24 });
    const deck = cleanDeck({ name: "d", slides: [{ boxes: [{ shape: "rect", x: "1", y: 2, width: 50, height: 50, text: "hi" }, { shape: "script" }, null] }] })!;
    expect(deck.slides[0]!.boxes).toEqual([{ id: "b0", shape: "rect", x: 1, y: 2, width: 50, height: 50, text: "hi" }]);
  });
  it("are written to PowerPoint as shapes where they stand", () => {
    const slide = newSlide("content", { title: "t", boxes: [{ id: "a", shape: "ellipse", x: 96, y: 54, width: 192, height: 108, text: "Round" }] });
    const xml = strFromU8(unzipSync(deckPptx({ name: "d", theme: "paper", slides: [slide] }))["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('prst="ellipse"');
    expect(xml).toContain("<a:t>Round</a:t>");
  });
});
