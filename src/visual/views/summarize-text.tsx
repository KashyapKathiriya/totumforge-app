"use client";
import { useState } from "react";
import { AiText } from "@/visual/ai/AiText";
import { summarize, type FORMS, type LENGTHS } from "@/visual/lib/model";
import type { ViewProps } from ".";
import { Select } from "./textdev-common";

const SAMPLE = `The workshop will close from Monday 3 August to Friday 14 August while the floor is replaced. Orders that are paid before 24 July will be sent before we close. Orders after that date will wait until we open again on Monday 17 August.

During the closure the phone will not be answered, but email will be read once a day. Repairs that are already with us will be stored safely off site, and nobody needs to collect anything early.`;

export default function SummarizeText({ onBench }: ViewProps) {
  const [length, setLength] = useState("short");
  const [form, setForm] = useState("paragraph");
  return (
    <AiText
      slug="summarize-text"
      verb="Summarize"
      onBench={onBench}
      sample={SAMPLE}
      work={(text, send, report) => summarize(text, length as keyof typeof LENGTHS, form as keyof typeof FORMS, send, report)}
    >
      <Select
        label="Length"
        value={length}
        onChange={setLength}
        choices={[
          ["short", "Short"],
          ["medium", "Medium"],
          ["long", "Detailed"],
        ]}
      />
      <Select
        label="Form"
        value={form}
        onChange={setForm}
        choices={[
          ["paragraph", "Paragraphs"],
          ["bullets", "List of points"],
        ]}
      />
    </AiText>
  );
}
