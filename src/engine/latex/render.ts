/**
 * The LaTeX preview engine: the common parts of an article or report, as safe HTML. It is not TeX. What it does
 * not know is reported with its line, and the words inside are still shown. No DOM here: mathematics is drawn
 * by the function the caller gives, so another site can use this with its own.
 */

export interface Problem {
  line: number;
  message: string;
}

/** Returns HTML for one piece of mathematics, or throws with a message. */
export type DrawMath = (tex: string, display: boolean, macros: Record<string, string>) => string;

export interface Rendered {
  html: string;
  title: string;
  problems: Problem[];
}

export const MOST_SOURCE = 200_000;
const MOST_EXPANSIONS = 2_000;
const MOST_DEPTH = 40;
const MOST_OUTPUT = 2_000_000;

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** Comments go, but every line stays, so that line numbers hold. Verbatim text keeps its percent signs. */
function uncomment(source: string): string {
  let verbatim = false;
  return source
    .split("\n")
    .map((line) => {
      if (verbatim) {
        if (/\\end\{(verbatim|lstlisting)\}/.test(line)) verbatim = false;
        return line;
      }
      if (/\\begin\{(verbatim|lstlisting)\}/.test(line)) verbatim = true;
      return line.replace(/((?:^|[^\\])(?:\\\\)*)%.*$/, "$1");
    })
    .join("\n");
}

interface Macro {
  args: number;
  body: string;
}

const THEOREMS: Record<string, string> = {
  theorem: "Theorem",
  lemma: "Lemma",
  corollary: "Corollary",
  proposition: "Proposition",
  definition: "Definition",
  example: "Example",
  remark: "Remark",
};

const ACCENTS: Record<string, string> = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030c", u: "\u0306", H: "\u030b" };

const SYMBOLS: Record<string, string> = {
  LaTeX: "LaTeX",
  TeX: "TeX",
  ldots: "…",
  dots: "…",
  textbackslash: "\\",
  textasciitilde: "~",
  textasciicircum: "^",
  copyright: "©",
  S: "§",
  P: "¶",
  euro: "€",
  pounds: "£",
  dag: "†",
  textbar: "|",
  textless: "<",
  textgreater: ">",
  quad: "\u2003",
  qquad: "\u2003\u2003",
  ss: "ß",
  ae: "æ",
  oe: "œ",
  o: "ø",
  l: "ł",
};

const STYLES: Record<string, [string, string]> = {
  textbf: ["<strong>", "</strong>"],
  textit: ["<em>", "</em>"],
  emph: ["<em>", "</em>"],
  underline: ["<u>", "</u>"],
  texttt: ["<code>", "</code>"],
  textsc: ['<span class="lx-sc">', "</span>"],
  textsf: ['<span class="lx-sf">', "</span>"],
  textrm: ["", ""],
  text: ["", ""],
  mbox: ["", ""],
  textsuperscript: ["<sup>", "</sup>"],
  textsubscript: ["<sub>", "</sub>"],
};

/** Commands that change layout in ways a web page does not follow. They and their arguments are skipped. */
const SKIPPED: Record<string, number> = {
  documentclass: 1,
  usepackage: 1,
  pagestyle: 1,
  thispagestyle: 1,
  setlength: 2,
  addtolength: 2,
  setcounter: 2,
  vspace: 1,
  hspace: 1,
  bibliographystyle: 1,
  noindent: 0,
  indent: 0,
  centering: 0,
  raggedright: 0,
  raggedleft: 0,
  smallskip: 0,
  medskip: 0,
  bigskip: 0,
  vfill: 0,
  hfill: 0,
  hline: 0,
  toprule: 0,
  midrule: 0,
  bottomrule: 0,
  protect: 0,
  relax: 0,
  frenchspacing: 0,
  appendix: 0,
  tiny: 0,
  scriptsize: 0,
  footnotesize: 0,
  small: 0,
  normalsize: 0,
  large: 0,
  Large: 0,
  LARGE: 0,
  huge: 0,
  Huge: 0,
  bfseries: 0,
  itshape: 0,
  ttfamily: 0,
};

