/** The collaboration engine as the interface uses it. Loaded only by the screens that need it. */
import { createCollab } from "@/engine/collab/collab";
import { httpCopies } from "@/engine/collab/copy-client";
import { relayTransport } from "@/engine/collab/relay-client";
import { platform } from "@/platform/current";

export type { AppKind, Collab, CopyState, DocInfo, Person, Role, SavedDocument, Session, Status } from "@/engine/collab/contract";
export { addComment, addReply, MOST_COMMENT, readComments, removeComment, setResolved, watchComments, type Comment } from "@/engine/collab/comments";
export { fromBase64Url, toBase64Url } from "@/engine/collab/keys";

export const collab = createCollab({
  copies: httpCopies((room) => `${platform.relayOrigin()}/api/collab/copy?room=${room}`),
  transport: relayTransport((room) => `${platform.relayOrigin().replace(/^http/, "ws")}/api/collab?room=${room}`),
});

/** Turning documents into files and back. Each loads its library only when first used. */
export async function toDocx(doc: import("@/engine/collab/export-docx").DocNode, title: string) {
  return (await import("@/engine/collab/export-docx")).docxBlob(doc, title);
}
export async function toMarkdown(html: string) {
  const { blocksToMarkdown, htmlToBlocks } = await import("@/engine/core/html-blocks");
  return blocksToMarkdown(htmlToBlocks(html));
}
export async function docxToHtml(file: { name: string; blob: Blob }) {
  const [{ convertDocx }, { blocksToHtml }] = await Promise.all([import("@/engine/core/docx"), import("@/engine/core/html-blocks")]);
  return blocksToHtml((await convertDocx(file, true)).blocks);
}
