"use client";
import { markSpans, type Mark } from "@/bridge/books";
import type { Block, Span } from "./types";

// The book's own markup is never put on the page. It is drawn again from plain data.
function Spans({ spans, marks = [] }: { spans: Span[]; marks?: Mark[] }) {
  return markSpans(spans, marks).map((span, i) => {
    if (span.text === "\n") return <br key={i} />;
    let out = <>{span.text}</>;
    if (span.code) out = <code>{out}</code>;
    if (span.b) out = <strong>{out}</strong>;
    if (span.i) out = <em>{out}</em>;
    if (span.strike) out = <del>{out}</del>;
    if (span.mark)
      out = (
        <mark data-color={span.mark.color} data-note={span.mark.note ? "" : undefined} data-at={`${span.mark.block}:${span.mark.start}`}>
          {out}
        </mark>
      );
    return <span key={i}>{out}</span>;
  });
}

/* eslint-disable @next/next/no-img-element -- Pictures from inside the book, held in memory. */
export function Part({ block, index, marks }: { block: Block; index: number; marks: Mark[] }) {
  // Text that can be highlighted carries its block's number, and its characters are counted from here.
  const text = (spans: Span[]) => (
    <span data-block={index}>
      <Spans spans={spans} marks={marks} />
    </span>
  );
  if (block.type === "heading") {
    const Tag = block.level <= 1 ? "h2" : block.level === 2 ? "h3" : "h4";
    return <Tag>{text(block.spans)}</Tag>;
  }
  if (block.type === "paragraph") return <p data-quote={block.quote ? "" : undefined}>{text(block.spans)}</p>;
  if (block.type === "item")
    return (
      <p className="rd-item" style={{ marginInlineStart: `${block.depth + 1}em` }}>
        {block.marker} {text(block.spans)}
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

/** Where the selection falls, as one highlight for each block it touches. */
export function selected(root: HTMLElement, chapter: number, color: string): Mark[] {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return [];
  const range = selection.getRangeAt(0);
  return [...root.querySelectorAll<HTMLElement>("[data-block]")].flatMap((el) => {
    if (!range.intersectsNode(el)) return [];
    const whole = document.createRange();
    whole.selectNodeContents(el);
    const offset = (node: Node, at: number) => {
      const before = whole.cloneRange();
      before.setEnd(node, at);
      return before.toString().length;
    };
    const start = el.contains(range.startContainer) ? offset(range.startContainer, range.startOffset) : 0;
    const end = el.contains(range.endContainer) ? offset(range.endContainer, range.endOffset) : whole.toString().length;
    const text = whole.toString().slice(start, end);
    return text.trim() ? [{ chapter, block: Number(el.dataset.block), start, end, text, color, note: "" }] : [];
  });
}
