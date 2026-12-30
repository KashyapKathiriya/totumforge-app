"use client";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { useEditorState, type Editor } from "@tiptap/react";
import { absolutePositionToRelativePosition, relativePositionToAbsolutePosition, ySyncPluginKey } from "@tiptap/y-tiptap";
import { Check, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import * as Y from "yjs";
import { addComment, addReply, MOST_COMMENT, readComments, removeComment, setResolved, watchComments, type Comment, type Session } from "@/bridge/collab";
import { me } from "@/visual/collab/person";
import { Button, IconButton } from "@/visual/components/controls";
import { Textarea } from "@/visual/components/ui/textarea";
import { newId } from "@/visual/views/saved";

interface Spot {
  from: number;
  to: number;
}

/** The editor's positions for the words a comment is about, or null once they are gone. */
function spotOf(editor: Editor, comment: Comment): Spot | null {
  const sync = ySyncPluginKey.getState(editor.state);
  if (!sync?.binding) return null;
  try {
    const at = (saved: unknown) => relativePositionToAbsolutePosition(sync.doc, sync.type, Y.createRelativePositionFromJSON(saved), sync.binding.mapping);
    const [second, last] = [at(comment.from), at(comment.to)];
    const [from, to] = [second === null ? null : second - 1, last === null ? null : last + 1];
    return from !== null && to !== null && to > from && to <= editor.state.doc.content.size ? { from, to } : null;
  } catch {
    return null;
  }
}
function savedSpot(editor: Editor, picked: Spot) {
  // Selecting everything ends between paragraphs, where there is no character to hold on to.
  const { from, to } = TextSelection.between(editor.state.doc.resolve(picked.from), editor.state.doc.resolve(picked.to));
  // The editor is bound to the document by the time words in it can be selected.
  const sync = ySyncPluginKey.getState(editor.state)!;
  const at = (position: number) => Y.relativePositionToJSON(absolutePositionToRelativePosition(position, sync.type, sync.binding.mapping));
  // Each end is held by a character inside the words: a position at the edge of a paragraph stays at the edge,
  // and words typed beside the comment would be taken into it. A single character has no second to hold.
  return { from: at(Math.min(from + 1, to - 1) + (to - from > 1 ? 0 : 1)), to: at(to - 1) };
}

export function useComments(session: Session) {
  const [list, setList] = useState(() => readComments(session.doc));
  useEffect(() => {
    const read = () => setList(readComments(session.doc));
    read();
    return watchComments(session.doc, read);
  }, [session]);
  return list;
}

const marks = new PluginKey("comments");

/** Shades the words that have an open comment, from the comments as they are at each drawing. */
function useShading(editor: Editor, open: Comment[]) {
  useEffect(() => {
    if (editor.isDestroyed) return;
    editor.registerPlugin(
      new Plugin({
        key: marks,
        props: {
          decorations: (state) =>
            DecorationSet.create(
              state.doc,
              open.flatMap((comment) => {
                const spot = spotOf(editor, comment);
                return spot ? [Decoration.inline(spot.from, spot.to, { class: "doc-comment" })] : [];
              }),
            ),
        },
      }),
    );
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(marks);
    };
  }, [editor, open]);
}

function Write({ label, action, send, cancel }: { label: string; action: string; send: (text: string) => void; cancel?: () => void }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        send(text);
        setText("");
      }}
    >
      <Textarea aria-label={label} placeholder={label} maxLength={MOST_COMMENT} value={text} onChange={(event) => setText(event.target.value)} autoFocus={Boolean(cancel)} />
      <div className="row">
        {cancel && <Button onClick={cancel}>Cancel</Button>}
        <Button type="submit" variant="default" disabled={!text.trim()}>
          {action}
        </Button>
      </div>
    </form>
  );
}

export function Comments({ editor, session, editable, list, close }: { editor: Editor; session: Session; editable: boolean; list: Comment[]; close: () => void }) {
  const [showResolved, setShowResolved] = useState(false);
  // The same list until the comments change, so that the shading is not set up on every drawing.
  const open = useMemo(() => list.filter((comment) => !comment.resolved), [list]);
  useShading(editor, open);
  const picked = useEditorState({ editor, selector: ({ editor }) => (editor.state.selection.empty ? null : { from: editor.state.selection.from, to: editor.state.selection.to }) });
  const shown = list.filter((comment) => comment.resolved === showResolved);
  const resolved = list.filter((comment) => comment.resolved).length;

  const goTo = (comment: Comment) => {
    const spot = spotOf(editor, comment);
    if (!spot) return;
    editor.commands.setTextSelection(spot);
    const { node } = editor.view.domAtPos(spot.from);
    (node instanceof Element ? node : node.parentElement)?.scrollIntoView({ block: "center" });
  };
  const quote = (comment: Comment) => {
    const spot = spotOf(editor, comment);
    return spot ? editor.state.doc.textBetween(spot.from, spot.to, " ").slice(0, 80) : "";
  };

  return (
    <aside className="doc-comments" aria-label="Comments">
      <header>
        <h2>Comments</h2>
        <span className="grow" />
        <IconButton label="Close comments" icon={X} onClick={close} />
      </header>
      {editable &&
        (picked ? (
          <Write label="Comment on the selected words" action="Comment" send={(text) => addComment(session.doc, { author: me().name, text, ...savedSpot(editor, picked) }, newId())} />
        ) : (
          <p className="caption">Select some words to comment on them.</p>
        ))}
      {!shown.length && <p className="caption">{showResolved ? "Nothing resolved yet." : "No comments."}</p>}
      <ul>
        {shown.map((comment) => (
          <li key={comment.id}>
            <button type="button" className="doc-quote" onClick={() => goTo(comment)}>
              {quote(comment) || "The words were removed"}
            </button>
            {[comment, ...comment.replies].map((entry) => (
              <p key={entry.id}>
                <strong>{entry.author}</strong>
                {entry.text}
              </p>
            ))}
            {editable && (
              <>
                {!comment.resolved && <Write label={`Reply to ${comment.author}`} action="Reply" send={(text) => addReply(session.doc, comment.id, { author: me().name, text }, newId())} />}
                <div className="row">
                  <Button icon={Check} onClick={() => setResolved(session.doc, comment.id, !comment.resolved)}>
                    {comment.resolved ? "Reopen" : "Resolve"}
                  </Button>
                  <IconButton label="Delete comment" icon={Trash2} onClick={() => removeComment(session.doc, comment.id)} />
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {(resolved > 0 || showResolved) && <Button onClick={() => setShowResolved(!showResolved)}>{showResolved ? "Back to open comments" : `Resolved (${resolved})`}</Button>}
    </aside>
  );
}