const SECTIONS = ["section", "subsection", "subsubsection"];

export function renderLatex(input: string, drawMath: DrawMath): Rendered {
  const problems: Problem[] = [];
  const seen = new Set<string>();
  const source = uncomment(input.slice(0, MOST_SOURCE).replaceAll("\r\n", "\n"));
  const starts = [0];
  for (let i = source.indexOf("\n"); i >= 0; i = source.indexOf("\n", i + 1)) starts.push(i + 1);
  const lineAt = (at: number) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= at) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  const problem = (at: number, message: string) => {
    if (seen.has(message) || problems.length >= 30) return;
    seen.add(message);
    problems.push({ line: lineAt(at), message });
  };
  if (input.length > MOST_SOURCE) problem(MOST_SOURCE, "Only the first 200,000 characters are shown.");

  const macros = new Map<string, Macro>();
  const labels = new Map<string, string>();
  const theorems = new Map(Object.entries(THEOREMS));
  const footnotes: string[] = [];
  const contents: { level: number; number: string; html: string; id: string }[] = [];
  const cites = new Map<string, number>();
  const counters = { section: [0, 0, 0], equation: 0, figure: 0, table: 0, theorem: 0, anchor: 0 };
  const meta = { title: "", author: "", date: undefined as string | undefined, plainTitle: "" };
  let current = "";
  let expansions = 0;
  let produced = 0;

  const mathMacros = () => Object.fromEntries([...macros].map(([name, { body }]) => [`\\${name}`, body]));
  const math = (tex: string, display: boolean, at: number): string => {
    try {
      return drawMath(tex, display, mathMacros());
    } catch (error) {
      problem(at, `Math: ${error instanceof Error ? error.message.replace(/^KaTeX parse error: /, "") : "could not be drawn"}`);
      return `<code class="lx-bad">${escape(tex)}</code>`;
    }
  };

  /** One run of text, either of the source or of a macro's body. `base` places its problems in the source. */
  class Reader {
    at = 0;
    constructor(
      readonly text: string,
      readonly base: number | null,
      readonly where: number = 0,
    ) {}
    here = () => (this.base === null ? this.where : this.base + this.at);
    done = () => this.at >= this.text.length;
    starts = (prefix: string) => this.text.startsWith(prefix, this.at);
    space() {
      while (/[ \t\n]/.test(this.text[this.at] ?? "")) this.at++;
    }
    /** The text inside matching braces or brackets that start here, or null. */
    group(open = "{", close = "}"): { body: string; from: number } | null {
      const before = this.at;
      this.space();
      if (this.text[this.at] !== open) {
        this.at = before;
        return null;
      }
      const from = ++this.at;
      let depth = 0;
      for (; this.at < this.text.length; this.at++) {
        const char = this.text[this.at]!;
        if (char === "\\") this.at++;
        else if (char === close && depth === 0) return { body: this.text.slice(from, this.at++), from };
        else if (char === "{") depth++;
        else if (char === "}") depth--;
      }
      problem(this.here(), `A ${open} is never closed.`);
      return { body: this.text.slice(from), from };
    }
    option = () => this.group("[", "]")?.body;
    argument(): { body: string; from: number } {
      const found = this.group();
      if (found) return found;
      this.space();
      const from = this.at;
      const command = /^\\([a-zA-Z]+|.)/.exec(this.text.slice(this.at));
      this.at += command ? command[0].length : this.done() ? 0 : 1;
      return { body: this.text.slice(from, this.at), from };
    }
    /** Everything up to the \end that matches, and moves past it. */
    environment(name: string): { body: string; from: number } {
      const from = this.at;
      const marks = new RegExp(`\\\\(begin|end)\\{${name.replace("*", "\\*")}\\}`, "g");
      marks.lastIndex = from;
      let depth = 1;
      for (let found = marks.exec(this.text); found; found = marks.exec(this.text)) {
        depth += found[1] === "begin" ? 1 : -1;
        if (depth === 0) {
          this.at = marks.lastIndex;
          return { body: this.text.slice(from, found.index), from };
        }
      }
      problem(this.here(), `\\begin{${name}} has no \\end{${name}}.`);
      this.at = this.text.length;
      return { body: this.text.slice(from), from };
    }
  }

  const sub = (reader: Reader, part: { body: string; from: number }) => new Reader(part.body, reader.base === null ? null : reader.base + part.from, reader.where);
  const inline = (reader: Reader, part: { body: string; from: number }, depth: number) => blocks(sub(reader, part), depth + 1, true);
  const plain = (text: string) => text.replace(/\\[a-zA-Z]+\*?|[{}$\\]/g, "").replace(/\s+/g, " ").trim();

  const anchor = () => `lx-${++counters.anchor}`;
  const target = (key: string) => labels.set(key, current);
  const reference = (key: string, at: number, eq: boolean) => {
    // Filled in at the end, because a label may come later.
    const mark = `\u0000R${eq ? "e" : "r"}${encodeURIComponent(key)}\u0000${lineAt(at)}\u0000`;
    return mark;
  };

  function items(reader: Reader, part: { body: string; from: number }, kind: string, depth: number): string {
    const inner = sub(reader, part);
    const found: { label?: string; html: string }[] = [];
    // Split at the \item commands that belong to this list, not to one inside it.
    const marks = /\\(begin|end)\{(?:itemize|enumerate|description)\}|\\item(?![a-zA-Z])/g;
    let level = 0;
    const cuts: { at: number; after: number }[] = [];
    for (let m = marks.exec(part.body); m; m = marks.exec(part.body)) {
      if (m[1]) level += m[1] === "begin" ? 1 : -1;
      else if (level === 0) cuts.push({ at: m.index, after: marks.lastIndex });
    }
    cuts.forEach((cut, i) => {
      inner.at = cut.after;
      const label = inner.group("[", "]");
      const from = inner.at;
      const body = part.body.slice(from, cuts[i + 1]?.at ?? part.body.length);
      const before = current;
      if (kind === "enumerate") current = String(i + 1);
      found.push({ label: label ? inline(reader, { body: label.body, from: part.from + label.from }, depth) : undefined, html: blocks(sub(reader, { body, from: part.from + from }), depth + 1) });
      current = before;
    });
    if (kind === "description") return `<dl>${found.map((item) => `<dt>${item.label ?? ""}</dt><dd>${item.html}</dd>`).join("")}</dl>`;
    const tag = kind === "enumerate" ? "ol" : "ul";
    return `<${tag}>${found.map((item) => (item.label === undefined ? `<li>${item.html}</li>` : `<li class="lx-own">${item.label} ${item.html}</li>`)).join("")}</${tag}>`;
  }

  /** Splits at a separator that is outside braces and inner environments. */
  function split(body: string, separator: "&" | "\\\\"): string[] {
    const parts: string[] = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < body.length; i++) {
      if (body[i] === "\\") {
        if (body.startsWith("\\begin{", i)) depth++;
        else if (body.startsWith("\\end{", i)) depth--;
        else if (separator === "\\\\" && body[i + 1] === "\\" && depth === 0) {
          parts.push(body.slice(from, i));
          from = i + 2;
        }
        i++;
      } else if (body[i] === "{") depth++;
      else if (body[i] === "}") depth--;
      else if (body[i] === separator && depth === 0) {
        parts.push(body.slice(from, i));
        from = i + 1;
      }
    }
    parts.push(body.slice(from));
    return parts;
  }

  function tabular(reader: Reader, depth: number, name: string): string {
    if (name === "tabularx") reader.argument();
    reader.option();
    const columns = [...reader.argument().body.replace(/\{[^{}]*\}/g, "")].filter((c) => "lcrpX".includes(c));
    const part = reader.environment(name);
    const align = (i: number) => (columns[i] === "c" ? "center" : columns[i] === "r" ? "right" : "left");
    let offset = 0;
    const rows = split(part.body, "\\\\").map((raw) => {
      const from = part.from + offset;
      offset += raw.length + 2;
      const rule = /\\(hline|midrule|toprule|bottomrule)/.test(raw);
      const body = raw.replace(/\\(hline|midrule|toprule|bottomrule)|\\cline\{[^}]*\}|^\s*\[[^\]]*\]/g, "");
      if (!body.trim()) return { rule, cells: null };
      let column = 0;
      const cells = split(body, "&").map((cell) => {
        const multi = /^\s*\\multicolumn\{(\d+)\}\{[^}]*\}\{([\s\S]*)\}\s*$/.exec(cell);
        const span = multi ? Math.min(Number(multi[1]), 50) : 1;
        const html = inline(reader, { body: multi ? multi[2]! : cell.trim(), from }, depth);
        const cellHtml = `<td${span > 1 ? ` colspan="${span}"` : ""} style="text-align:${multi ? "center" : align(column)}">${html}</td>`;
        column += span;
        return cellHtml;
      });
      return { rule, cells: cells.join("") };
    });
    let html = "";
    let ruled = false;
    for (const row of rows) {
      ruled ||= row.rule;
      if (row.cells === null) continue;
      html += `<tr${ruled ? ' class="lx-rule"' : ""}>${row.cells}</tr>`;
      ruled = false;
    }
    return `<table class="lx-tabular${ruled ? " lx-end" : ""}"><tbody>${html}</tbody></table>`;
  }

  function equations(name: string, part: { body: string; from: number }, reader: Reader): string {
    const at = reader.base === null ? reader.where : reader.base + part.from;
    const starred = name.endsWith("*");
    const bare = name.replace("*", "");
    const rows = bare === "align" || bare === "gather" || bare === "eqnarray" || bare === "flalign";
    const inner = bare === "align" || bare === "eqnarray" || bare === "flalign" ? "align*" : bare === "gather" ? "gather*" : "";
    let anchors = "";
    const number = (row: string) => {
      const keys = [...row.matchAll(/\\label\{([^}]*)\}/g)].map((m) => m[1]!);
      let tex = row.replace(/\\label\{[^}]*\}/g, "");
      if (starred || /\\(nonumber|notag)/.test(tex) || /\\tag\{/.test(tex)) return tex.replace(/\\(nonumber|notag)/g, "");
      current = String(++counters.equation);
      for (const key of keys) target(key);
      const id = anchor();
      anchors += `<span id="${id}"></span>`;
      tex = `${tex.trimEnd()} \\tag{${current}}`;
      return tex;
    };
    const before = current;
    let tex: string;
    if (rows) {
      const lines = split(part.body, "\\\\").filter((row) => row.trim());
      tex = `\\begin{${inner}}${lines.map((row) => number(bare === "eqnarray" ? row.replace(/&\s*([=<>])\s*&/, "&$1") : row)).join("\\\\")}\\end{${inner}}`;
    } else tex = bare === "multline" ? number(`\\begin{gathered}${part.body}\\end{gathered}`) : number(part.body);
    current = before;
    return `<div class="lx-math">${anchors}${math(tex, true, at)}</div>`;
  }

  function environment(reader: Reader, name: string, depth: number): { html: string; block: boolean } {
    const block = (html: string) => ({ html, block: true });
    const bare = name.replace("*", "");
    if (["equation", "align", "gather", "multline", "eqnarray", "flalign", "displaymath"].includes(bare)) {
      return block(equations(name === "displaymath" ? "equation*" : name, reader.environment(name), reader));
    }
    if (name === "verbatim" || name === "lstlisting") {
      if (name === "lstlisting") reader.option();
      return block(`<pre>${escape(reader.environment(name).body.replace(/^\n|\n[ \t]*$/g, ""))}</pre>`);
    }
    if (bare === "tabular" || name === "tabularx") return block(tabular(reader, depth, name));
    if (name === "itemize" || name === "enumerate" || name === "description") {
      reader.option();
      return block(items(reader, reader.environment(name), name, depth));
    }
    if (bare === "figure" || bare === "table") {
      reader.option();
      const part = reader.environment(name);
      const before = current;
      const kind = bare === "figure" ? "figure" : "table";
      // The number is taken first, so that a \label inside points at it.
      if (part.body.includes("\\caption")) current = String(++counters[kind]);
      const id = anchor();
      const html = blocks(sub(reader, part), depth + 1);
      current = before;
      return block(`<figure id="${id}">${html}</figure>`);
    }
    if (name === "abstract") return block(`<section class="lx-abstract"><h4>Abstract</h4>${blocks(sub(reader, reader.environment(name)), depth + 1)}</section>`);
    if (name === "quote" || name === "quotation") return block(`<blockquote>${blocks(sub(reader, reader.environment(name)), depth + 1)}</blockquote>`);
    if (name === "center" || name === "flushleft" || name === "flushright") {
      return block(`<div class="lx-${name}">${blocks(sub(reader, reader.environment(name)), depth + 1)}</div>`);
    }
    if (name === "minipage") {
      reader.option();
      reader.argument();
      return block(`<div>${blocks(sub(reader, reader.environment(name)), depth + 1)}</div>`);
    }
    if (name === "thebibliography") {
      reader.argument();
      const part = reader.environment(name);
      const entries = part.body.split(/\\bibitem/).slice(1);
      let offset = part.body.indexOf("\\bibitem");
      const list = entries.map((entry, i) => {
        const match = /^\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/.exec(entry);
        const key = match?.[1] ?? "";
        cites.set(key, i + 1);
        const from = part.from + offset + 8 + (match?.[0].length ?? 0);
        offset += 8 + entry.length;
        return `<li id="lx-bib-${i + 1}">${inline(reader, { body: entry.slice(match?.[0].length ?? 0).trim(), from }, depth)}</li>`;
      });
      return block(`<h2>References</h2><ol class="lx-bib">${list.join("")}</ol>`);
    }
    if (name === "proof") {
      const title = reader.option() ?? "Proof";
      return block(`<div class="lx-proof"><em>${escape(plain(title))}.</em> ${blocks(sub(reader, reader.environment(name)), depth + 1)}<span class="lx-qed">□</span></div>`);
    }
    if (theorems.has(bare)) {
      const note = reader.group("[", "]");
      const part = reader.environment(name);
      const before = current;
      current = String(++counters.theorem);
      const id = anchor();
      const head = `<strong>${escape(theorems.get(bare)!)} ${current}</strong>${note ? ` (${inline(reader, note, depth)})` : ""}`;
      const html = `<div class="lx-theorem" id="${id}">${head}. ${blocks(sub(reader, part), depth + 1)}</div>`;
      current = before;
      return block(html);
    }
    if (name !== "document") problem(reader.here(), `The preview does not know the ${name} environment.`);
    return block(blocks(sub(reader, reader.environment(name)), depth + 1));
  }

  function command(reader: Reader, name: string, depth: number, at: number): { html: string; block?: boolean } {
    const star = reader.starts("*");
    if (star) reader.at++;
    const text = (part = reader.argument()) => inline(reader, part, depth);

    const macro = macros.get(name);
    if (macro) {
      const args = Array.from({ length: macro.args }, () => reader.argument().body);
      if (++expansions > MOST_EXPANSIONS) {
        problem(at, `\\${name} expands too many times.`);
        return { html: "" };
      }
      const body = macro.body.replace(/#([1-9])/g, (_, n: string) => args[Number(n) - 1] ?? "");
      return { html: blocks(new Reader(body, null, at), depth + 1, true) };
    }
    if (Object.hasOwn(STYLES, name)) return { html: `${STYLES[name]![0]}${text()}${STYLES[name]![1]}` };
    if (Object.hasOwn(SYMBOLS, name)) {
      if (reader.starts("{}")) reader.at += 2;
      else if (/[a-zA-Z]$/.test(name)) reader.space();
      return { html: escape(SYMBOLS[name]!) };
    }
    if (Object.hasOwn(ACCENTS, name)) {
      const letter = reader.argument().body.replace(/^\\i$/, "i");
      return { html: escape(`${letter}${ACCENTS[name]}`.normalize("NFC")) };
    }
    if (Object.hasOwn(SKIPPED, name)) {
      reader.option();
      for (let i = 0; i < SKIPPED[name]!; i++) reader.argument();
      return { html: "" };
    }
    const level = SECTIONS.indexOf(name === "chapter" ? "section" : name);
    if (level >= 0) {
      reader.option();
      const part = reader.argument();
      const title = inline(reader, part, depth);
      let number = "";
      if (!star) {
        counters.section[level]!++;
        counters.section.fill(0, level + 1);
        number = counters.section.slice(0, level + 1).join(".");
        current = number;
      }
      const id = anchor();
      if (!star) contents.push({ level, number, html: title, id });
      return { block: true, html: `<h${level + 2} id="${id}">${number ? `<span class="lx-num">${number}</span>` : ""}${title}</h${level + 2}>` };
    }
    switch (name) {
      case "paragraph":
        return { html: `<strong class="lx-run">${text()}</strong> ` };
      case "part":
        return { block: true, html: `<h2 class="lx-part">${text()}</h2>` };
      case "title":
      case "author":
      case "date": {
        reader.option();
        const part = reader.argument();
        const value = blocks(sub(reader, { body: part.body.replace(/\\and(?![a-zA-Z])/g, ",\\ ").replace(/\\thanks(?=\{)/g, "\\footnote"), from: part.from }), depth + 1, true);
        meta[name] = value;
        if (name === "title") meta.plainTitle = plain(part.body);
        return { html: "" };
      }
      case "maketitle":
        return {
          block: true,
          html: `<header class="lx-title"><h1>${meta.title}</h1>${meta.author ? `<p>${meta.author}</p>` : ""}<p class="lx-date">${meta.date ?? "\u0000today\u0000"}</p></header>`,
        };
      case "today":
        return { html: "\u0000today\u0000" };
      case "tableofcontents":
        return { block: true, html: "\u0000toc\u0000" };
      case "newcommand":
      case "renewcommand":
      case "providecommand": {
        const key = reader.argument().body.replace(/^\\/, "").trim();
        const args = Number(reader.option() ?? 0);
        reader.option();
        const body = reader.argument().body;
        if (/^[a-zA-Z]+$/.test(key)) macros.set(key, { args: Math.min(Math.max(args || 0, 0), 9), body });
        return { html: "" };
      }
      case "newtheorem": {
        const key = reader.argument().body;
        reader.option();
        theorems.set(key, plain(reader.argument().body));
        reader.option();
        return { html: "" };
      }
      case "label":
        target(reader.argument().body);
        return { html: "" };
      case "ref":
      case "autoref":
      case "cref":
        return { html: reference(reader.argument().body, at, false) };
      case "eqref":
        return { html: reference(reader.argument().body, at, true) };
      case "pageref":
        reader.argument();
        problem(at, "The preview has no page numbers, so \\pageref shows a question mark.");
        return { html: "?" };
      case "cite":
      case "citep":
      case "citet": {
        const note = reader.option();
        const keys = reader.argument().body.split(",").map((key) => key.trim());
        return { html: `[${keys.map((key) => `\u0000C${encodeURIComponent(key)}\u0000${lineAt(at)}\u0000`).join(", ")}${note ? `, ${escape(plain(note))}` : ""}]` };
      }
      case "footnote": {
        const note = text();
        footnotes.push(note);
        return { html: `<sup><a href="#lx-fn-${footnotes.length}">${footnotes.length}</a></sup>` };
      }
      case "caption": {
        reader.option();
        const part = reader.argument();
        const before = reader.text.slice(0, reader.at);
        const kind = /\\begin\{tabular|\\begin\{table/.test(reader.text) || /\\begin\{table/.test(before) ? "Table" : "Figure";
        return { block: true, html: `<figcaption><strong>${kind} ${current}.</strong> ${inline(reader, part, depth)}</figcaption>` };
      }
      case "href": {
        const url = reader.argument().body.replace(/\\([%#&_])/g, "$1");
        const label = text();
        if (!/^(https?:|mailto:)/i.test(url)) return { html: label };
        return { html: `<a href="${escape(url)}" rel="noopener noreferrer" target="_blank">${label}</a>` };
      }
      case "url": {
        const url = reader.argument().body;
        if (!/^(https?:|mailto:)/i.test(url)) return { html: `<code>${escape(url)}</code>` };
        return { html: `<a href="${escape(url)}" rel="noopener noreferrer" target="_blank"><code>${escape(url)}</code></a>` };
      }
      case "includegraphics": {
        reader.option();
        const file = reader.argument().body;
        problem(at, "Pictures are not part of this preview. A box stands where each one goes.");
        return { html: `<span class="lx-picture">Picture: ${escape(file)}</span>` };
      }
      case "textcolor": {
        const color = reader.argument().body;
        const inner = text();
        return { html: /^[a-zA-Z]+$/.test(color) ? `<span style="color:${color}">${inner}</span>` : inner };
      }
      case "verb": {
        const delimiter = reader.text[reader.at] ?? "";
        const end = reader.text.indexOf(delimiter, reader.at + 1);
        const code = reader.text.slice(reader.at + 1, end < 0 ? undefined : end);
        reader.at = end < 0 ? reader.text.length : end + 1;
        return { html: `<code>${escape(code)}</code>` };
      }
      case "newpage":
      case "clearpage":
      case "pagebreak":
        return { block: true, html: '<hr class="lx-break">' };
      case "newline":
      case "linebreak":
        return { html: "<br>" };
      case "bibliography":
        reader.argument();
        problem(at, "A .bib file is not read. List sources with thebibliography instead.");
        return { html: "" };
      case "input":
      case "include":
        reader.argument();
        problem(at, `\\${name} is not followed. The preview reads this one file.`);
        return { html: "" };
      default:
        problem(at, `The preview does not know \\${name}.`);
        return { html: "" };
    }
  }

  /** The HTML of a run of source. Inline runs have no paragraphs of their own. */
  function blocks(reader: Reader, depth: number, inlineOnly = false): string {
    if (depth > MOST_DEPTH) {
      problem(reader.here(), "Groups are nested too deeply.");
      return "";
    }
    let out = "";
    let paragraph = "";
    const flush = () => {
      if (paragraph.trim()) out += inlineOnly ? paragraph : `<p>${paragraph.trim()}</p>`;
      else if (inlineOnly) out += paragraph;
      paragraph = "";
    };
    const block = (html: string) => {
      flush();
      out += html;
    };
    while (!reader.done()) {
      if (produced > MOST_OUTPUT) {
        problem(reader.here(), "The document is too long to show all of it.");
        break;
      }
      const at = reader.here();
      const char = reader.text[reader.at]!;
      if (char === "\\") {
        const word = /^\\([a-zA-Z]+)/.exec(reader.text.slice(reader.at, reader.at + 40));
        if (word) {
          reader.at += word[0].length;
          const name = word[1]!;
          if (name === "begin") {
            const env = reader.argument().body;
            const made = environment(reader, env, depth);
            if (made.block) block(made.html);
            else paragraph += made.html;
          } else if (name === "end") {
            const env = reader.argument().body;
            if (env !== "document") problem(at, `\\end{${env}} has no \\begin{${env}}.`);
          } else if (name === "par") flush();
          else {
            const made = command(reader, name, depth, at);
            produced += made.html.length;
            if (made.block) block(made.html);
            else paragraph += made.html;
          }
          continue;
        }
        const next = reader.text[reader.at + 1] ?? "";
        reader.at += 2;
        if (next === "[" || next === "(") {
          const close = next === "[" ? "\\]" : "\\)";
          const end = reader.text.indexOf(close, reader.at);
          if (end < 0) {
            problem(at, `\\${next} is never closed.`);
            continue;
          }
          const tex = reader.text.slice(reader.at, end);
          reader.at = end + 2;
          if (next === "[") block(`<div class="lx-math">${math(tex, true, at)}</div>`);
          else paragraph += math(tex, false, at);
        } else if (next === "\\") {
          reader.option();
          paragraph += "<br>";
        } else if (Object.hasOwn(ACCENTS, next)) {
          const made = command(reader, next, depth, at);
          paragraph += made.html;
        } else if (",;: ".includes(next) || next === "\n") paragraph += " ";
        else if (next !== "-" && next !== "/" && next !== "@" && next !== "!") paragraph += escape(next);
      } else if (char === "$") {
        const display = reader.starts("$$");
        const mark = display ? "$$" : "$";
        const from = reader.at + mark.length;
        let end = from;
        while (end < reader.text.length && !reader.text.startsWith(mark, end)) end += reader.text[end] === "\\" ? 2 : 1;
        if (end >= reader.text.length) {
          problem(at, `A ${mark} is never closed.`);
          paragraph += mark;
          reader.at = from;
          continue;
        }
        reader.at = end + mark.length;
        const tex = reader.text.slice(from, end);
        if (display) block(`<div class="lx-math">${math(tex, true, at)}</div>`);
        else paragraph += math(tex, false, at);
      } else if (char === "{") {
        const group = reader.group()!;
        paragraph += inline(reader, group, depth);
      } else if (char === "}") {
        problem(at, "There is a } with no { before it.");
        reader.at++;
      } else if (char === "\n" && /^\n[ \t]*\n/.test(reader.text.slice(reader.at, reader.at + 200))) {
        if (inlineOnly) paragraph += " ";
        else flush();
        reader.space();
      } else {
        const run = /^(?:---|--|``|''|[^\\${}\n`'~-]+|[\s\S])/.exec(reader.text.slice(reader.at, reader.at + 500))![0];
        reader.at += run.length;
        const ligatures: Record<string, string> = { "---": "—", "--": "–", "``": "“", "''": "”", "`": "‘", "'": "’", "~": "\u00a0" };
        const html = Object.hasOwn(ligatures, run) ? ligatures[run]! : escape(run);
        produced += html.length;
        paragraph += html;
      }
    }
    flush();
    return out;
  }

  const begin = source.indexOf("\\begin{document}");
  let body: Reader;
  if (begin >= 0) {
    // The preamble only sets things up. Its stray words are not shown.
    blocks(new Reader(source.slice(0, begin), 0), 0);
    const from = begin + "\\begin{document}".length;
    const end = source.indexOf("\\end{document}", from);
    if (end < 0) problem(begin, "\\begin{document} has no \\end{document}.");
    body = new Reader(source.slice(from, end < 0 ? undefined : end), from);
  } else body = new Reader(source, 0);

  let html = blocks(body, 0);
  if (footnotes.length) html += `<ol class="lx-footnotes">${footnotes.map((note, i) => `<li id="lx-fn-${i + 1}">${note}</li>`).join("")}</ol>`;
  const toc = `<nav class="lx-toc" aria-label="Contents"><h2>Contents</h2><ul>${contents
    .map((entry) => `<li class="lx-level-${entry.level}"><a href="#${entry.id}"><span class="lx-num">${entry.number}</span>${entry.html.replace(/<sup>.*?<\/sup>/g, "")}</a></li>`)
    .join("")}</ul></nav>`;
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  html = html
    .replaceAll("\u0000toc\u0000", toc)
    .replaceAll("\u0000today\u0000", today)
    .replace(/\u0000R([er])([^\u0000]*)\u0000(\d+)\u0000/g, (_, kind: string, key: string, line: string) => {
      const found = labels.get(decodeURIComponent(key));
      if (found === undefined && !seen.has(key)) {
        seen.add(key);
        problems.push({ line: Number(line), message: `No \\label{${decodeURIComponent(key)}} to refer to.` });
      }
      const value = escape(found || "??");
      return kind === "e" ? `(${value})` : value;
    })
    .replace(/\u0000C([^\u0000]*)\u0000(\d+)\u0000/g, (_, key: string, line: string) => {
      const found = cites.get(decodeURIComponent(key));
      if (found) return `<a href="#lx-bib-${found}">${found}</a>`;
      if (!seen.has(`cite ${key}`)) {
        seen.add(`cite ${key}`);
        problems.push({ line: Number(line), message: `No \\bibitem{${decodeURIComponent(key)}} to cite.` });
      }
      return "?";
    });

  return { html, title: meta.plainTitle, problems: problems.sort((a, b) => a.line - b.line) };
}
