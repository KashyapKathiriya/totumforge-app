"use client";
import { Checkbox } from "@/visual/components/ui/checkbox";
import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Select } from "@/visual/components/Select";

const RULES = [
  ["type", "Type"],
  ["extension", "Extension"],
  ["month", "Month changed"],
  ["year", "Year changed"],
  ["type-month", "Type, then month"],
];

export default function FolderOrganizer({ onBench }: ViewProps) {
  const job = useJob("folder-organizer");
  const [files, setFiles] = useState<Picked[]>([]);
  const [rule, setRule] = useState({ by: "type", keep: false });
  const [moves, setMoves] = useState<{ from: string; to: string }[] | null>(null);

  // The plan comes first. Files are only packed after the button.
  const preview = async (list: Picked[], next: typeof rule) => {
    setFiles(list);
    setRule(next);
    setMoves(null);
    if (list.length) setMoves(read<{ from: string; to: string }[]>(await job.go(list, { ...next, plan: true })));
  };
  const save = async () => {
    const output = await job.go(files, { ...rule, plan: false });
    if (output?.kind === "file") downloadFile(output.file);
  };
  useDrops("folder-organizer", onBench, (list) => void preview(list, rule));

  return (
    <div className="view">
      <Picker
        slug="folder-organizer"
        title="Choose a folder"
        hint="Your folder is never changed. You get a sorted copy as a ZIP."
        onFiles={(list) => preview(list, rule)}
        folder
        multiple
      />
      <div className="pf-controls">
        <label>
          Sort by
          <Select className="input" value={rule.by} onChange={(e) => preview(files, { ...rule, by: e.target.value })}>
            {RULES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className="check">
          <Checkbox checked={rule.keep} onCheckedChange={(checked) => preview(files, { ...rule, keep: checked })} /> Keep existing subfolders
        </label>
      </div>
      <Status job={job} />
      {moves && (
        <>
          <div className="row">
            <span className="grow" role="status">
              Plan for {moves.length} files. Nothing has been changed yet.
            </span>
            <Button variant="default" icon={Download} onClick={save}>
              Download sorted ZIP
            </Button>
          </div>
          <div className="pf-scroll" tabIndex={0} role="region" aria-label="Plan">
            <table>
              <thead>
                <tr>
                  <th>Now</th>
                  <th>In the copy</th>
                </tr>
              </thead>
              <tbody>
                {moves.slice(0, 1000).map((move, i) => (
                  <tr key={i}>
                    <td className="pf-path">{move.from}</td>
                    <td className="pf-path">{move.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {moves.length > 1000 && <p className="caption">The first 1,000 are shown. The ZIP holds all of them.</p>}
        </>
      )}
    </div>
  );
}
