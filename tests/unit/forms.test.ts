import { describe, expect, it } from "vitest";
import { check, cleanForm, readAnswer, sampleForm, summary, toCsv, toPage, type Form } from "@/engine/forms/form";

const form: Form = {
  title: "<Lunch>",
  intro: "",
  questions: [
    { id: "a", kind: "text", label: "Name, first", required: true, options: [] },
    { id: "b", kind: "many", label: "Food", required: false, options: ["Rice", '"Dal"'] },
    { id: "c", kind: "email", label: "Email", required: false, options: [] },
  ],
};

describe("forms", () => {
  it("says what is wrong with an answer", () => {
    expect(check(form, { a: " ", b: [], c: "no" })).toEqual({ a: "This one is needed.", c: "That is not an email address." });
    expect(check(form, { a: "A", c: "a@b.co" })).toEqual({});
  });

  it("writes CSV that a spreadsheet will not run, and counts choices", () => {
    const answers = [{ at: 0, values: { a: "=1+1", b: ["Rice", '"Dal"'], c: "" } }];
    expect(toCsv(form, answers)).toBe('Time,"Name, first",Food,Email\n,\'=1+1,"Rice; ""Dal""",');
    expect(summary(form.questions[1]!, answers)).toEqual([{ label: "Rice", count: 1 }, { label: '"Dal"', count: 1 }]);
  });

  it("makes a page that escapes the words, and reads back only its own answer files", () => {
    const page = toPage(form);
    expect(page).not.toContain("<Lunch>");
    expect(page).toContain('value="&#34;Dal&#34;"');
    expect(readAnswer(form, '{"totumforgeAnswer":1,"at":5,"values":{"a":"Ann","b":"x","zz":1}}')).toEqual({ at: 5, values: { a: "Ann", b: [], c: "" } });
    expect(readAnswer(form, '{"totumforgeAnswer":1,"values":{"q":"other form"}}')).toBeNull();
    expect(readAnswer(form, "nope")).toBeNull();
  });

  it("cleans what was saved", () => {
    expect(cleanForm(null).questions.length).toBe(sampleForm().questions.length);
    const cleaned = cleanForm({ questions: [{ id: "a b", kind: "zzz" }, { id: "ab" }] });
    expect(cleaned.questions[0]).toMatchObject({ id: "ab", kind: "text" });
    expect(cleaned.questions[1]!.id).not.toBe("ab");
  });
});
