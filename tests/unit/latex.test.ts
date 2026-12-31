import katex from "katex";
import { describe, expect, it } from "vitest";
import { renderLatex, type DrawMath } from "@/engine/latex/render";
import { SAMPLE, STARTER } from "@/engine/latex/starter";

const draw: DrawMath = (tex, display, macros) => katex.renderToString(tex, { displayMode: display, macros, throwOnError: true, strict: false, output: "html" });
const stub: DrawMath = (tex) => `[${tex}]`;
const html = (source: string) => renderLatex(source, stub).html;

describe("LaTeX preview", () => {
  it("draws the sample and the starter with nothing to report", () => {
    for (const source of [SAMPLE, STARTER]) expect(renderLatex(source, draw).problems).toEqual([]);
    const sample = renderLatex(SAMPLE, draw);
    expect(sample.title).toBe("Notes on the Gaussian Integral");
    expect(sample.html).toContain("Theorem 1");
    expect(sample.html).toContain("<figcaption><strong>Table 1.</strong>");
    expect(sample.html).not.toContain("??");
  });

  it("numbers sections and equations, and fills references that come first", () => {
    const out = html("See \\ref{b} and \\eqref{e}.\n\\section{A}\n\\subsection{B}\\label{b}\n\\begin{equation}\\label{e}x\\end{equation}");
    expect(out).toContain("See 1.1 and (1).");
    expect(out).toContain('<span class="lx-num">1.1</span>B');
    expect(out).toContain("[x \\tag{1}]");
  });

  it("never lets the source write its own HTML or a script link", () => {
    const out = html('<img src=x onerror=alert(1)> \\href{javascript:alert(1)}{go} \\url{data:text/html,x} \\textcolor{red" onclick="x}{a} \\begin{verbatim}\n<script>\n\\end{verbatim}');
    expect(out).not.toMatch(/<img|<script|href="(javascript|data)|onclick="/);
    expect(out).toContain("&lt;img");
  });

  it("expands commands of the writer's own, and stops one that never ends", () => {
    expect(html("\\newcommand{\\hi}[1]{Hello, \\textbf{#1}}\\hi{Ada}")).toBe("<p>Hello, <strong>Ada</strong></p>");
    const looped = renderLatex("\\newcommand{\\a}{\\a\\a}\\a", stub);
    expect(looped.problems.length).toBeGreaterThan(0);
  });

  it("says which line it could not read, and keeps the words", () => {
    const { html: out, problems } = renderLatex("one\n\n\\shiny{two}\n$x", stub);
    expect(out).toContain("two");
    expect(problems.map((p) => p.line)).toEqual([3, 4]);
  });

  it("sets lists, tables and ligatures", () => {
    expect(html("\\begin{itemize}\\item a \\begin{enumerate}\\item b\\end{enumerate}\\item c\\end{itemize}")).toBe("<ul><li><p>a</p><ol><li><p>b</p></li></ol></li><li><p>c</p></li></ul>");
    expect(html("\\begin{tabular}{lr}\\hline a & b \\\\ \\hline\\end{tabular}")).toContain('<td style="text-align:right">b</td>');
    expect(html("``a'' -- b --- \\'e \\% done % not this")).toBe("<p>“a” – b — é % done</p>");
  });
});
