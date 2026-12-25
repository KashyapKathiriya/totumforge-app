"use client";
import { Code, Copy, Download, ImageDown } from "lucide-react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo, useRef } from "react";
import { Button } from "@/visual/components/controls";
import { copyText, downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import { isRecord, savedStore } from "./saved";
import { Area, Select } from "./textdev-common";

const START = { source: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", size: "24", color: "#000000" };
const draft = savedStore("totumforge.latex", (value): typeof START =>
  isRecord(value)
    ? (Object.fromEntries(Object.entries(START).map(([k, v]) => [k, typeof value[k] === "string" ? value[k] : v])) as typeof START)
    : START,
);
const INSERTS = [
  "\\frac{a}{b}",
  "\\sqrt{x}",
  "x^{2}",
  "x_{i}",
  "\\sum_{i=1}^{n}",
  "\\int_{a}^{b}",
  "\\lim_{x \\to 0}",
  "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}",
  "\\alpha",
  "\\pi",
  "\\le",
  "\\approx",
];

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** KaTeX's style rules, with the fonts that the equation uses written into them. */
async function styles(element: Element): Promise<string> {
  const used = new Set<string>();
  for (const node of [element, ...element.querySelectorAll("*")]) {
    const { fontFamily, fontWeight, fontStyle } = getComputedStyle(node);
    const family = /KaTeX_[\w-]+/.exec(fontFamily)?.[0];
    if (family) used.add(`${family} ${Number(fontWeight) >= 600 ? "bold" : "normal"} ${fontStyle}`);
  }
  const rules: string[] = [];
  const fonts: { rule: CSSFontFaceRule; base: string }[] = [];
  const walk = (list: CSSRuleList, base: string) => {
    for (const rule of list) {
      if (rule instanceof CSSFontFaceRule) {
        const style = rule.style;
        const family = style.getPropertyValue("font-family").replace(/["']/g, "");
        const weight = style.getPropertyValue("font-weight");
        if (
          used.has(`${family} ${weight === "bold" || Number(weight) >= 600 ? "bold" : "normal"} ${style.getPropertyValue("font-style") || "normal"}`)
        )
          fonts.push({ rule, base });
      } else if (rule instanceof CSSStyleRule) {
        if (rule.selectorText.includes("katex")) rules.push(rule.cssText);
      } else if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules, base);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules, sheet.href ?? location.href);
  for (const { rule, base } of fonts) {
    const found = /url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/.exec(rule.style.getPropertyValue("src"));
    if (!found) continue;
    const blob = await (await fetch(new URL(found[1], base))).blob();
    const get = (name: string) => rule.style.getPropertyValue(name) || "normal";
    rules.push(
      `@font-face{font-family:${rule.style.getPropertyValue("font-family")};font-weight:${get("font-weight")};font-style:${get("font-style")};src:url(${await dataUrl(blob)}) format("woff2")}`,
    );
  }
  return rules.join("\n");
}

/** The equation as laid out on screen, wrapped in an SVG. */
async function toSvg(element: HTMLElement, size: number, color: string) {
  await document.fonts.ready;
  const box = element.getBoundingClientRect();
  const pad = Math.ceil(size / 2);
  const width = Math.ceil(box.width) + pad * 2;
  const height = Math.ceil(box.height) + pad * 2;
  const html = new XMLSerializer().serializeToString(element);
  const css = (await styles(element)).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>${css}</style><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="padding:${pad}px;font-size:${size}px;color:${color};line-height:1.2">${html}</div></foreignObject></svg>`;
  return { svg, width, height };
}

async function toPng(element: HTMLElement, size: number, color: string): Promise<Blob> {
  const { svg, width, height } = await toSvg(element, size, color);
  const image = new Image();
  // A data address, because a picture from a blob address may not be read back.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const scale = Math.min(4, Math.sqrt(20_000_000 / (width * height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
}

export default function LatexEditor() {
  const values = useStore(draft);
  const set = (key: keyof typeof START) => (value: string) => draft.set({ ...draft.get(), [key]: value });
  const shown = useRef<HTMLSpanElement>(null);
  const size = Number(values.size) || 24;
  const result = useMemo(() => {
    if (!values.source.trim()) return { html: "", mathml: "", error: "" };
    if (values.source.length > 5000) return { html: "", mathml: "", error: "This equation is over 5,000 characters." };
    const options = { displayMode: true, throwOnError: true, maxExpand: 500, maxSize: 50, trust: false, strict: "ignore" as const };
    try {
      const mathml = katex.renderToString(values.source, { ...options, output: "mathml" });
      return {
        html: katex.renderToString(values.source, { ...options, output: "html" }),
        mathml: /<math[\s\S]*<\/math>/.exec(mathml)?.[0] ?? "",
        error: "",
      };
    } catch (failure) {
      return {
        html: "",
        mathml: "",
        error: failure instanceof Error ? failure.message.replace(/^KaTeX parse error: /, "") : "This cannot be typeset.",
      };
    }
  }, [values.source]);

  const failed = () => toast("This browser could not make the picture. Try SVG, or copy the MathML.");
  const saveSvg = () =>
    shown.current &&
    result.html &&
    toSvg(shown.current, size, values.color).then(
      ({ svg }) => downloadFile({ name: "equation.svg", blob: new Blob([svg], { type: "image/svg+xml" }) }),
      failed,
    );
  const savePng = () =>
    shown.current && result.html && toPng(shown.current, size, values.color).then((blob) => downloadFile({ name: "equation.png", blob }), failed);
  const copyMathml = () => result.mathml && copyText(result.mathml, "MathML copied");
  useActiveTool({ slug: "latex-editor", copy: copyMathml, download: savePng });

  return (
    <div className="view">
      <Area label="LaTeX" value={values.source} onChange={set("source")} rows={4} />
      <div className="row wrap" role="group" aria-label="Insert">
        {INSERTS.map((snippet) => (
          <Button key={snippet} title={snippet} onClick={() => set("source")(`${draft.get().source} ${snippet}`)}>
            <code>{snippet.startsWith("\\begin") ? "matrix" : snippet}</code>
          </Button>
        ))}
      </div>
      <div className="td-fields">
        <Select
          label="Size"
          value={values.size}
          onChange={set("size")}
          choices={[
            ["16", "Small"],
            ["24", "Medium"],
            ["36", "Large"],
            ["54", "Very large"],
          ]}
        />
        <div className="field">
          <label className="field-label" htmlFor="latex-color">
            Color
          </label>
          <input
            id="latex-color"
            type="color"
            className="input color-input"
            value={values.color}
            onChange={(event) => set("color")(event.target.value)}
          />
        </div>
      </div>
      {result.error && (
        <p className="td-out" role="alert">
          {result.error}
        </p>
      )}
      <div className="td-stage pad" style={{ fontSize: size, color: values.color }}>
        {/* KaTeX escapes its input, and with trust off it writes no links or raw HTML. */}
        <span ref={shown} style={{ display: "inline-block", whiteSpace: "nowrap" }} dangerouslySetInnerHTML={{ __html: result.html }} />
        <span hidden={Boolean(result.html)}>{result.error ? "" : "Type an equation above."}</span>
      </div>
      <div className="row wrap">
        <Button variant="primary" icon={ImageDown} disabled={!result.html} onClick={savePng}>
          Save PNG
        </Button>
        <Button icon={Download} disabled={!result.html} onClick={saveSvg}>
          Save SVG
        </Button>
        <Button icon={Code} disabled={!result.mathml} onClick={copyMathml}>
          Copy MathML
        </Button>
        <Button icon={Copy} disabled={!values.source} onClick={() => copyText(values.source, "LaTeX copied")}>
          Copy LaTeX
        </Button>
      </div>
      <p className="caption">The SVG carries its fonts and shows in browsers. Some drawing programs cannot open it, so use PNG for those.</p>
    </div>
  );
}
