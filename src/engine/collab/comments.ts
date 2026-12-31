/**
 * Comments on a shared document. They travel in the document's own data, beside its text, so the text's shape
 * does not change and an older copy of the app loses nothing. Everything read back may come from someone else.
 */
import * as Y from "yjs";

export interface Reply {
  id: string;
  author: string;
  text: string;
  at: number;
}
export interface Comment extends Reply {
  /** Where the words are, as positions that stay with them while others type. */
  from: unknown;
  to: unknown;
  resolved: boolean;
  replies: Reply[];
}

export const MOST_COMMENT = 2000;
const store = (doc: Y.Doc) => doc.getMap<unknown>("comments");
const words = (value: unknown, most: number) => (typeof value === "string" ? value.slice(0, most) : "");

export const watchComments = (doc: Y.Doc, changed: () => void) => {
  store(doc).observe(changed);
  return () => store(doc).unobserve(changed);
};

export function addComment(doc: Y.Doc, { author, text, from, to }: { author: string; text: string; from: unknown; to: unknown }, id: string, at = Date.now()) {
  if (text.trim()) store(doc).set(id, { author, text: words(text.trim(), MOST_COMMENT), from, to, at });
}
/** Each reply has its own entry, so two people replying at once both stay. */
export function addReply(doc: Y.Doc, comment: string, { author, text }: { author: string; text: string }, id: string, at = Date.now()) {
  if (text.trim()) store(doc).set(`${comment}/${id}`, { author, text: words(text.trim(), MOST_COMMENT), at });
}
export function setResolved(doc: Y.Doc, comment: string, resolved: boolean) {
  if (resolved) store(doc).set(`${comment}/resolved`, true);
  else store(doc).delete(`${comment}/resolved`);
}
export function removeComment(doc: Y.Doc, comment: string) {
  const map = store(doc);
  doc.transact(() => [...map.keys()].filter((key) => key === comment || key.startsWith(`${comment}/`)).forEach((key) => map.delete(key)));
}

/** Oldest first. */
export function readComments(doc: Y.Doc): Comment[] {
  const map = store(doc);
  const entry = (id: string, value: unknown): Reply | null => {
    const given = value as Partial<Comment> | null;
    const text = words(given?.text, MOST_COMMENT);
    return given && text ? { id, text, author: words(given.author, 40) || "Guest", at: Number.isFinite(given.at) ? given.at! : 0 } : null;
  };
  const found: Comment[] = [];
  for (const [key, value] of map.entries()) {
    if (key.includes("/")) continue;
    const base = entry(key, value);
    if (!base) continue;
    const { from, to } = value as Comment;
    found.push({ ...base, from, to, resolved: map.get(`${key}/resolved`) === true, replies: [] });
  }
  for (const [key, value] of map.entries()) {
    const [parent, id] = key.split("/");
    const reply = id && id !== "resolved" ? entry(id, value) : null;
    if (reply) found.find((comment) => comment.id === parent)?.replies.push(reply);
  }
  for (const comment of found) comment.replies.sort((a, b) => a.at - b.at);
  return found.sort((a, b) => a.at - b.at);
}
