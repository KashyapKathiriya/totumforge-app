"use client";
import { Copy, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { copyText, downloadFile } from "@/visual/lib/output";
import { Picks } from "./parts";
import type { Answer } from "./transport";

const MOST_SHOWN = 200_000;

export const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 ** 2 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`);

function decode(answer: Answer) {
  const type = answer.headers.find(([name]) => name === "content-type")?.[1] ?? "";
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? "utf-8";
  let text: string;
  try {
    text = new TextDecoder(charset).decode(answer.bytes);
  } catch {
    text = new TextDecoder().decode(answer.bytes);
  }
  if (/json/i.test(type) && !answer.cut) {
    try {
      text = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // Not JSON after all. It is shown as it came.
    }
  }
  const extension = /json/i.test(type) ? "json" : /html/i.test(type) ? "html" : /xml/i.test(type) ? "xml" : /^text/i.test(type) ? "txt" : "bin";
  return { text, type, extension };
}

export function Response({ answer }: { answer: Answer }) {
  const [tab, setTab] = useState<"body" | "headers">("body");
  const { text, type, extension } = useMemo(() => decode(answer), [answer]);
  const kind = answer.status >= 500 ? "bad" : answer.status >= 400 ? "warn" : "good";
  return (
    <>
      <div className="api-facts">
        <span className="api-status num" data-kind={kind}>
          {answer.status} {answer.statusText}
        </span>
        <span className="num">{answer.ms} ms</span>
        <span className="num">{size(answer.size)}</span>
        <span className="grow" />
        <Picks label="Answer" value={tab} onPick={setTab} choices={[["body", "Body"], ["headers", `Headers (${answer.headers.length})`]]} />
        <IconButton label="Copy body" icon={Copy} disabled={answer.binary} onClick={() => void copyText(text)} />
        <Button icon={Download} onClick={() => downloadFile({ name: `response.${extension}`, blob: new Blob([answer.bytes], { type: type || "application/octet-stream" }) })}>
          Save
        </Button>
      </div>
      {answer.redirected && <p className="caption">Redirected to {answer.url}</p>}
      {tab === "headers" ? (
        <>
          <dl className="api-headers" tabIndex={0}>
            {answer.headers.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="caption">For another site, a browser shows only the headers the server allows it to.</p>
        </>
      ) : answer.binary ? (
        <p>This answer is not text. Save it to open it.</p>
      ) : (
        <>
          <pre className="api-body" tabIndex={0} aria-label="Response body">
            {text.slice(0, MOST_SHOWN) || "(empty)"}
          </pre>
          {(answer.cut || text.length > MOST_SHOWN) && <p className="caption">{answer.cut ? "Only the first 5 MB were kept." : "Only the start is shown. Save it to see all of it."}</p>}
        </>
      )}
    </>
  );
}
