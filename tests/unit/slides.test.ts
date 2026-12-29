import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { cleanDeck, fitSize, newSlide, PLACES, type Deck } from "@/engine/slides/deck";
import { deckPptx } from "@/engine/slides/pptx";
import { readDeck } from "@/engine/slides/read";

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
const deck: Deck = {
  name: "Plan",
  theme: "ink",
  slides: [newSlide("title", { title: "Plan & <go>", body: "This spring" }), newSlide("picture", { title: "Goals", body: "Clear space\n\tOne bench", picture: { src: png, width: 1, height: 1 } })],
};
const file = (name: string, data: BlobPart) => ({ name, blob: new Blob([data]) });

describe("slides", () => {
  it("writes a PowerPoint file that reads back with its words and picture", async () => {
    const bytes = deckPptx(deck);
    const parts = unzipSync(bytes);
    expect(Object.keys(parts)).toContain("ppt/media/image2.png");
    expect(strFromU8(parts["ppt/slides/slide1.xml"])).toContain("Plan &amp; &lt;go&gt;");
    const read = (await readDeck(file("Plan.pptx", bytes)))!;
    expect(read.slides.map((s) => s.layout)).toHaveLength(2);
    expect(read.slides[1].picture?.src).toBe(png);
    expect(JSON.stringify(read)).toContain("One bench");
  });

  it("splits Markdown into slides at headings and dashed lines", async () => {
    const read = (await readDeck(file("talk.md", "# Hello\n\n## One\n- a\n  - b\n\n---\n\nloose words\n")))!;
    expect(read.slides.map((s) => [s.title, s.body])).toEqual([
      ["Hello", ""],
      ["One", "a\n\tb"],
      ["", "loose words"],
    ]);
  });

  it("refuses pictures from elsewhere, and what is no deck", async () => {
    const clean = cleanDeck({ slides: [{ layout: "photo", picture: { src: "https://example.com/x.png", width: 2, height: 2 } }] })!;
    expect(clean.slides[0].picture).toBeUndefined();
    expect(await readDeck(file("x.json", "{}"))).toBeNull();
    expect(cleanDeck({ slides: [] })).toBeNull();
  });

  it("shrinks words that would not fit", () => {
    const at = PLACES.content[1];
    expect(fitSize("short", at)).toBe(at.size);
    expect(fitSize(Array(20).fill("a fairly long point about the plan").join("\n"), at)).toBeLessThan(at.size);
  });
});
