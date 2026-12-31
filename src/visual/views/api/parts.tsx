"use client";
import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Row } from "@/bridge/api";
import { Button, IconButton } from "@/visual/components/controls";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@/visual/components/ui/dialog";
import { Input } from "@/visual/components/ui/input";
import { Textarea } from "@/visual/components/ui/textarea";

const BLANK: Row = { on: true, key: "", value: "" };

/** Names and values in two columns. The last row is always empty, and typing in it adds a row. */
export function Rows({ rows, onChange, noun, switches = true }: { rows: Row[]; onChange: (rows: Row[]) => void; noun: string; switches?: boolean }) {
  const shown = [...rows, BLANK];
  const set = (index: number, patch: Partial<Row>) => onChange(shown.map((row, i) => (i === index ? { ...row, ...patch } : row)).filter((row, i) => i < rows.length || row.key || row.value));
  return (
    <ul className="api-rows" aria-label={`${noun} list`}>
      {shown.map((row, index) => {
        const last = index === rows.length;
        const name = `${noun} ${index + 1}`;
        return (
          <li key={index} data-off={!row.on || undefined}>
            {switches && <Checkbox checked={row.on} disabled={last} aria-label={`Use ${name}`} onCheckedChange={(on) => set(index, { on })} />}
            <Input aria-label={`${name} name`} placeholder="Name" value={row.key} spellCheck={false} autoCapitalize="off" onChange={(e) => set(index, { key: e.target.value })} />
            <Input aria-label={`${name} value`} placeholder="Value" value={row.value} spellCheck={false} autoCapitalize="off" onChange={(e) => set(index, { value: e.target.value })} />
            <IconButton label={`Remove ${name}`} icon={Trash2} disabled={last} onClick={() => onChange(rows.filter((_, i) => i !== index))} />
          </li>
        );
      })}
    </ul>
  );
}

export function Picks<T extends string>({ label, value, choices, onPick }: { label: string; value: T; choices: readonly (readonly [T, string])[]; onPick: (value: T) => void }) {
  return (
    <span className="api-picks" role="group" aria-label={label}>
      {choices.map(([one, text]) => (
        <Button key={one} variant="ghost" aria-pressed={value === one} onClick={() => onPick(one)}>
          {text}
        </Button>
      ))}
    </span>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="api-sheet">
        <DialogTitle>{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function PasteCurl({ onClose, onImport }: { onClose: () => void; onImport: (command: string) => string | null }) {
  const [command, setCommand] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Sheet title="Import from cURL" onClose={onClose}>
      <Textarea className="api-code" aria-label="cURL command" rows={8} placeholder="curl https://api.example.com/items" value={command} spellCheck={false} onChange={(e) => setCommand(e.target.value)} />
      {problem && <p role="alert">{problem}</p>}
      <div className="row">
        <Button variant="default" disabled={!command.trim()} onClick={() => setProblem(onImport(command))}>
          Import
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </Sheet>
  );
}
