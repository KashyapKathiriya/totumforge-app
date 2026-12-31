/** A form, the answers to it, and the files they travel in. Plain data with no DOM, so a server could use it too. */

export const KINDS = ["text", "long", "number", "email", "date", "choice", "many", "rating"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = {
  text: "Short answer",
  long: "Paragraph",
  number: "Number",
  email: "Email",
  date: "Date",
  choice: "Pick one",
  many: "Pick any",
  rating: "Rating 1 to 5",
};

export interface Question {
  id: string;
  kind: Kind;
  label: string;
  required: boolean;
  /** For "choice" and "many". */
  options: string[];
}
export interface Form {
  title: string;
  intro: string;
  questions: Question[];
}
/** By question id. "many" holds several. */
export type Values = Record<string, string | string[]>;
export interface Answer {
  at: number;
  values: Values;
}

export const MOST_QUESTIONS = 100;
export const MOST_ANSWERS = 5_000;

let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const hasOptions = (kind: Kind) => kind === "choice" || kind === "many";
export const newQuestion = (kind: Kind = "text", label = "Question"): Question => ({ id: newId(), kind, label, required: false, options: hasOptions(kind) ? ["Option 1", "Option 2"] : [] });

export const sampleForm = (): Form => ({
  title: "Workshop feedback",
  intro: "Two minutes, and it helps the next one.",
  questions: [
    { ...newQuestion("text", "Your name"), required: true },
    { ...newQuestion("rating", "How was the workshop?"), required: true },
    { ...newQuestion("many", "What was useful?"), options: ["The talk", "The exercises", "The notes"] },
    newQuestion("long", "What should change?"),
  ],
});

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const list = (value: unknown, most: number): unknown[] => (Array.isArray(value) ? value.slice(0, most) : []);
const text = (value: unknown, most = 20_000) => (typeof value === "string" ? value.slice(0, most) : "");

export function cleanForm(value: unknown): Form {
  const raw = record(value);
  if (!Array.isArray(raw.questions)) return sampleForm();
  const seen = new Set<string>();
  return {
    title: text(raw.title, 200),
    intro: text(raw.intro, 2_000),
    questions: list(raw.questions, MOST_QUESTIONS).map((item) => {
      const q = record(item);
      const kind = KINDS.includes(q.kind as Kind) ? (q.kind as Kind) : "text";
      let id = text(q.id, 40).replace(/[^\w-]/g, "") || newId();
      if (seen.has(id)) id = newId();
      seen.add(id);
      return { id, kind, label: text(q.label, 500), required: q.required === true, options: hasOptions(kind) ? list(q.options, 100).map((o) => text(o, 500)) : [] };
    }),
  };
}

/** Keeps only what answers a question of this form. */
export function cleanValues(form: Form, value: unknown): Values {
  const raw = record(value);
  const values: Values = {};
  for (const q of form.questions) {
    const given = Object.hasOwn(raw, q.id) ? raw[q.id] : undefined;
    if (q.kind === "many") values[q.id] = list(given, 100).map((v) => text(v, 500)).filter(Boolean);
    else values[q.id] = typeof given === "number" ? String(given) : text(given);
  }
  return values;
}

export const cleanAnswers = (form: Form, value: unknown): Answer[] =>
  list(value, MOST_ANSWERS).map((item) => ({ at: Number(record(item).at) || 0, values: cleanValues(form, record(item).values) }));

/** What is wrong with these answers, by question id. */
export function check(form: Form, values: Values): Record<string, string> {
  const problems: Record<string, string> = {};
  for (const q of form.questions) {
    const value = values[q.id] ?? "";
    const empty = Array.isArray(value) ? !value.length : !value.trim();
    if (empty) {
      if (q.required) problems[q.id] = "This one is needed.";
    } else if (typeof value === "string") {
      if (q.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) problems[q.id] = "That is not an email address.";
      if (q.kind === "number" && !Number.isFinite(Number(value))) problems[q.id] = "That is not a number.";
    }
  }
  return problems;
}

/** A cell that starts like a formula is quoted, so that a spreadsheet shows it and does not run it. */
const safe = (cell: string) => (/^[=+\-@\t\r]/.test(cell) && !Number.isFinite(Number(cell)) ? `'${cell}` : cell);
const cell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

export function toCsv(form: Form, answers: Answer[]): string {
  const rows = [
    ["Time", ...form.questions.map((q) => q.label)],
    ...answers.map((a) => [a.at ? new Date(a.at).toISOString() : "", ...form.questions.map((q) => [a.values[q.id] ?? ""].flat().join("; "))]),
  ];
  return rows.map((row) => row.map((value) => cell(safe(value))).join(",")).join("\n");
}

/** How often each choice was picked, or the average of a rating or a number. */
export function summary(question: Question, answers: Answer[]): { label: string; count: number }[] | { average: number; count: number } | null {
  const given = answers.flatMap((a) => [a.values[question.id] ?? ""].flat()).filter((v) => v !== "");
  if (hasOptions(question.kind) || question.kind === "rating") {
    const labels = question.kind === "rating" ? ["1", "2", "3", "4", "5"] : question.options;
    return labels.map((label) => ({ label, count: given.filter((v) => v === label).length }));
  }
  if (question.kind !== "number" || !given.length) return null;
  return { average: given.reduce((sum, v) => sum + Number(v), 0) / given.length, count: given.length };
}

/* ---------- Passing a form around without a server ---------- */

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function control(q: Question): string {
  const name = escape(q.id);
  const need = q.required ? " required" : "";
  const label = ` aria-label="${escape(q.label)}${q.required ? " *" : ""}"`;
  if (q.kind === "long") return `<textarea name="${name}"${label} rows="4"${need}></textarea>`;
  if (hasOptions(q.kind) || q.kind === "rating") {
    const type = q.kind === "many" ? "checkbox" : "radio";
    const options = q.kind === "rating" ? ["1", "2", "3", "4", "5"] : q.options;
    return options.map((o) => `<label class="o"><input type="${type}" name="${name}" value="${escape(o)}"${type === "radio" ? need : ""}> ${escape(o)}</label>`).join("");
  }
  return `<input name="${name}"${label} type="${q.kind === "text" ? "text" : q.kind}"${q.kind === "number" ? ' step="any"' : ""}${need}>`;
}

/**
 * The form as one web page that needs no server. Whoever fills it in saves an answer file and sends it
 * back by any means; the builder reads those files.
 */
export function toPage(form: Form): string {
  const questions = form.questions
    .map((q) => `<fieldset data-many="${q.kind === "many" && q.required}"><legend>${escape(q.label)}${q.required ? " *" : ""}</legend>${control(q)}</fieldset>`)
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(form.title || "Form")}</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:24px}fieldset{border:0;padding:0;margin:0 0 20px}legend{font-weight:600;margin-bottom:6px}input:not([type=radio],[type=checkbox]),textarea{box-sizing:border-box;width:100%;font:inherit;padding:8px}.o{display:block;padding:4px 0}button{font:inherit;padding:10px 18px}</style></head>
<body><h1>${escape(form.title || "Form")}</h1><p>${escape(form.intro)}</p>
<form>
${questions}
<p><button>Save my answers</button></p>
<p role="status"></p>
</form>
<script>
document.querySelector("form").addEventListener("submit",function(e){e.preventDefault();var s=this.querySelector("[role=status]");
var missing=[].some.call(this.querySelectorAll('[data-many="true"]'),function(f){return !f.querySelector("input:checked")});
if(missing){s.textContent="Pick at least one where a * asks for it.";return}
var values={};new FormData(this).forEach(function(v,k){values[k]=k in values?[].concat(values[k],v):v});
var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({totumforgeAnswer:1,at:Date.now(),values:values})],{type:"application/json"}));
a.download="answer.json";a.click();s.textContent="Saved answer.json. Send that file back to whoever gave you this form."});
</script></body></html>`;
}

/** An answer file made by the page above. */
export function readAnswer(form: Form, source: string): Answer | null {
  try {
    const data = record(JSON.parse(source));
    if (data.totumforgeAnswer !== 1) return null;
    const values = cleanValues(form, data.values);
    // A file for another form answers none of these questions.
    if (!Object.values(values).some((v) => v.length)) return null;
    return { at: Number(data.at) || 0, values };
  } catch {
    return null;
  }
}
