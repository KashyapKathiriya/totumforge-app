import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { addComment, addReply, readComments, removeComment, setResolved } from "@/engine/collab/comments";

const sync = (a: Y.Doc, b: Y.Doc) => {
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
};

describe("comments on a shared document", () => {
  it("keeps both replies written at once, and goes with everything when removed", () => {
    const [a, b] = [new Y.Doc(), new Y.Doc()];
    addComment(a, { author: "Ana", text: " Is this right? ", from: 1, to: 2 }, "c", 1);
    sync(a, b);
    addReply(a, "c", { author: "Ana", text: "Checking" }, "r1", 2);
    addReply(b, "c", { author: "Ben", text: "Yes" }, "r2", 3);
    setResolved(b, "c", true);
    sync(a, b);
    expect(readComments(a)).toMatchObject([{ text: "Is this right?", resolved: true, replies: [{ text: "Checking" }, { text: "Yes" }] }]);
    removeComment(a, "c");
    expect(a.getMap("comments").size).toBe(0);
  });
  it("ignores what is not a comment", () => {
    const doc = new Y.Doc();
    doc.getMap("comments").set("x", { text: 5 });
    doc.getMap("comments").set("y/z", { text: "orphan" });
    doc.getMap("comments").set("w", null);
    expect(readComments(doc)).toEqual([]);
  });
});
