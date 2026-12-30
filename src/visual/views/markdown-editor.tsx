"use client";
import { fileStore } from "@/visual/workspace/files";
import { Textarea } from "@/visual/components/ui/textarea";
import { Code, Download, FileDown, FolderOpen } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import type { EngineFile } from "@/bridge";
import { useLongText } from "@/visual/components/useLongText";
import { Button } from "@/visual/components/controls";
import { chooseFiles, copyText, downloadText } from "@/visual/lib/output";
import { WRAPPED } from "@/visual/lib/bigText";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useActiveTool } from "@/visual/tool/useActiveTool";
import type { ViewProps } from ".";
import { htmlPage, markdownToSafeHtml } from "./markdown-html";

const START = `# Release notes

Write **Markdown** on one side and read it on the other.

- [x] Tables and task lists
- [ ] Your own text

| Tool | Where it runs |
| :--- | :--- |
| Editor | This device |
`;
const draft = fileStore("markdown", (value) => (typeof value === "string" ? value : START), () => "");
const MAX_FILE = 2 * 1024 * 1024;
// The preview has no scripts, and may not load anything from anywhere.
const FRAME = htmlPage(
  "",
  "Preview",
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">\n`,
);

/** Puts the site's current colors on the preview. */
function paint(frame: HTMLIFrameElement) {
  const page = frame.contentDocument?.documentElement;
  if (!page) return;
  const probe = document.createElement("span");
  frame.parentElement!.append(probe);
  for (const [name, token] of Object.entries({ text: "text", bg: "surface", soft: "soft", line: "edge", muted: "muted", link: "accent" })) {
    probe.style.color = `var(--${token})`;
    page.style.setProperty(`--${name}`, getComputedStyle(probe).color);
  }
  probe.remove();
  page.style.color = "var(--text)";
  page.style.background = "var(--bg)";
}

function Preview({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(0);
  const show = useCallback(() => {
    const body = frame.current?.contentDocument?.body;
    if (!body || !loaded) return;
    // Only sanitized HTML reaches here. Writing into the page keeps its scroll position.
    body.innerHTML = html;
    // Links must not replace the preview. The sandbox blocks new windows, so they do nothing.
    for (const link of body.querySelectorAll("a")) link.target = "_blank";
  }, [html, loaded]);
  useEffect(show, [show]);
  useEffect(() => {
    if (!loaded) return;
    const repaint = () => frame.current && paint(frame.current);
    repaint();
    const observer = new MutationObserver(repaint);
    observer.observe(document.documentElement, { attributes: true });
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    system.addEventListener("change", repaint);
    return () => {
      observer.disconnect();
      system.removeEventListener("change", repaint);
    };
  }, [loaded]);
  return (
    <iframe
      ref={frame}
      className="md-frame"
      title="Preview"
      // The same origin lets this page write into the frame. Scripts stay off.
      sandbox="allow-same-origin"
      srcDoc={FRAME}
      onLoad={() => setLoaded((n) => n + 1)}
    />
  );
}

export default function MarkdownEditor({ onBench }: ViewProps) {
  const id = useId();
  const text = useStore(draft);
  const long = useLongText(text, draft.set, WRAPPED);
  // Of a long document the preview draws the part being edited. Saving and exporting take all of it.
  const later = useDeferredValue(long.box.value);
  const html = useMemo(() => {
    try {
      return markdownToSafeHtml(later);
    } catch {
      return "<p>This text is too deeply nested to preview.</p>";
    }
  }, [later]);

  const open = (files: EngineFile[]) => {
    const [file] = files;
    if (!file) return false;
    if (file.blob.size > MAX_FILE) toast(`${file.name} is too large. This editor opens files up to 2 MB.`);
    else
      void file.blob.text().then((content) => {
        if (content.includes("\0")) return toast(`${file.name} is not a text file.`);
        const before = draft.get();
        draft.set(content);
        toast(`${file.name} opened`, () => draft.set(before));
      });
    return true;
  };
  const save = () => downloadText(text, "document.md");
  const title = () => /^#\s+(.+)$/m.exec(text)?.[1] ?? "Document";
  const exportHtml = () => downloadText(htmlPage(markdownToSafeHtml(text), title()), "document.html");
  const copyHtml = () => copyText(markdownToSafeHtml(text), "HTML copied");
  useActiveTool({
    slug: "markdown-editor",
    copy: copyHtml,
    download: save,
    addFiles: onBench ? undefined : open,
    setText: onBench ? undefined : draft.set,
  });

  return (
    <div className="view fill">
      <div className="row wrap">
        <Button icon={FolderOpen} onClick={() => chooseFiles({ accept: ".md,.markdown,.txt,text/*" }, open)}>
          Open file
        </Button>
        <Button icon={Download} disabled={!text} onClick={save}>
          Save .md
        </Button>
        <Button icon={FileDown} disabled={!text} onClick={exportHtml}>
          Export HTML
        </Button>
        <Button icon={Code} disabled={!text} onClick={copyHtml}>
          Copy HTML
        </Button>
      </div>
      <div className="md-panes">
        <div className="md-pane">
          <label className="field-label" htmlFor={id}>
            Markdown
          </label>
          {long.pager}
          <Textarea className="view-area mono" id={id} {...long.box} spellCheck />
        </div>
        <div className="md-pane">
          <span className="field-label" aria-hidden>
            Preview
          </span>
          <div className="md-preview">
            <Preview html={html} />
          </div>
        </div>
      </div>
    </div>
  );
}
