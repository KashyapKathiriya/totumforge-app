import { describe, expect, it } from "vitest";
import { backlinks, linkedTitles, linkify } from "@/engine/notes/links";

describe("note links", () => {
  it("finds links outside code, and who points at a note", () => {
    expect(linkedTitles("See [[Plan]] and [[plan]], not `[[code]]`\n```\n[[fenced]]\n```")).toEqual(["Plan", "plan"]);
    const notes = [{ title: "Plan", text: "" }, { title: "Log", text: "from [[ plan ]]" }, { title: "Other", text: "plan" }];
    expect(backlinks(notes, notes[0]!)).toEqual([notes[1]]);
  });
  it("writes links as Markdown without breaking on odd titles", () => {
    expect(linkify("[[A (b) *c*]] `[[x]]`")).toBe("[A (b) \\*c\\*](#note:A%20%28b%29%20*c*) `[[x]]`");
  });
});
