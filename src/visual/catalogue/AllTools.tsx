"use client";
import { LayoutList, List } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { tools, type ToolDeclaration } from "@/bridge";
import { Button, EmptyState } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { PageHead } from "./PageHead";
import { categories } from "@/visual/lib/categories";
import { cn } from "@/visual/lib/cn";
import { DEFAULT_LIBRARY, isPinned, library, updateLibrary } from "@/visual/lib/library";
import { plural } from "@/visual/lib/plural";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { useStore } from "@/visual/lib/useStore";
import { searchTools } from "@/visual/lib/ui";

const INPUTS: Record<string, { label: string; matches: (tool: ToolDeclaration) => boolean }> = {
  any: { label: "Any input", matches: () => true },
  text: { label: "Text", matches: (tool) => tool.inputs.some((input) => input.kind === "text") },
  files: { label: "Files", matches: (tool) => tool.inputs.some((input) => input.kind === "files" || input.acceptsFile) },
  none: { label: "Nothing", matches: (tool) => !tool.inputs.length },
};

/** Marks the part of a name that was typed. */
function Marked({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

export function AllTools() {
  useEarlyInput();
  const { bench, listView } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("any");
  const [onlyPinned, setOnlyPinned] = useState(false);
  const details = listView === "details";

  const q = query.trim();
  const found = searchTools(q, tools).filter((tool) => INPUTS[input].matches(tool) && (!onlyPinned || isPinned(tool.slug, bench)));
  const clear = () => {
    setQuery("");
    setInput("any");
    setOnlyPinned(false);
  };
  return (
    <div className="page">
      <PageHead title="All tools." line={`${tools.length} so far, and each one runs on your own device.`} />
      <div className="filters">
        <input
          className="input q"
          type="search"
          placeholder="Filter by name or what it does"
          aria-label="Filter tools"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select className="input" aria-label="Input type" value={input} onChange={(event) => setInput(event.target.value)}>
          {Object.entries(INPUTS).map(([key, { label }]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <label className="switch">
          <input type="checkbox" role="switch" checked={onlyPinned} onChange={(event) => setOnlyPinned(event.target.checked)} />
          On my bench
        </label>
        <Button icon={details ? List : LayoutList} onClick={() => updateLibrary((l) => ({ ...l, listView: details ? "compact" : "details" }))}>
          {details ? "Compact" : "Details"}
        </Button>
      </div>
      {categories.map((category) => {
        const list = found.filter((tool) => tool.category === category.id);
        if (!list.length) return null;
        return (
          <section className="category-section" key={category.id}>
            <div className="side">
              <h2>
                <Link href={`/category/${category.id}`}>{category.name}</Link>
              </h2>
              <p className="caption num">{plural(list.length, "tool")}</p>
            </div>
            <ul className={cn("tool-list", details && "rows")}>
              {list.map((tool) => (
                <li key={tool.slug}>
                  <Link href={`/tools/${tool.slug}`}>
                    <Glyph tool={tool.slug} />
                    <span className="tool-name clip">
                      <Marked text={tool.name} query={q} />
                    </span>
                    <span className="tool-description clip">
                      <Marked text={tool.description} query={q} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!found.length && (
        <EmptyState title="No tool matches" actions={<Button onClick={clear}>Clear filters</Button>}>
          <p>Try a shorter word, or clear the filters.</p>
        </EmptyState>
      )}
    </div>
  );
}
