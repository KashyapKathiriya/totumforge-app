"use client";
import { Copy, Download, icons } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/visual/components/controls";
import { copyText, downloadText } from "@/visual/lib/output";
import "./p4calc.css";

const words = (name: string) => name.replace(/([a-z\d])([A-Z])|([A-Z])([A-Z][a-z])/g, "$1$3 $2$4").toLowerCase();
const ALL = Object.keys(icons).map((name) => ({ name: name as keyof typeof icons, words: words(name) }));
const MOST = 240;

export default function IconBrowser() {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<keyof typeof icons>("Hammer");
  const [size, setSize] = useState(24);
  const [stroke, setStroke] = useState(2);
  const [color, setColor] = useState("");
  const preview = useRef<HTMLDivElement>(null);

  const found = useMemo(() => {
    const wanted = query
      .toLowerCase()
      .split(/[\s-]+/)
      .filter(Boolean);
    return ALL.filter((icon) => wanted.every((word) => icon.words.includes(word)));
  }, [query]);
  const Picked = icons[picked];

  // Read from the drawn picture, so that what is copied is what is shown.
  const svg = () => {
    const element = preview.current!.querySelector("svg")!.cloneNode(true) as SVGElement;
    element.removeAttribute("class");
    element.removeAttribute("aria-hidden");
    element.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    return element.outerHTML;
  };
  const jsx = () =>
    `import { ${picked} } from "lucide-react";\n\n<${picked} size={${size}} strokeWidth={${stroke}}${color ? ` color="${color}"` : ""} />`;

  return (
    <div className="view">
      <div className="view-form">
        <label className="field wide">
          <span className="field-label">Search by name</span>
          <input
            className="input"
            type="search"
            value={query}
            placeholder="arrow up, file, circle"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">
            Size <span className="num">{size}px</span>
          </span>
          <input type="range" min={12} max={96} value={size} onChange={(event) => setSize(event.target.valueAsNumber)} />
        </label>
        <label className="field">
          <span className="field-label">
            Stroke <span className="num">{stroke}</span>
          </span>
          <input type="range" min={0.5} max={4} step={0.25} value={stroke} onChange={(event) => setStroke(event.target.valueAsNumber)} />
        </label>
        <label className="field">
          <span className="field-label">Color</span>
          <input type="color" className="input color-input" value={color || "#000000"} onChange={(event) => setColor(event.target.value)} />
        </label>
        {color && <Button onClick={() => setColor("")}>Use currentColor</Button>}
      </div>

      <div className="p4-preview" ref={preview}>
        <Picked size={size} strokeWidth={stroke} color={color || "currentColor"} />
      </div>
      <div className="row wrap">
        <b className="grow">{picked}</b>
        <Button variant="primary" icon={Copy} onClick={() => copyText(svg(), "SVG copied")}>
          Copy SVG
        </Button>
        <Button icon={Copy} onClick={() => copyText(jsx(), "JSX copied")}>
          Copy JSX
        </Button>
        <Button icon={Download} onClick={() => downloadText(svg(), `${words(picked).replaceAll(" ", "-")}.svg`)}>
          Download
        </Button>
      </div>

      <p className="caption" role="status">
        {found.length.toLocaleString("en")} icons{found.length > MOST ? `. The first ${MOST} are shown, so type to narrow them.` : ""}
      </p>
      <div className="p4-icons">
        {found.slice(0, MOST).map(({ name, words: label }) => {
          const Icon = icons[name];
          return (
            <button
              key={name}
              type="button"
              className="button ghost square"
              aria-label={label}
              title={label}
              aria-pressed={name === picked}
              onClick={() => setPicked(name)}
            >
              <Icon aria-hidden />
            </button>
          );
        })}
      </div>
      <p className="caption">Icons from Lucide, under the ISC license.</p>
    </div>
  );
}
