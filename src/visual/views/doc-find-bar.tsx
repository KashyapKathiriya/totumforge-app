"use client";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { useEditorState, type Editor } from "@tiptap/react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { Input } from "@/visual/components/ui/input";
import { findIn } from "./doc-find";

function textBlocks(editor: Editor) {
  const blocks: { at: number; text: string }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    blocks.push({ at: pos + 1, text: node.textBetween(0, node.content.size, undefined, "\ufffc") });
    return false;
  });
  return blocks;
}

const marks = new PluginKey<DecorationSet>("find");
/**
 * Paints the matches, since the editor's own selection does not show while the cursor is in the field.
 * Added once while the bar is open. What to paint travels on a transaction, so no other plugin is restarted.
 */
const painter = () =>
  new Plugin<DecorationSet>({
    key: marks,
    state: {
      init: () => DecorationSet.empty,
      apply: (transaction, set) => (transaction.getMeta(marks) as DecorationSet | undefined) ?? set.map(transaction.mapping, transaction.doc),
    },
    props: { decorations: (state) => marks.getState(state) },
  });

export function FindBar({ editor, editable, focus, close }: { editor: Editor; editable: boolean; focus: number; close: () => void }) {
  const [term, setTerm] = useState("");
  const [swap, setSwap] = useState("");
  const [at, setAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const matches = useEditorState({ editor, selector: ({ editor }) => findIn(textBlocks(editor), term) });
  const current = matches.length ? Math.min(at, matches.length - 1) : 0;

  useEffect(() => {
    editor.registerPlugin(painter());
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(marks);
    };
  }, [editor]);
  // Painted again whenever the words or the place among them change.
  const places = matches.map(({ from, to }) => `${from}-${to}`).join();
  useEffect(() => {
    if (editor.isDestroyed) return;
    const decorations = matches.map(({ from, to }, index) => Decoration.inline(from, to, { class: index === current ? "doc-match current" : "doc-match" }));
    editor.view.dispatch(editor.state.tr.setMeta(marks, DecorationSet.create(editor.state.doc, decorations)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `places` stands for `matches`, which is new every time.
  }, [editor, places, current]);

  useEffect(() => {
    field.current?.select();
  }, [focus]);

  /** Selects a match and brings it into view. The cursor stays in the field. */
  const show = (index: number, list = matches) => {
    if (!list.length) return;
    const next = (index + list.length) % list.length;
    setAt(next);
    editor.commands.setTextSelection(list[next]!);
    const { node } = editor.view.domAtPos(list[next]!.from);
    (node instanceof Element ? node : node.parentElement)?.scrollIntoView({ block: "center" });
  };
  const replace = () => {
    const match = matches[current];
    if (!match) return;
    editor.view.dispatch(editor.state.tr.insertText(swap, match.from, match.to));
    // The one after it now stands in its place, unless the new words hold the term themselves.
    const left = findIn(textBlocks(editor), term);
    const next = left.findIndex((found) => found.from >= match.from + swap.length);
    show(Math.max(0, next), left);
  };
  const replaceAll = () => {
    const transaction = editor.state.tr;
    // Last first, so that the earlier positions still hold. One step to undo.
    for (const match of [...matches].reverse()) transaction.insertText(swap, match.from, match.to);
    editor.view.dispatch(transaction);
  };

  return (
    <div
      className="doc-find"
      role="search"
      aria-label="Find and replace"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
          editor.view.focus();
        }
      }}
    >
      <Input
        ref={field}
        autoFocus
        aria-label="Find"
        placeholder="Find"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setAt(0);
          show(0, findIn(textBlocks(editor), event.target.value));
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          show(current + (event.shiftKey ? -1 : 1));
        }}
      />
      <span className="caption" role="status">
        {term ? (matches.length ? `${current + 1} of ${matches.length}` : "No matches") : ""}
      </span>
      <IconButton label="Previous match" icon={ChevronUp} disabled={!matches.length} onClick={() => show(current - 1)} />
      <IconButton label="Next match" icon={ChevronDown} disabled={!matches.length} onClick={() => show(current + 1)} />
      <IconButton label="Close find" icon={X} onClick={close} />
      {editable && (
        <>
          <Input aria-label="Replace with" placeholder="Replace with" value={swap} onChange={(event) => setSwap(event.target.value)} />
          <Button disabled={!matches.length} onClick={replace}>
            Replace
          </Button>
          <Button disabled={!matches.length} onClick={replaceAll}>
            Replace all
          </Button>
        </>
      )}
    </div>
  );
}
