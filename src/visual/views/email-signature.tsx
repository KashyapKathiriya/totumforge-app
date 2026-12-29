"use client";
import { Input } from "@/visual/components/ui/input";
import { Code, Copy, Download } from "lucide-react";
import { useId } from "react";
import { Button } from "@/visual/components/controls";
import { copyText, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { EXAMPLE, signatureHtml, signatureText, type Signature } from "./signature";
import "./day.css";
import { Select } from "@/visual/components/Select";

const FIELDS = [
  ["name", "Name", "text"],
  ["role", "Job title", "text"],
  ["company", "Company", "text"],
  ["phone", "Phone", "tel"],
  ["email", "Email", "email"],
  ["website", "Website", "url"],
  ["address", "Address", "text"],
] as const;

const EMPTY: Signature = { ...EXAMPLE, name: "", role: "", company: "", email: "", phone: "", website: "", address: "" };
const store = savedStore("totumforge.signature", (value): Signature => {
  if (!isRecord(value)) return EMPTY;
  const clean = { ...EMPTY };
  for (const key of Object.keys(EMPTY) as (keyof Signature)[])
    if (typeof value[key] === "string") (clean as unknown as Record<string, string>)[key] = value[key];
  return clean;
});
const set = (part: Partial<Signature>) => store.set((all) => ({ ...all, ...part }));

const page = (body: string, background: string) =>
  `<!doctype html><meta charset="utf-8"><body style="margin:16px;background:${background}">${body}</body>`;

export default function EmailSignatureView() {
  const id = useId();
  const saved = useStore(store);
  // Until something is typed, the preview shows an example.
  const example = !FIELDS.some(([key]) => saved[key].trim());
  const shown = example ? { ...EXAMPLE, template: saved.template, color: saved.color } : saved;
  const html = signatureHtml(shown);

  const copy = async () => {
    if (example) return toast("Type your details first");
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([signatureText(shown)], { type: "text/plain" }),
        }),
      ]);
      toast("Signature copied. Paste it into your mail settings");
    } catch {
      toast("This browser could not copy it formatted. Copy the HTML instead.");
    }
  };
  const download = () => !example && downloadText(html, "signature.html");
  useActiveTool({ slug: "email-signature", copy, download });

  return (
    <div className="view">
      <div className="view-form">
        {FIELDS.map(([key, label, type]) => (
          <div className="field wide" key={key}>
            <label className="field-label" htmlFor={`${id}-${key}`}>
              {label}
            </label>
            <Input
              id={`${id}-${key}`}
              type={type}
              value={saved[key]}
              maxLength={200}
              placeholder={EXAMPLE[key]}
              onChange={(event) => set({ [key]: event.target.value })}
            />
          </div>
        ))}
        <div className="field narrow">
          <label className="field-label" htmlFor={`${id}-template`}>
            Template
          </label>
          <Select
            className="input"
            id={`${id}-template`}
            value={saved.template}
            onChange={(event) => set({ template: event.target.value as Signature["template"] })}
          >
            <option value="bar">Side bar</option>
            <option value="stacked">Stacked</option>
            <option value="line">One line</option>
          </Select>
        </div>
        <div className="field narrow">
          <label className="field-label" htmlFor={`${id}-color`}>
            Accent
          </label>
          <Input className="color-input" id={`${id}-color`} type="color" value={saved.color} onChange={(e) => set({ color: e.target.value })} />
        </div>
      </div>
      <p className="caption">{example ? "An example. Your details are saved on this device as you type." : "Light"}</p>
      <iframe className="day-frame" title="Preview on white" sandbox="" srcDoc={page(html, "#ffffff")} />
      <p className="caption">Dark, as mail apps that recolor text show it</p>
      <iframe className="day-frame dark" title="Preview on dark" sandbox="" srcDoc={page(signatureHtml(shown, true), "#1f1f1f")} />
      <div className="row wrap">
        <Button variant="default" icon={Copy} disabled={example} onClick={copy}>
          Copy signature
        </Button>
        <Button icon={Code} disabled={example} onClick={() => copyText(html, "HTML copied")}>
          Copy HTML
        </Button>
        <Button icon={Download} disabled={example} onClick={download}>
          Download
        </Button>
      </div>
    </div>
  );
}
