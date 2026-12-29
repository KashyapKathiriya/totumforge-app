"use client";
import { Input } from "@/visual/components/ui/input";
import { Copy, Minus, Plus, RotateCcw } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { Button } from "@/visual/components/controls";
import { copyText } from "@/visual/lib/output";
import "./p4calc.css";
import { Select } from "@/visual/components/Select";

interface Item {
  grow: number;
  shrink: number;
  basis: string;
  self: string;
  cols: number;
  rows: number;
}
const ITEM: Item = { grow: 0, shrink: 1, basis: "auto", self: "auto", cols: 1, rows: 1 };
const START = {
  mode: "flex",
  direction: "row",
  wrap: "nowrap",
  justify: "flex-start",
  align: "stretch",
  justifyItems: "stretch",
  columns: "repeat(3, 1fr)",
  rows: "",
  gap: 16,
};

const JUSTIFY = ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"];
const ALIGN = ["stretch", "flex-start", "center", "flex-end", "baseline"];
const short = (value: string) => value.replace("flex-", "").replace("space-", "");
/** A template that would end the declaration is never put into the CSS. */
const usable = (value: string) => !/[;{}]/.test(value) && (!value || typeof CSS === "undefined" || CSS.supports("grid-template-columns", value));
const arbitrary = (value: string) => value.trim().replace(/,\s+/g, ",").replace(/\s+/g, "_");
const spacing = (px: number) => String(px / 4);

function Pick({ label, value, choices, onChange }: { label: string; value: string; choices: string[]; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <Select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {short(choice)}
          </option>
        ))}
      </Select>
    </label>
  );
}

function Num({ label, value, max, min = 0, onChange }: { label: string; value: number; max: number; min?: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <Input
        className="p4-num"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Math.min(max, Math.max(min, Math.round(Number(event.target.value) || 0))))}
      />
    </label>
  );
}

function code(box: typeof START, items: Item[]) {
  const flex = box.mode === "flex";
  const css = [`display: ${box.mode};`];
  const tw = [box.mode];
  if (flex) {
    if (box.direction !== "row") {
      css.push(`flex-direction: ${box.direction};`);
      tw.push(`flex-${box.direction.replace("column", "col")}`);
    }
    if (box.wrap !== "nowrap") {
      css.push(`flex-wrap: ${box.wrap};`);
      tw.push(`flex-${box.wrap}`);
    }
  } else {
    for (const [property, prefix, value] of [
      ["grid-template-columns", "grid-cols", box.columns],
      ["grid-template-rows", "grid-rows", box.rows],
    ]) {
      if (!value.trim() || !usable(value)) continue;
      css.push(`${property}: ${value.trim()};`);
      const even = /^repeat\((\d+),\s*(?:minmax\(0,\s*1fr\)|1fr)\)$/.exec(value.trim());
      // Tailwind's numbered columns use minmax(0, 1fr), so a plain 1fr is written out.
      tw.push(even && value.includes("minmax") ? `${prefix}-${even[1]}` : `${prefix}-[${arbitrary(value)}]`);
    }
    if (box.justifyItems !== "stretch") {
      css.push(`justify-items: ${box.justifyItems};`);
      tw.push(`justify-items-${box.justifyItems}`);
    }
  }
  if (box.justify !== "flex-start") {
    css.push(`justify-content: ${box.justify};`);
    tw.push(`justify-${short(box.justify)}`);
  }
  if (box.align !== "stretch") {
    css.push(`align-items: ${box.align};`);
    tw.push(`items-${short(box.align)}`);
  }
  if (box.gap) {
    css.push(`gap: ${box.gap}px;`);
    tw.push(`gap-${spacing(box.gap)}`);
  }

  const blocks = [`.container {\n  ${css.join("\n  ")}\n}`];
  const classes = [`container: ${tw.join(" ")}`];
  items.forEach((item, i) => {
    const own: string[] = [];
    const names: string[] = [];
    if (flex) {
      if (item.grow !== 0) {
        own.push(`flex-grow: ${item.grow};`);
        names.push(item.grow === 1 ? "grow" : `grow-${item.grow}`);
      }
      if (item.shrink !== 1) {
        own.push(`flex-shrink: ${item.shrink};`);
        names.push(`shrink-${item.shrink}`);
      }
      if (item.basis.trim() && item.basis !== "auto" && !/[;{}]/.test(item.basis)) {
        own.push(`flex-basis: ${item.basis.trim()};`);
        names.push(`basis-[${arbitrary(item.basis)}]`);
      }
    } else {
      if (item.cols > 1) {
        own.push(`grid-column: span ${item.cols} / span ${item.cols};`);
        names.push(`col-span-${item.cols}`);
      }
      if (item.rows > 1) {
        own.push(`grid-row: span ${item.rows} / span ${item.rows};`);
        names.push(`row-span-${item.rows}`);
      }
    }
    if (item.self !== "auto") {
      own.push(`align-self: ${item.self};`);
      names.push(`self-${short(item.self)}`);
    }
    if (own.length) {
      blocks.push(`.item-${i + 1} {\n  ${own.join("\n  ")}\n}`);
      classes.push(`item ${i + 1}: ${names.join(" ")}`);
    }
  });
  return { css: blocks.join("\n\n"), tailwind: classes.join("\n") };
}

