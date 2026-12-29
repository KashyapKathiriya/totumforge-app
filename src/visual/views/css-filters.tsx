"use client";
import { Slider } from "@/visual/components/ui/slider";
import { Input } from "@/visual/components/ui/input";
import { Copy, ImagePlus, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/visual/components/controls";
import { chooseFiles, copyText } from "@/visual/lib/output";
import "./p4calc.css";
import { Select } from "@/visual/components/Select";

/** Name, label, resting value, highest, unit. */
const FILTERS: [string, string, number, number, string][] = [
  ["blur", "Blur", 0, 30, "px"],
  ["brightness", "Brightness", 100, 250, "%"],
  ["contrast", "Contrast", 100, 250, "%"],
  ["saturate", "Saturate", 100, 300, "%"],
  ["grayscale", "Grayscale", 0, 100, "%"],
  ["sepia", "Sepia", 0, 100, "%"],
  ["hue-rotate", "Hue rotate", 0, 360, "deg"],
  ["invert", "Invert", 0, 100, "%"],
  ["opacity", "Opacity", 100, 100, "%"],
];
const BLENDS = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];
const SHADOW = { x: 0, y: 0, blur: 0, color: "#000000" };
const defaults = () => Object.fromEntries(FILTERS.map(([name, , rest]) => [name, rest]));

export default function CssFilters() {
  const [values, setValues] = useState<Record<string, number>>(defaults);
  const [shadow, setShadow] = useState(SHADOW);
  const [target, setTarget] = useState("filter");
  const [blend, setBlend] = useState("normal");
  const [kind, setKind] = useState("mix-blend-mode");
  const [color, setColor] = useState("#2a9d8f");
  const [picture, setPicture] = useState("");
  useEffect(() => () => URL.revokeObjectURL(picture), [picture]);

  const backdrop = target === "backdrop-filter";
  const parts = FILTERS.filter(([name, , rest]) => values[name] !== rest).map(([name, , , , unit]) => `${name}(${values[name]}${unit})`);
  const shadowed = !!(shadow.x || shadow.y || shadow.blur);
  if (shadowed) parts.push(`drop-shadow(${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.color})`);
  const filter = parts.join(" ") || "none";

  const css = [`.element {\n  ${target}: ${filter};\n}`];
  if (blend !== "normal")
    css.push(
      kind === "mix-blend-mode"
        ? `.overlay {\n  background: ${color};\n  mix-blend-mode: ${blend};\n}`
        : `.element {\n  background-color: ${color};\n  background-blend-mode: ${blend};\n}`,
    );
  const tailwind = [
    parts.length ? `[${target}:${filter.replace(/ /g, "_")}]` : "",
    blend !== "normal" ? `${kind === "mix-blend-mode" ? "mix-blend" : "bg-blend"}-${blend}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const art = picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- A file in memory, which the image service cannot reach.
    <img src={picture} alt="Your picture" />
  ) : (
    <svg viewBox="0 0 400 280" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample picture">
      <circle cx="300" cy="80" r="45" fill="#ffe66d" />
      <path d="M0 230 110 110l70 80 60-50 160 130v10H0z" fill="#14746f" />
      <path d="M0 260 90 200l110 70 90-50 110 60H0z" fill="#0b3c49" />
      <text x="24" y="50" fontSize="30" fill="#fff" fontFamily="sans-serif">
        Sample
      </text>
    </svg>
  );
  const blended = picture && kind === "background-blend-mode" && blend !== "normal";

  const slider = (label: string, value: number, min: number, max: number, unit: string, onChange: (value: number) => void) => (
    <label className="field" key={label}>
      <span className="field-label">
        {label}
        <span className="num">
          {value}
          {unit}
        </span>
      </span>
      <Slider min={min} max={max} value={value} onValueChange={(next) => onChange(next)} />
    </label>
  );
  const select = (label: string, value: string, choices: string[], onChange: (value: string) => void) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <Select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {choices.map((choice) => (
          <option key={choice}>{choice}</option>
        ))}
      </Select>
    </label>
  );

  return (
    <div className="view">
      <div className="row wrap">
        <Button icon={ImagePlus} onClick={() => chooseFiles({ accept: "image/*" }, ([file]) => setPicture(URL.createObjectURL(file.blob)))}>
          Use my picture
        </Button>
        {picture && (
          <Button icon={X} onClick={() => setPicture("")}>
            Use the sample
          </Button>
        )}
        <Button
          icon={RotateCcw}
          onClick={() => {
            setValues(defaults());
            setShadow(SHADOW);
            setBlend("normal");
          }}
        >
          Reset
        </Button>
      </div>

      <div className="p4-art">
        {blended ? (
          <div
            role="img"
            aria-label="Your picture, blended"
            style={{
              height: "100%",
              background: `url(${picture}) center/cover ${color}`,
              backgroundBlendMode: blend,
              filter: backdrop ? undefined : filter,
            }}
          />
        ) : (
          <div style={{ height: "100%", filter: backdrop ? undefined : filter }}>{art}</div>
        )}
        {backdrop && <div className="p4-over" style={{ backdropFilter: filter, WebkitBackdropFilter: filter }} />}
        {blend !== "normal" && !blended && (
          <div style={{ position: "absolute", inset: "0 50% 0 0", background: color, mixBlendMode: blend as "multiply" }} />
        )}
      </div>

      <div className="view-form">
        {select("Apply as", target, ["filter", "backdrop-filter"], setTarget)}
        {select("Blend mode", blend, BLENDS, setBlend)}
        {select("Blend property", kind, ["mix-blend-mode", "background-blend-mode"], setKind)}
        <label className="field">
          <span className="field-label">Blend color</span>
          <Input type="color" className="color-input" value={color} onChange={(event) => setColor(event.target.value)} />
        </label>
      </div>

      <div className="view-cards">
        {FILTERS.map(([name, label, , max, unit]) =>
          slider(label, values[name], 0, max, unit, (value) => setValues((old) => ({ ...old, [name]: value }))),
        )}
        {slider("Shadow across", shadow.x, -50, 50, "px", (x) => setShadow({ ...shadow, x }))}
        {slider("Shadow down", shadow.y, -50, 50, "px", (y) => setShadow({ ...shadow, y }))}
        {slider("Shadow blur", shadow.blur, 0, 50, "px", (blur) => setShadow({ ...shadow, blur }))}
        <label className="field">
          <span className="field-label">Shadow color</span>
          <Input
            type="color"
            className="color-input"
            value={shadow.color}
            onChange={(event) => setShadow({ ...shadow, color: event.target.value })}
          />
        </label>
      </div>

      {[
        ["CSS", css.join("\n\n")],
        ["Tailwind", tailwind || "No classes needed"],
      ].map(([name, text]) => (
        <section key={name}>
          <div className="row">
            <b className="grow">{name}</b>
            <Button variant="ghost" icon={Copy} onClick={() => copyText(text, `${name} copied`)}>
              Copy
            </Button>
          </div>
          <pre className="p4-code mono">{text}</pre>
        </section>
      ))}
    </div>
  );
}
