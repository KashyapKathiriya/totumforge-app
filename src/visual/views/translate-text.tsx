"use client";
import { useId, useState } from "react";
import { AiText } from "@/visual/ai/AiText";
import { translate } from "@/visual/lib/model";
import type { ViewProps } from ".";

const LANGUAGES =
  "Arabic,Bengali,Chinese (Simplified),Chinese (Traditional),Dutch,English,French,German,Gujarati,Hindi,Indonesian,Italian,Japanese,Korean,Marathi,Polish,Portuguese,Punjabi,Russian,Spanish,Tamil,Telugu,Turkish,Ukrainian,Urdu,Vietnamese".split(
    ",",
  );

function Language({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        className="input"
        id={id}
        list={`${id}-list`}
        value={value}
        maxLength={60}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={`${id}-list`}>
        {LANGUAGES.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}

export default function TranslateText({ onBench }: ViewProps) {
  const [from, setFrom] = useState("");
  const [into, setInto] = useState("English");
  return (
    <AiText
      slug="translate-text"
      verb="Translate"
      onBench={onBench}
      sample={"Mesurez deux fois, coupez une fois.\n\nUn outil bien affûté est un outil sûr."}
      work={(text, send, report) => translate(text, from.trim(), into.trim() || "English", send, report)}
    >
      <Language label="From" value={from} onChange={setFrom} placeholder="Found by the model" />
      <Language label="Into" value={into} onChange={setInto} placeholder="English" />
    </AiText>
  );
}
