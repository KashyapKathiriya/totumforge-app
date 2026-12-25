"use client";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { FileBar, Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Select } from "@/visual/components/Select";

interface Span {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
  strike?: boolean;
}
type Block =
  | { type: "heading"; level: number; spans: Span[] }
  | { type: "paragraph"; spans: Span[]; quote: number }
  | { type: "item"; spans: Span[]; depth: number; marker: string }
  | { type: "code"; text: string }
  | { type: "table"; rows: Span[][][] }
  | { type: "image"; src: string; alt: string }
  | { type: "rule" }
  | { type: "page" };
interface Book {
  details: [string, string][];
  cover: string;
  chapters: { title: string; blocks: Block[]; text: string; markdown: string }[];
}

// The book's own markup is never put on the page. It is drawn again from plain data.
const Spans = ({ spans }: { spans: Span[] }) =>
  spans.map((span, i) => {
    if (span.text === "\n") return <br key={i} />;
    let out = <>{span.text}</>;
    if (span.code) out = <code>{out}</code>;
    if (span.b) out = <strong>{out}</strong>;
    if (span.i) out = <em>{out}</em>;
    if (span.strike) out = <del>{out}</del>;
    return <span key={i}>{out}</span>;
  });

/* eslint-disable @next/next/no-img-element -- Pictures from inside the book, held in memory. */
function Part({ block }: { block: Block }) {
  if (block.type === "heading") {
    const Tag = block.level <= 1 ? "h2" : block.level === 2 ? "h3" : "h4";
    return (
      <Tag>
        <Spans spans={block.spans} />
      </Tag>
    );
  }
  if (block.type === "paragraph")
    return (
      <p style={block.quote ? { marginInlineStart: `${block.quote}em`, color: "var(--muted)" } : undefined}>
        <Spans spans={block.spans} />
      </p>
    );
  if (block.type === "item")
    return (
      <p style={{ marginInlineStart: `${block.depth + 1}em` }}>
        {block.marker} <Spans spans={block.spans} />
      </p>
    );
  if (block.type === "code") return <pre>{block.text}</pre>;
  if (block.type === "table")
    return (
      <table>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c}>
                  <Spans spans={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (block.type === "image") return block.src ? <img src={block.src} alt={block.alt} /> : null;
  return <hr />;
}

export default function EpubReader({ onBench }: ViewProps) {
  const job = useJob("epub-reader");
  const [file, setFile] = useState<Picked | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [at, setAt] = useState(0);

  const open = async ([next]: Picked[]) => {
    setFile(next);
    setBook(null);
    setAt(0);
    setBook(read<Book>(await job.go([next])));
  };
  useDrops("epub-reader", onBench, (files) => void open(files));
  const save = (kind: "text" | "markdown", ending: string) =>
    downloadText(book!.chapters.map((c) => c[kind]).join("\n\n"), `${file!.name.replace(/\.epub$/i, "")}.${ending}`);
  const chapter = book?.chapters[at];

  return (
    <div className="view">
      {!file ? (
        <Picker slug="epub-reader" title="Open a book" hint="An .epub without copy protection." onFiles={open} accept=".epub" />
      ) : (
        <>
          <FileBar file={file} onClose={() => (job.stop(), setFile(null), setBook(null))}>
            {book && (
              <>
                <Button icon={Download} onClick={() => save("text", "txt")}>
                  Text
                </Button>
                <Button icon={Download} onClick={() => save("markdown", "md")}>
                  Markdown
                </Button>
              </>
            )}
          </FileBar>
          <Status job={job} />
          {book && chapter && (
            <>
              <details>
                <summary>About this book</summary>
                {book.cover && <img src={book.cover} alt="Cover" style={{ maxWidth: 160 }} />}
                <dl className="view-facts">
                  {book.details.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              <div className="row">
                <Button icon={ChevronLeft} disabled={!at} onClick={() => setAt(at - 1)}>
                  Previous
                </Button>
                <Select className="input grow" aria-label="Chapter" value={at} onChange={(e) => setAt(Number(e.target.value))}>
                  {book.chapters.map((c, i) => (
                    <option key={i} value={i}>
                      {c.title}
                    </option>
                  ))}
                </Select>
                <Button icon={ChevronRight} disabled={at === book.chapters.length - 1} onClick={() => setAt(at + 1)}>
                  Next
                </Button>
              </div>
              <article key={at} className="pf-book pf-scroll" tabIndex={0} aria-label={chapter.title}>
                {chapter.blocks.slice(0, 3000).map((block, i) => (
                  <Part key={i} block={block} />
                ))}
              </article>
            </>
          )}
        </>
      )}
    </div>
  );
}
