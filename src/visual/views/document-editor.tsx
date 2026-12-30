"use client";
import { Input } from "@/visual/components/ui/input";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Columns3,
  Download,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Rows3,
  Search,
  Strikethrough,
  Table,
  Trash2,
  Underline,
  Undo2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { collab, docxToHtml, toDocx, toMarkdown, type Session } from "@/bridge/collab";
import { CollabScreen } from "@/visual/collab/CollabScreen";
import { me } from "@/visual/collab/person";
import { useExpand, WorkBar } from "@/visual/collab/WorkBar";
import { Button, IconButton } from "@/visual/components/controls";
import { Dialog } from "@/visual/shell/Dialog";
import { chooseFiles, downloadFile, downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { htmlPage, markdownToSafeHtml, PAGE_CSS } from "./markdown-html";
import { FindBar } from "./doc-find-bar";
import type { ViewProps } from "./index";

const PICTURE_SIDE = 1600;
/** Fonts every system has a match for, so a shared document looks alike everywhere and in Word. */
const FONTS = ["Arial", "Courier New", "Georgia", "Times New Roman", "Trebuchet MS", "Verdana"];
const SIZES = [8, 9, 10, 11, 12, 14, 18, 24, 30, 36, 48];
const fileName = (title: string, ending: string) => `${title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "document"}.${ending}`;

/** The pictures travel inside the document, so they are made small enough to share. */
async function shrink(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, PICTURE_SIDE / Math.max(bitmap.width, bitmap.height));
  const [width, height] = [Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)];
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  const png = canvas.toDataURL("image/png");
  return { src: png.length < 600_000 ? png : canvas.toDataURL("image/jpeg", 0.82), width, height };
}

