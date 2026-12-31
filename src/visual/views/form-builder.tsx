"use client";
import { ArrowDown, ArrowUp, Download, FileUp, Globe, Plus, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import {
  check,
  cleanAnswers,
  cleanForm,
  hasOptions,
  KIND_NAMES,
  KINDS,
  MOST_ANSWERS,
  MOST_QUESTIONS,
  newQuestion,
  readAnswer,
  sampleForm,
  summary,
  toCsv,
  toPage,
  type Answer,
  type Form,
  type Kind,
  type Question,
  type Values,
} from "@/bridge/forms";
import { Button, IconButton } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Input } from "@/visual/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/visual/components/ui/radio-group";
import { Textarea } from "@/visual/components/ui/textarea";
import { chooseFiles, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { fileStore } from "@/visual/workspace/files";
import { isRecord } from "./saved";
import "./form-builder.css";

interface Saved {
  form: Form;
  answers: Answer[];
}
const store = fileStore(
  "formbuilder",
  (value): Saved => {
    const form = cleanForm(isRecord(value) ? value.form : null);
    return { form, answers: cleanAnswers(form, isRecord(value) ? value.answers : []) };
  },
  (): Saved => ({ form: sampleForm(), answers: [] }),
);
const EMPTY: Saved = { form: { title: "", intro: "", questions: [] }, answers: [] };
type Part = "build" | "fill" | "answers";

export default function FormBuilder() {
  const { form, answers } = useStore(store, EMPTY);
  const [part, setPart] = useState<Part>("build");

  const setForm = (patch: Partial<Form>) => store.set((saved) => ({ ...saved, form: { ...saved.form, ...patch } }));
  const setQuestion = (id: string, patch: Partial<Question>) =>
    store.set((saved) => ({ ...saved, form: { ...saved.form, questions: saved.form.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) } }));
  const move = (index: number, by: number) => {
    const questions = [...form.questions];
    [questions[index], questions[index + by]] = [questions[index + by]!, questions[index]!];
    setForm({ questions });
  };
  const remove = (question: Question) => {
    const before = store.get();
    setForm({ questions: form.questions.filter((q) => q.id !== question.id) });
    toast("Question removed", () => store.set(before));
  };

  const name = () => form.title.replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "form";
  const csv = () => downloadText(toCsv(form, answers), `${name()} answers.csv`);
  const page = () => downloadText(toPage(form), `${name()}.html`);
  const importAnswers = () =>
    chooseFiles({ multiple: true, accept: ".json,application/json" }, (files) => {
      void Promise.all(files.map((file) => (file.blob.size < 1024 * 1024 ? file.blob.text() : ""))).then((texts) => {
        const found = texts.flatMap((text) => readAnswer(form, text) ?? []);
        store.set((saved) => ({ ...saved, answers: [...saved.answers, ...found].slice(-MOST_ANSWERS) }));
        const skipped = files.length - found.length;
        toast(`Added ${found.length} ${found.length === 1 ? "answer" : "answers"}.${skipped ? ` ${skipped} did not belong to this form.` : ""}`);
      });
    });
  useActiveTool({ slug: "form-builder", copy: () => toCsv(form, answers), download: csv });

  return (
    <div className="view fm">
      <div className="fm-bar">
        <span className="fm-parts" role="group" aria-label="Show">
          {(
            [
              ["build", "Build"],
              ["fill", "Fill in"],
              ["answers", `Answers (${answers.length})`],
            ] as const
          ).map(([one, label]) => (
            <Button key={one} variant="ghost" aria-pressed={part === one} onClick={() => setPart(one)}>
              {label}
            </Button>
          ))}
        </span>
        <span className="grow" />
        <Button icon={Globe} onClick={page}>
          Save as web page
        </Button>
      </div>

      <div className="fm-sheet">
        {part === "build" && (
          <>
            <Input className="fm-title" aria-label="Form title" placeholder="Form title" value={form.title} onChange={(e) => setForm({ title: e.target.value })} />
            <Textarea className="input" aria-label="Introduction" placeholder="A line about the form" rows={2} value={form.intro} onChange={(e) => setForm({ intro: e.target.value })} />
            <ol className="fm-questions">
              {form.questions.map((q, index) => (
                <li key={q.id}>
                  <div className="fm-row">
                    <Input aria-label={`Question ${index + 1}`} value={q.label} onChange={(e) => setQuestion(q.id, { label: e.target.value })} />
                    <Select
                      value={q.kind}
                      aria-label={`Kind of question ${index + 1}`}
                      onChange={(e) => {
                        const kind = e.target.value as Kind;
                        setQuestion(q.id, { kind, options: hasOptions(kind) ? (q.options.length ? q.options : ["Option 1", "Option 2"]) : [] });
                      }}
                    >
                      {KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {KIND_NAMES[kind]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {hasOptions(q.kind) && (
                    <Textarea
                      className="input"
                      aria-label={`Options of question ${index + 1}, one on each line`}
                      rows={Math.max(2, q.options.length)}
                      value={q.options.join("\n")}
                      onChange={(e) => setQuestion(q.id, { options: e.target.value.split("\n") })}
                    />
                  )}
                  <div className="fm-row">
                    <label className="fm-check">
                      <Checkbox checked={q.required} onCheckedChange={(required) => setQuestion(q.id, { required })} />
                      Needed
                    </label>
                    <span className="grow" />
                    <IconButton label={`Move question ${index + 1} up`} icon={ArrowUp} disabled={!index} onClick={() => move(index, -1)} />
                    <IconButton label={`Move question ${index + 1} down`} icon={ArrowDown} disabled={index === form.questions.length - 1} onClick={() => move(index, 1)} />
                    <IconButton label={`Remove question ${index + 1}`} icon={Trash2} onClick={() => remove(q)} />
                  </div>
                </li>
              ))}
            </ol>
            <Button icon={Plus} disabled={form.questions.length >= MOST_QUESTIONS} onClick={() => setForm({ questions: [...form.questions, newQuestion()] })}>
              Add question
            </Button>
          </>
        )}

        {part === "fill" && <Fill form={form} onSend={(values) => store.set((saved) => ({ ...saved, answers: [...saved.answers, { at: Date.now(), values }].slice(-MOST_ANSWERS) }))} />}

        {part === "answers" && (
          <>
            <div className="fm-row">
              <Button icon={FileUp} onClick={importAnswers}>
                Add answer files
              </Button>
              <Button icon={Download} disabled={!answers.length} onClick={csv}>
                CSV
              </Button>
              <Button icon={Download} disabled={!answers.length} onClick={() => downloadText(JSON.stringify({ form, answers }, null, 2), `${name()}.json`)}>
                JSON
              </Button>
              <span className="grow" />
              <Button
                variant="ghost"
                icon={Trash2}
                disabled={!answers.length}
                onClick={() => {
                  const before = store.get();
                  store.set((saved) => ({ ...saved, answers: [] }));
                  toast("Answers removed", () => store.set(before));
                }}
              >
                Clear
              </Button>
            </div>
            {!answers.length && <p>No answers yet. Fill the form in here, or save it as a web page, send that to people and add the answer files they send back.</p>}
            {answers.length > 0 &&
              form.questions.map((q) => {
                const found = summary(q, answers);
                return (
                  <section key={q.id} className="fm-summary">
                    <h2>{q.label}</h2>
                    {Array.isArray(found) ? (
                      <ul>
                        {found.map((row) => (
                          <li key={row.label}>
                            <span>{row.label}</span>
                            <progress max={answers.length} value={row.count} aria-label={row.label} />
                            <span className="num">{row.count}</span>
                          </li>
                        ))}
                      </ul>
                    ) : found ? (
                      <p className="num">
                        Average {Number(found.average.toFixed(2))} from {found.count}
                      </p>
                    ) : (
                      <ul className="fm-words">
                        {answers
                          .filter((a) => a.values[q.id])
                          .slice(-20)
                          .reverse()
                          .map((a, i) => (
                            <li key={i}>{String(a.values[q.id])}</li>
                          ))}
                      </ul>
                    )}
                  </section>
                );
              })}
          </>
        )}
      </div>
    </div>
  );
}

function Fill({ form, onSend }: { form: Form; onSend: (values: Values) => void }) {
  const [values, setValues] = useState<Values>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = check(form, values);
    setProblems(found);
    if (Object.keys(found).length) return;
    onSend(Object.fromEntries(form.questions.map((q) => [q.id, values[q.id] ?? (q.kind === "many" ? [] : "")])));
    setValues({});
    toast("Answer added");
  };
  return (
    <form className="fm-fill" noValidate onSubmit={submit}>
      <h2>{form.title || "Form"}</h2>
      {form.intro && <p>{form.intro}</p>}
      {form.questions.map((q) => {
        const value = values[q.id] ?? (q.kind === "many" ? [] : "");
        const set = (next: string | string[]) => setValues((all) => ({ ...all, [q.id]: next }));
        const label = `${id}-${q.id}`;
        const choices = q.kind === "rating" ? ["1", "2", "3", "4", "5"] : q.options.filter(Boolean);
        return (
          <div key={q.id} className="fm-question">
            <label id={label} htmlFor={`${label}-box`}>
              {q.label}
              {q.required && <span aria-hidden> *</span>}
            </label>
            {q.kind === "many" ? (
              <div role="group" aria-labelledby={label}>
                {choices.map((choice, i) => (
                  <label key={i} className="fm-check">
                    <Checkbox checked={(value as string[]).includes(choice)} onCheckedChange={(on) => set(on ? [...(value as string[]), choice] : (value as string[]).filter((v) => v !== choice))} />
                    {choice}
                  </label>
                ))}
              </div>
            ) : q.kind === "choice" || q.kind === "rating" ? (
              <RadioGroup aria-labelledby={label} className="fm-picks" value={value as string} onValueChange={(next) => set(String(next))}>
                {choices.map((choice, i) => (
                  <RadioGroupItem key={i} value={choice}>
                    {choice}
                  </RadioGroupItem>
                ))}
              </RadioGroup>
            ) : q.kind === "long" ? (
              <Textarea id={`${label}-box`} className="input" rows={4} required={q.required} value={value as string} onChange={(e) => set(e.target.value)} />
            ) : (
              <Input id={`${label}-box`} type={q.kind} required={q.required} value={value as string} onChange={(e) => set(e.target.value)} />
            )}
            {problems[q.id] && (
              <p className="fm-problem" role="alert">
                {problems[q.id]}
              </p>
            )}
          </div>
        );
      })}
      <Button type="submit" variant="default">
        Send answer
      </Button>
    </form>
  );
}
