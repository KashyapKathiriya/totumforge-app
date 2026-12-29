"use client";
import { Input } from "@/visual/components/ui/input";
import { Copy } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { Button } from "@/visual/components/controls";
import { copyText } from "@/visual/lib/output";
import { useActiveTool } from "@/visual/tool/useActiveTool";

interface Press {
  id: number;
  key: string;
  code: string;
  keyCode: number;
  location: number;
  repeat: boolean;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
}
const LOCATIONS = ["Standard", "Left", "Right", "Number pad"];
const MODIFIERS = [
  ["ctrl", "Ctrl"],
  ["shift", "Shift"],
  ["alt", "Alt"],
  ["meta", "Meta"],
] as const;
const named = (key: string) => (key === " " ? "Space" : key);
const held = (press: Press) => MODIFIERS.filter(([flag]) => press[flag]).map(([, name]) => name);
let count = 0;

export default function KeycodeViewer() {
  const id = useId();
  const [presses, setPresses] = useState<Press[]>([]);
  const [last] = presses;

  const onKeyDown = (event: KeyboardEvent) => {
    // Tab still moves on, so that the box is never a trap. Everything else stays here.
    if (event.key !== "Tab") {
      event.preventDefault();
      event.stopPropagation();
    }
    const press: Press = {
      id: ++count,
      key: event.key,
      code: event.code,
      keyCode: event.keyCode,
      location: event.location,
      repeat: event.repeat,
      ctrl: event.ctrlKey,
      shift: event.shiftKey,
      alt: event.altKey,
      meta: event.metaKey,
    };
    setPresses((all) => [press, ...all].slice(0, 8));
  };
  const copy = () => {
    if (!last) return;
    const { key, code, keyCode, location, repeat, ctrl, shift, alt, meta } = last;
    void copyText(JSON.stringify({ key, code, keyCode, location, repeat, ctrlKey: ctrl, shiftKey: shift, altKey: alt, metaKey: meta }, null, 2));
  };
  useActiveTool({ slug: "keycode-viewer", copy });

  return (
    <div className="view keys">
      <div className="field">
        <label className="field-label" htmlFor={id}>
          Click here, then press any key
        </label>
        <Input
          className="keys-catch"
          id={id}
          value=""
          onChange={() => {}}
          onKeyDown={onKeyDown}
          onKeyUp={(event) => event.preventDefault()}
          placeholder="Waiting for a key"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby={`${id}-note`}
        />
        <p className="caption" id={`${id}-note`}>
          Tab also moves to the next control. The browser and system keep some shortcuts, and phone keyboards often report “Unidentified”.
        </p>
      </div>
      <div role="status">
        {last && (
          <>
            <p className="view-big">{named(last.key)}</p>
            <dl className="view-facts">
              <div>
                <dt>event.key</dt>
                <dd className="mono">{JSON.stringify(last.key)}</dd>
              </div>
              <div>
                <dt>event.code</dt>
                <dd className="mono">{last.code || "none"}</dd>
              </div>
              <div>
                <dt>keyCode (old)</dt>
                <dd className="mono num">{last.keyCode}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{LOCATIONS[last.location] ?? last.location}</dd>
              </div>
              <div>
                <dt>Modifiers</dt>
                <dd>{held(last).join(" + ") || "None"}</dd>
              </div>
              <div>
                <dt>Held down (repeat)</dt>
                <dd>{last.repeat ? "Yes" : "No"}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
      {presses.length > 0 && (
        <>
          <div className="row wrap">
            <Button icon={Copy} onClick={copy}>
              Copy as JSON
            </Button>
            <Button variant="ghost" onClick={() => setPresses([])}>
              Clear
            </Button>
          </div>
          <ul className="view-list" aria-label="Recent keys">
            {presses.map((press) => (
              <li key={press.id}>
                <b>{[...held(press).filter((name) => name !== press.key), named(press.key)].join(" + ")}</b>
                <span className="mono muted">{press.code}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