/** Another person's cursor. Their name and color come over the network, so only plain text and a checked color are used. */
function caret(user: { name?: unknown; color?: unknown }) {
  const color = typeof user.color === "string" && /^#[\da-f]{6}$/i.test(user.color) ? user.color : "#808080";
  const cursor = document.createElement("span");
  cursor.className = "collaboration-carets__caret";
  cursor.style.borderColor = color;
  const label = document.createElement("span");
  label.className = "collaboration-carets__label";
  label.style.backgroundColor = color;
  label.textContent = String(user.name ?? "Guest").slice(0, 40);
  cursor.append(label);
  return cursor;
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const is = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: [1, 2, 3].find((level) => editor.isActive("heading", { level })) ?? 0,
      code: editor.isActive("codeBlock"),
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      highlight: editor.isActive("highlight"),
      link: editor.isActive("link"),
      bullet: editor.isActive("bulletList"),
      ordered: editor.isActive("orderedList"),
      task: editor.isActive("taskList"),
      quote: editor.isActive("blockquote"),
      left: editor.isActive({ textAlign: "left" }),
      center: editor.isActive({ textAlign: "center" }),
      right: editor.isActive({ textAlign: "right" }),
      table: editor.isActive("table"),
      color: (editor.getAttributes("textStyle").color as string | undefined) ?? "",
      font: (editor.getAttributes("textStyle").fontFamily as string | undefined) ?? "",
      size: (editor.getAttributes("textStyle").fontSize as string | undefined) ?? "",
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  });
  // Tiptap's own focus() waits for the next frame, and what is typed before then would be lost. So focus now too.
  const chain = () => {
    editor.view.focus();
    return editor.chain().focus();
  };
  const toggle = (label: string, icon: typeof Bold, on: boolean | undefined, run: () => void, disabled?: boolean) => (
    <IconButton label={label} icon={icon} aria-pressed={on} disabled={disabled} onClick={run} />
  );
  const arrows = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || !(event.target instanceof HTMLButtonElement)) return;
    const buttons = [...bar.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    event.preventDefault();
    buttons[(buttons.indexOf(event.target) + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length].focus();
  };
  const picture = () =>
    chooseFiles({ accept: "image/png,image/jpeg,image/webp,image/gif" }, ([file]) => {
      void shrink(file.blob)
        .then((image) => chain().setImage(image).run())
        .catch(() => toast("That picture could not be opened"));
    });
  const link = (address: string) => {
    setLinking(null);
    const href = address.trim();
    if (!href) return chain().extendMarkRange("link").unsetLink().run();
    const full = /^(https?:|mailto:)/i.test(href) ? href : `https://${href}`;
    if (editor.state.selection.empty && !is.link)
      return chain()
        .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href: full } }] })
        .run();
    chain().extendMarkRange("link").setLink({ href: full }).run();
  };

  return (
    <div className="doc-toolbar" role="toolbar" aria-label="Formatting" ref={bar} onKeyDown={arrows}>
      {toggle("Undo", Undo2, undefined, () => chain().undo().run(), !is.undo)}
      {toggle("Redo", Redo2, undefined, () => chain().redo().run(), !is.redo)}
      <span className="doc-divider" />
      <select
        className="select input"
        aria-label="Text style"
        value={is.code ? "code" : is.heading}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "code") return chain().setCodeBlock().run();
          const level = Number(value) as 0 | 1 | 2 | 3;
          if (level) chain().setHeading({ level }).run();
          else chain().setParagraph().run();
        }}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
        <option value="code">Code block</option>
      </select>
      <select className="select input" aria-label="Font" value={is.font} onChange={(event) => (event.target.value ? chain().setFontFamily(event.target.value) : chain().unsetFontFamily()).run()}>
        <option value="">Default font</option>
        {/* A font that arrived with an opened file is still listed. */}
        {(is.font && !FONTS.includes(is.font) ? [is.font, ...FONTS] : FONTS).map((font) => (
          <option key={font} value={font}>
            {font}
          </option>
        ))}
      </select>
      <select className="select input doc-size" aria-label="Font size" value={is.size} onChange={(event) => (event.target.value ? chain().setFontSize(event.target.value) : chain().unsetFontSize()).run()}>
        <option value="">Size</option>
        {(is.size && !SIZES.some((size) => `${size}pt` === is.size) ? [is.size, ...SIZES.map((size) => `${size}pt`)] : SIZES.map((size) => `${size}pt`)).map((size) => (
          <option key={size} value={size}>
            {size.replace(/pt$/, "")}
          </option>
        ))}
      </select>
      {toggle("Bold", Bold, is.bold, () => chain().toggleBold().run())}
      {toggle("Italic", Italic, is.italic, () => chain().toggleItalic().run())}
      {toggle("Underline", Underline, is.underline, () => chain().toggleUnderline().run())}
      {toggle("Strikethrough", Strikethrough, is.strike, () => chain().toggleStrike().run())}
      {toggle("Inline code", Code, undefined, () => chain().toggleCode().run())}
      {toggle("Highlight", Highlighter, is.highlight, () => chain().toggleHighlight().run())}
      <input
        type="color"
        className="doc-color"
        aria-label="Text color"
        data-tip="Text color"
        value={/^#[\da-f]{6}$/i.test(is.color) ? is.color : "#08211f"}
        onChange={(event) => chain().setColor(event.target.value).run()}
      />
      {toggle("Link", Link2, is.link, () => setLinking((editor.getAttributes("link").href as string) ?? ""))}
      <span className="doc-divider" />
      {toggle("Bulleted list", List, is.bullet, () => chain().toggleBulletList().run())}
      {toggle("Numbered list", ListOrdered, is.ordered, () => chain().toggleOrderedList().run())}
      {toggle("Checklist", ListChecks, is.task, () => chain().toggleTaskList().run())}
      {toggle("Quote", Quote, is.quote, () => chain().toggleBlockquote().run())}
      {toggle("Align left", AlignLeft, is.left, () => chain().setTextAlign("left").run())}
      {toggle("Center", AlignCenter, is.center, () => chain().setTextAlign("center").run())}
      {toggle("Align right", AlignRight, is.right, () => chain().setTextAlign("right").run())}
      <span className="doc-divider" />
      {toggle("Picture", ImagePlus, undefined, picture)}
      {toggle("Divider", Minus, undefined, () => chain().setHorizontalRule().run())}
      {toggle("Table", Table, undefined, () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), is.table)}
      {is.table && (
        <>
          {toggle("Add row", Rows3, undefined, () => chain().addRowAfter().run())}
          {toggle("Add column", Columns3, undefined, () => chain().addColumnAfter().run())}
          {toggle("Delete table", Trash2, undefined, () => chain().deleteTable().run())}
        </>
      )}
      {linking !== null && (
        <Dialog className="collab-dialog" aria-labelledby="link-title" onClose={() => setLinking(null)}>
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault();
              link(new FormData(event.currentTarget).get("address") as string);
            }}
          >
            <h2 id="link-title">Link</h2>
            <Input name="address" aria-label="Address" placeholder="https://example.com" defaultValue={linking} autoFocus />
            <p className="caption">Leave it empty to remove the link.</p>
            <div className="row">
              <Button onClick={() => setLinking(null)}>Cancel</Button>
              <Button variant="default" type="submit">
                Apply
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function Downloads({ editor, title, onClose }: { editor: Editor; title: string; onClose: () => void }) {
  const html = () => editor.getHTML();
  const formats: [string, string, () => void | Promise<void>][] = [
    ["Word", ".docx", async () => downloadFile({ name: fileName(title, "docx"), blob: await toDocx(editor.getJSON(), title) })],
    ["PDF", "through the print window", () => window.print()],
    ["Markdown", ".md, simpler formatting", async () => downloadText(await toMarkdown(html()), fileName(title, "md"))],
    ["Web page", ".html", () => downloadText(htmlPage(html(), title, `<style>${PAGE_CSS}</style>`), fileName(title, "html"))],
    ["Plain text", ".txt", () => downloadText(editor.getText({ blockSeparator: "\n\n" }), fileName(title, "txt"))],
  ];
  return (
    <Dialog className="collab-dialog" aria-labelledby="download-title" onClose={onClose}>
      <h2 id="download-title">Download</h2>
      {formats.map(([name, hint, save]) => (
        <div className="collab-link" key={name}>
          <div>
            <strong>{name}</strong>
            <p className="caption">{hint}</p>
          </div>
          <Button
            icon={Download}
            aria-label={`Download as ${name}`}
            onClick={() => {
              onClose();
              // The dialog has to be gone before the page is printed.
              setTimeout(() => void Promise.resolve(save()).catch(() => toast("That file could not be made")), 50);
            }}
          >
            Download
          </Button>
        </div>
      ))}
    </Dialog>
  );
}

