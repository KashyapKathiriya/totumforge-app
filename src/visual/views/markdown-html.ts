import { marked } from "marked";

/**
 * Turns Markdown into HTML that is safe to show and to save. Markdown can carry any HTML,
 * so the result is rebuilt from a list of allowed elements and attributes. Nothing else survives.
 */
const ALLOWED = new Set(
  "a abbr b blockquote br caption cite code dd del details dfn div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre q s samp small span strong sub summary sup table tbody td tfoot th thead tr u ul var".split(
    " ",
  ),
);
/** Dropped together with everything inside. */
const DROPPED = new Set("script style template iframe object embed noscript svg math form textarea select button title head".split(" "));
const ATTRIBUTES: Record<string, string[]> = {
  a: ["href", "title"],
  img: ["src", "alt", "title", "width", "height"],
  th: ["align", "colspan", "rowspan"],
  td: ["align", "colspan", "rowspan"],
  ol: ["start"],
  code: ["class"],
  details: ["open"],
};

function safeUrl(value: string, image: boolean) {
  // Browsers ignore spaces and control characters inside a scheme, so judge the address without them.
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(value.replace(/[\u0000- ]/g, ""))?.[1].toLowerCase();
  if (!scheme || scheme === "http" || scheme === "https") return true;
  return image ? /^\s*data:image\/(png|jpeg|gif|webp);/i.test(value) : scheme === "mailto";
}

function copy(from: Node, to: Node, doc: Document, depth: number) {
  if (depth > 100) return;
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) to.appendChild(doc.createTextNode(node.textContent ?? ""));
    if (!(node instanceof Element)) continue;
    const name = node.localName;
    if (DROPPED.has(name)) continue;
    // A task list box becomes a plain sign with a name.
    if (name === "input") {
      if (node.getAttribute("type") !== "checkbox") continue;
      const done = node.hasAttribute("checked");
      const sign = doc.createElement("span");
      sign.className = "task";
      sign.setAttribute("role", "img");
      sign.setAttribute("aria-label", done ? "Done" : "Not done");
      sign.textContent = done ? "☑" : "☐";
      to.appendChild(sign);
      continue;
    }
    if (!ALLOWED.has(name)) {
      copy(node, to, doc, depth + 1);
      continue;
    }
    const element = doc.createElement(name);
    for (const attribute of ATTRIBUTES[name] ?? []) {
      const value = node.getAttribute(attribute);
      if (value === null || ((attribute === "href" || attribute === "src") && !safeUrl(value, attribute === "src"))) continue;
      element.setAttribute(attribute, value);
    }
    if (name === "a") element.setAttribute("rel", "noopener noreferrer");
    if (name === "img" && !element.hasAttribute("alt")) element.setAttribute("alt", "");
    copy(node, element, doc, depth + 1);
    to.appendChild(element);
  }
}

export function markdownToSafeHtml(markdown: string): string {
  // Both documents are inert: nothing in them runs or loads.
  const source = new DOMParser().parseFromString(marked.parse(markdown, { async: false, gfm: true }), "text/html");
  const clean = document.implementation.createHTMLDocument("");
  copy(source.body, clean.body, clean, 0);
  return clean.body.innerHTML;
}

export const PAGE_CSS = `body{font:16px/1.6 system-ui,sans-serif;margin:0 auto;max-width:760px;padding:16px;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.25}img{max-width:100%}
pre{overflow:auto;padding:12px;border-radius:7px;background:var(--soft,#f3f7f6);overflow-wrap:normal}
code{font-family:ui-monospace,Consolas,monospace;font-size:.9em}
blockquote{margin:0;padding-left:16px;border-left:3px solid var(--line,#cbd6d4);color:var(--muted,#4e6664)}
table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid var(--line,#cbd6d4);padding:6px 10px;overflow-wrap:normal}
li:has(>.task),li:has(>p>.task){list-style:none}.task{margin-right:6px}
a{color:var(--link,#00705c)}hr{border:0;border-top:1px solid var(--line,#cbd6d4)}`;

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const htmlPage = (body: string, title: string, head = "") => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${head}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${PAGE_CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