export default function FlexGridBuilder() {
  const errorId = useId();
  const [box, setBox] = useState(START);
  const [items, setItems] = useState<Item[]>([ITEM, ITEM, ITEM, ITEM]);
  const [picked, setPicked] = useState(0);
  const flex = box.mode === "flex";
  const at = Math.min(picked, items.length - 1);
  const item = items[at];
  const set = (next: Partial<typeof START>) => setBox((old) => ({ ...old, ...next }));
  const change = (next: Partial<Item>) => setItems((old) => old.map((it, i) => (i === at ? { ...it, ...next } : it)));
  const output = code(box, items);
  const valid = usable(box.columns) && usable(box.rows);

  const container: CSSProperties = flex
    ? {
        display: "flex",
        flexDirection: box.direction as CSSProperties["flexDirection"],
        flexWrap: box.wrap as CSSProperties["flexWrap"],
      }
    : {
        display: "grid",
        gridTemplateColumns: usable(box.columns) ? box.columns : undefined,
        gridTemplateRows: usable(box.rows) ? box.rows : undefined,
        justifyItems: box.justifyItems,
      };

  return (
    <div className="view">
      <div className="view-form">
        <Pick label="Layout" value={box.mode} choices={["flex", "grid"]} onChange={(mode) => set({ mode })} />
        {flex ? (
          <>
            <Pick
              label="Direction"
              value={box.direction}
              choices={["row", "row-reverse", "column", "column-reverse"]}
              onChange={(direction) => set({ direction })}
            />
            <Pick label="Wrap" value={box.wrap} choices={["nowrap", "wrap", "wrap-reverse"]} onChange={(wrap) => set({ wrap })} />
          </>
        ) : (
          <>
            {(["columns", "rows"] as const).map((key) => (
              <label className="field wide" key={key}>
                <span className="field-label">{key === "columns" ? "Columns" : "Rows"}</span>
                <Input
                  className="mono"
                  value={box[key]}
                  placeholder={key === "rows" ? "Automatic" : "200px 1fr"}
                  aria-invalid={usable(box[key]) ? undefined : true}
                  aria-describedby={errorId}
                  spellCheck={false}
                  onChange={(event) => set({ [key]: event.target.value })}
                />
              </label>
            ))}
            <Pick
              label="Justify items"
              value={box.justifyItems}
              choices={["stretch", "start", "center", "end"]}
              onChange={(justifyItems) => set({ justifyItems })}
            />
          </>
        )}
        <Pick label="Justify content" value={box.justify} choices={JUSTIFY} onChange={(justify) => set({ justify })} />
        <Pick label="Align items" value={box.align} choices={ALIGN} onChange={(align) => set({ align })} />
        <Num label="Gap (px)" value={box.gap} max={200} onChange={(gap) => set({ gap })} />
      </div>
      <p className="danger caption" id={errorId} role="alert">
        {valid ? "" : "That column or row list is not valid CSS, so it is left out."}
      </p>

      <div className="row wrap">
        <Button icon={Plus} disabled={items.length >= 24} onClick={() => setItems([...items, ITEM])}>
          Add item
        </Button>
        <Button icon={Minus} disabled={items.length <= 1} onClick={() => setItems(items.filter((_, i) => i !== at))}>
          Remove item {at + 1}
        </Button>
        <Button
          icon={RotateCcw}
          onClick={() => {
            setBox({ ...START, mode: box.mode });
            setItems([ITEM, ITEM, ITEM, ITEM]);
          }}
        >
          Reset
        </Button>
      </div>

      <div className="p4-stage" style={{ ...container, justifyContent: box.justify, alignItems: box.align, gap: box.gap }}>
        {items.map((it, i) => (
          <button
            key={i}
            type="button"
            className="p4-item"
            aria-pressed={i === at}
            aria-label={`Item ${i + 1}`}
            onClick={() => setPicked(i)}
            style={{
              flexGrow: it.grow,
              flexShrink: it.shrink,
              flexBasis: it.basis,
              alignSelf: it.self,
              gridColumn: flex || it.cols < 2 ? undefined : `span ${it.cols}`,
              gridRow: flex || it.rows < 2 ? undefined : `span ${it.rows}`,
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="view-form" role="group" aria-label={`Item ${at + 1}`}>
        <b>Item {at + 1}</b>
        {flex ? (
          <>
            <Num label="Grow" value={item.grow} max={12} onChange={(grow) => change({ grow })} />
            <Num label="Shrink" value={item.shrink} max={12} onChange={(shrink) => change({ shrink })} />
            <label className="field narrow">
              <span className="field-label">Basis</span>
              <Input className="mono" value={item.basis} onChange={(event) => change({ basis: event.target.value })} />
            </label>
          </>
        ) : (
          <>
            <Num label="Column span" value={item.cols} min={1} max={12} onChange={(cols) => change({ cols })} />
            <Num label="Row span" value={item.rows} min={1} max={12} onChange={(rows) => change({ rows })} />
          </>
        )}
        <Pick label="Align self" value={item.self} choices={["auto", ...ALIGN]} onChange={(self) => change({ self })} />
      </div>

      {(["CSS", "Tailwind"] as const).map((name) => {
        const text = name === "CSS" ? output.css : output.tailwind;
        return (
          <section key={name}>
            <div className="row">
              <b className="grow">{name}</b>
              <Button variant="ghost" icon={Copy} onClick={() => copyText(text, `${name} copied`)}>
                Copy
              </Button>
            </div>
            <pre className="p4-code mono">{text}</pre>
          </section>
        );
      })}
    </div>
  );
}