/** Content waiting for its new document's editor, which knows how to read HTML. */
const pending = new Map<string, string>();

interface Frame {
  session: Session;
  back: () => void;
  expanded: boolean;
  expand: () => void;
}

function Writing({ session, back, expanded, expand }: Frame) {
  const editable = session.role === "edit";
  const [downloading, setDownloading] = useState(false);
  // Counts the times it was asked for, so that asking again selects the field.
  const [finding, setFinding] = useState(0);
  // The browser's own find cannot replace, so its keys open this one.
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !["f", "h"].includes(event.key.toLowerCase())) return;
      event.preventDefault();
      setFinding((times) => times + 1);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const editor = useEditor(
    {
      immediatelyRender: false,
      editable,
      extensions: [
        StarterKit.configure({ undoRedo: false, link: { openOnClick: !editable, protocols: ["mailto"] } }),
        Collaboration.configure({ document: session.doc, field: "content" }),
        CollaborationCaret.configure({ provider: { awareness: session.awareness }, user: { ...me(), role: session.role }, render: caret }),
        TableKit,
        TaskList,
        TaskItem.configure({ nested: true }),
        Image.configure({ allowBase64: true }),
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        TextStyle,
        Color,
        FontFamily,
        FontSize,
        Highlight,
        Placeholder.configure({ placeholder: "Start writing" }),
      ],
      editorProps: {
        attributes: { class: "doc-content", role: "textbox", "aria-label": "Document", "aria-multiline": "true" },
      },
      onCreate: ({ editor }) => {
        const html = pending.get(session.id);
        if (html === undefined) return;
        pending.delete(session.id);
        editor.commands.setContent(html);
      },
    },
    [session, editable],
  );
  const words = useEditorState({ editor, selector: ({ editor }) => editor?.getText().match(/\S+/g)?.length ?? 0 });
  return (
    <>
      <WorkBar
        session={session}
        slug="document-editor"
        expanded={expanded}
        onExpand={expand}
        onBack={back}
        actions={
          editor && (
            <>
              <Button icon={Search} onClick={() => setFinding((times) => times + 1)}>
                <span className="label">Find</span>
              </Button>
              <Button icon={Download} onClick={() => setDownloading(true)}>
                <span className="label">Download</span>
              </Button>
            </>
          )
        }
      />
      {editor && (
        <>
          {editable && <Toolbar editor={editor} />}
          {finding > 0 && <FindBar editor={editor} editable={editable} focus={finding} close={() => setFinding(0)} />}
          <div className="doc-scroll">
            <div className="doc-page">
              <EditorContent editor={editor} />
            </div>
          </div>
          <p className="doc-foot caption">
            {words} {words === 1 ? "word" : "words"}
          </p>
          {downloading && <Downloads editor={editor} title={session.info().title} onClose={() => setDownloading(false)} />}
        </>
      )}
    </>
  );
}

function Document({ session, back }: { session: Session; back: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [expanded, expand] = useExpand(frame, false);
  const shared = { session, back, expanded, expand };
  return (
    <div className="collab" ref={frame} data-own-input>
      {session.ready() ? (
        <Writing {...shared} />
      ) : (
        <>
          <WorkBar session={session} slug="document-editor" expanded={expanded} onExpand={expand} onBack={back} />
          <div className="collab-waiting">
            <p>Waiting for someone who has this document.</p>
            <p className="caption">It appears as soon as one of them has it open.</p>
          </div>
        </>
      )}
    </div>
  );
}

/** Text from a file, as a new document. */
function openFile(show: (id: string) => void) {
  chooseFiles({ accept: ".docx,.md,.markdown,.html,.htm,.txt" }, ([file]) => {
    void (async () => {
      const ending = file.name.split(".").pop()!.toLowerCase();
      const text = ending === "docx" ? "" : await file.blob.text();
      const html =
        ending === "docx"
          ? await docxToHtml(file)
          : ending === "md" || ending === "markdown"
            ? markdownToSafeHtml(text)
            : ending === "html" || ending === "htm"
              ? text
              : text
                  .split(/\r?\n/)
                  .map((line) => `<p>${line.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</p>`)
                  .join("");
      const made = await collab.create("document", file.name.replace(/\.[^.]+$/, ""));
      pending.set(made.id, html);
      show(made.id);
    })().catch((error: Error) => toast(error.message || "That file could not be opened"));
  });
}
export default function DocumentEditor({ onBench }: ViewProps) {
  return (
    <CollabScreen
      kind="document"
      onBench={onBench}
      extra={(show) => (
        <Button icon={Upload} onClick={() => openFile(show)}>
          Open a file
        </Button>
      )}
    >
      {(session, back) => <Document key={session.id} session={session} back={back} />}
    </CollabScreen>
  );
}
