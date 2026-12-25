import { describe, expect, test } from "vitest";
import {
  cleanAddress,
  cleanConnections,
  explain,
  isPlain,
  placeOf,
  splitText,
  summarize,
  translate,
  withoutThinking,
  type Message,
} from "@/visual/lib/model";

describe("model addresses", () => {
  test.each([
    ["localhost:11434", "http://localhost:11434/v1"],
    ["127.0.0.1:1234/v1/", "http://127.0.0.1:1234/v1"],
    ["api.example.com", "https://api.example.com/v1"],
    [" https://openrouter.example/api/v1/chat/completions ", "https://openrouter.example/api/v1"],
    ["http://192.168.1.20:8080/v1/models", "http://192.168.1.20:8080/v1"],
  ])("%s becomes %s", (typed, address) => expect(cleanAddress(typed)).toBe(address));
  test.each(["", "file:///etc/passwd", "javascript:alert(1)", "https://name:secret@example.com"])("%j is refused", (typed) =>
    expect(cleanAddress(typed)).toBeNull(),
  );
  test("says where an address leads", () => {
    expect(placeOf("http://localhost:11434/v1")).toBe("device");
    expect(placeOf("http://127.0.0.1/v1")).toBe("device");
    expect(placeOf("http://10.0.0.2/v1")).toBe("network");
    expect(placeOf("https://127.example.com/v1")).toBe("internet");
    expect(placeOf("https://localhost.example.com/v1")).toBe("internet");
    expect(isPlain("http://example.com/v1")).toBe(true);
    expect(isPlain("http://localhost:1234/v1")).toBe(false);
  });
  test("saved connections drop bad data", () => {
    const good = { id: "a", name: "Ollama", url: "http://localhost:11434/v1", key: "", model: "m" };
    const saved = cleanConnections({ list: [good, { ...good, id: "b", url: "ftp://x" }, 4], active: "gone", agreed: ["http://localhost:11434", 2] });
    expect(saved).toEqual({ list: [good], active: "a", agreed: ["http://localhost:11434"] });
  });
  test("errors say what to do", () => {
    const address = "http://localhost:11434/v1";
    expect(explain(address, { network: true }, "https://app.example").fix).toContain("OLLAMA_ORIGINS");
    expect(explain(address, { status: 401 }, "x").fix).toContain("API key");
    expect(explain(address, { status: 500 }, "x").message).toContain("500");
  });
});

describe("long text", () => {
  const text = Array.from({ length: 200 }, (_, i) => `Sentence number ${i} is here.${i % 7 ? " " : "\n\n"}`).join("");
  test("the pieces are the text again, each within the limit", () => {
    const pieces = splitText(text, 300);
    expect(pieces.join("")).toBe(text);
    expect(Math.max(...pieces.map((piece) => piece.length))).toBeLessThanOrEqual(300);
    expect(splitText("x".repeat(25), 10)).toEqual(["x".repeat(10), "x".repeat(10), "x".repeat(5)]);
    expect(splitText("ab😀cd", 3).every((piece) => piece.isWellFormed())).toBe(true);
  });
  test("reasoning is left out of the answer", () => {
    expect(withoutThinking("<thi")).toBe("");
    expect(withoutThinking("<think>still going")).toBe("");
    expect(withoutThinking("<think>done</think>\n\nAnswer")).toBe("Answer");
    expect(withoutThinking("A <think> in a sentence")).toBe("A <think> in a sentence");
  });
  const echo = (calls: Message[][]) => async (messages: Message[]) => {
    calls.push(messages);
    return { text: messages[1].content.toUpperCase().slice(0, 100), cut: false };
  };
  test("translation keeps the breaks between parts", async () => {
    const calls: Message[][] = [];
    const long = `${"a".repeat(3000)}\n\n${"b".repeat(3000)}`;
    const answer = await translate(long, "", "French", echo(calls), () => {});
    expect(calls).toHaveLength(2);
    expect(calls[0][0].content).toContain("into French");
    expect(answer.text).toBe(`${"A".repeat(100)}\n\n${"B".repeat(100)}`);
  });
  test("a long text is summarized in parts, then as a whole", async () => {
    const calls: Message[][] = [];
    await summarize("word ".repeat(3000), "short", "bullets", echo(calls), () => {});
    expect(calls.length).toBe(4);
    expect(calls.at(-1)![0].content).toContain("hyphen");
  });
  test("stops when the parts do not get shorter", async () => {
    const same = async (messages: Message[]) => ({ text: messages[1].content, cut: false });
    await expect(summarize("word ".repeat(3000), "short", "paragraph", same, () => {})).rejects.toThrow("shorter");
  });
});
