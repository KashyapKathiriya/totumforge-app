"use client";
import { Download, X } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatOfName, getFormat, identify, targetsOf, type EngineFile, type Format } from "@/bridge";
import { Button, IconButton } from "@/visual/components/controls";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { Picker, Status, useDrops, useJob } from "./p4files/kit";
import "./convert-anything.css";

interface Item {
  file: EngineFile;
  format?: Format;
  result?: EngineFile;
  note?: string;
}

/** By name first. A file without a telling name is judged by its first bytes. */
async function formatsOf(files: EngineFile[]): Promise<Item[]> {
  const known = await identify(files);
  return known.map((file) => ({ file, format: formatOfName(file.name) ?? formatOfName(`x.${file.type?.split("/")[1] ?? ""}`) }));
}

/** The formats every one of these files can become. */
function shared(items: Item[]): Format[] {
  const lists = items.flatMap((item) => (item.format?.read ? [targetsOf(item.format.id)] : []));
  if (!lists.length) return [];
  return lists[0].filter((target) => lists.every((list) => list.includes(target)));
}

const GROUPS: [string, Format["hub"][]][] = [
  ["Documents", ["document"]],
  ["Sheets and data", ["table", "data"]],
  ["Pictures", ["image"]],
  ["Other", ["cues", "geo", "archive"]],
];

export default function ConvertAnything({ onBench }: ViewProps) {
  const job = useJob("convert-anything");
  const [items, setItems] = useState<Item[]>([]);
  const [to, setTo] = useState("");
  const targets = shared(items);

  const add = async (files: EngineFile[]) => {
    job.stop();
    try {
      const added = await formatsOf(files);
      setItems((current) => [...current.map(({ file, format }) => ({ file, format })), ...added]);
      setTo("");
    } catch (error) {
      job.fail(error);
    }
  };
  useDrops("convert-anything", onBench, add);

  const convert = async (target: string) => {
    setTo(target);
    let list: Item[] = items.map(({ file, format }) => ({ file, format }));
    setItems(list);
    for (const [i, item] of list.entries()) {
      if (!item.format?.read) continue;
      const output = await job.go([item.file], { to: target });
      // A cancel or a failure stops the rest, and its message stays on screen.
      if (output?.kind !== "file") return;
      list = list.map((one, at) => (at === i ? { ...one, result: output.file, note: output.facts.join(" · ") } : one));
      setItems(list);
    }
  };

  const results = items.flatMap((item) => (item.result ? [item.result] : []));

  return (
    <div className="view">
      <Picker
        slug="convert-anything"
        title={items.length ? "Add more files" : "Drop any file"}
        hint="Documents, sheets, data, pictures, subtitles, maps and archives. Nothing is uploaded."
        onFiles={add}
        multiple
        sample={false}
      />
      {items.length > 0 && (
        <ul className="ca-files" aria-label="Files">
          {items.map((item, i) => (
            <li key={`${item.file.name}-${i}`}>
              <span className="ca-kind">{item.format?.name ?? "Unknown"}</span>
              <span className="clip">
                {item.file.name} <span className="caption num">{formatBytes(item.file.blob.size)}</span>
                {item.note && <span className="caption ca-note">{item.note}</span>}
              </span>
              {item.result && (
                <Button icon={Download} onClick={() => downloadFile(item.result!)}>
                  <span className="label">{item.result.name}</span>
                </Button>
              )}
              <IconButton
                label={`Remove ${item.file.name}`}
                icon={X}
                onClick={() => {
                  job.stop();
                  setItems(items.filter((_, at) => at !== i));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {items.some((item) => !item.format?.read) && (
        <p className="caption" role="status">
          A file of an unknown kind cannot be converted, so it is left out.
        </p>
      )}
      {items.some((item) => item.format?.read) && !targets.length && (
        <p className="caption" role="status">
          These files have no format in common. Convert each kind on its own.
        </p>
      )}
      {targets.length > 0 && (
        <section className="ca-targets" aria-label="Turn into">
          <h2>Turn into</h2>
          {GROUPS.map(([title, hubs]) => {
            const list = targets.filter((target) => hubs.includes(getFormat(target.id)!.hub));
            if (!list.length) return null;
            return (
              <div key={title}>
                <h3>{title}</h3>
                <div className="ca-chips">
                  {list.map((target) => (
                    <Button key={target.id} variant={to === target.id ? "default" : "outline"} aria-pressed={to === target.id} disabled={Boolean(job.busy)} onClick={() => convert(target.id)}>
                      {target.name}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}
      <Status job={job} />
      {results.length > 1 && (
        <Button variant="default" icon={Download} onClick={() => results.forEach((file) => downloadFile(file))}>
          Download all {results.length}
        </Button>
      )}
    </div>
  );
}
