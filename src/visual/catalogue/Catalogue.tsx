"use client";
import { Input } from "@/visual/components/ui/input";
import { ChevronRight, LayoutGrid, LayoutList, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { tools, type CategoryId, type ToolDeclaration } from "@/bridge";
import { Button, EmptyState, IconButton } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { getCategory, jobGroups, toolsIn } from "@/visual/lib/categories";
import { useEarlyInput } from "@/visual/lib/earlyInput";
import { DEFAULT_LIBRARY, isPinned, library, updateLibrary } from "@/visual/lib/library";
import { plural } from "@/visual/lib/plural";
import { TASKS } from "@/visual/lib/tasks";
import { prepare } from "@/visual/lib/sessions";
import { findConversion, searchTools } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { useVisible } from "@/visual/lib/visible";
import { ToolList } from "./ToolList";

const KINDS: Record<string, { label: string; matches: (tool: ToolDeclaration) => boolean }> = {
  all: { label: "All", matches: () => true },
  text: { label: "Takes text", matches: (tool) => tool.inputs.some((input) => input.kind === "text") },
  files: { label: "Takes files", matches: (tool) => tool.inputs.some((input) => input.kind === "files" || input.acceptsFile) },
  none: { label: "Generates", matches: (tool) => !tool.inputs.length },
};
/** How many tools each category shows on the page of all tools, before anything is filtered. */
const PREVIEW = 6;
/** A group of more than SHOWN_OVER tools starts with SHOWN of them on a category's own page; the rest is one press away. */
const SHOWN_OVER = 36;
const SHOWN = 24;

interface Group {
  id: string;
  name?: string;
  list: ToolDeclaration[];
  /** The category's own page, on the page of all tools. */
  more?: string;
}

/** Every tool, or those of one category, with the categories beside them. */
export function Catalogue({ id }: { id?: CategoryId }) {
  useEarlyInput();
  const { bench, listView } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [taskId, setTaskId] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const task = TASKS.find((each) => each.id === taskId);
  const category = id && getCategory(id);
  const visible = useVisible();
  const q = query.trim();
  // Hidden tools stay out of what you browse, and come back the moment you search for them.
  const all = q ? (id ? toolsIn(id) : tools) : id ? visible.toolsIn(id) : tools.filter(visible.toolShown);
  const title = category ? category.name : "All tools";

  const filtering = Boolean(q) || kind !== "all" || onlyPinned || Boolean(task);
  const found = searchTools(q, all).filter((tool) => KINDS[kind].matches(tool) && (!onlyPinned || isPinned(tool.slug, bench)));
  const ready = q && !id ? findConversion(q) : null;
  const clear = () => {
    setQuery("");
    setKind("all");
    setOnlyPinned(false);
    setTaskId("");
  };

  let groups: Group[];
  if (task && !q && kind === "all" && !onlyPinned)
    groups = [{ id: task.id, name: task.name, list: task.tools.flatMap((slug) => all.filter((tool) => tool.slug === slug)) }];
  // A search is answered best match first; by category, the right tool could be far down.
  else if (q) groups = [{ id: "best", name: id ? undefined : "Best matches", list: found }];
  else if (!id)
    groups = visible.categories.map((c) => {
      const list = found.filter((tool) => tool.category === c.id);
      return { id: c.id, name: c.name, list: filtering ? list : list.slice(0, PREVIEW), more: `All ${visible.toolsIn(c.id).length}` };
    });
  else if (!filtering && jobGroups[id])
    groups = jobGroups[id]!.map((g) => ({ id: g.id, name: g.name, list: g.tools.flatMap((slug) => all.filter((t) => t.slug === slug)) }));
  else groups = [{ id: "all", list: found }];
  groups = groups.filter((group) => group.list.length);
  const tiles = listView !== "details";

  // On a phone the page of all tools opens on the categories, one large row each. Searching or filtering brings the tools.
  const browsing = !id && !filtering;
  return (
    <div className="catalogue" data-all={id ? undefined : ""}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight aria-hidden />
        <span aria-current="page">{title}</span>
      </nav>
      <nav className="category-nav" aria-label="Browse categories">
        <Link href="/tools" aria-current={id ? undefined : "page"}>
          <LayoutGrid aria-hidden />
          All tools
          <span className="num">{tools.filter(visible.toolShown).length}</span>
        </Link>
        {visible.categories.map((c) => (
          <Link key={c.id} href={`/category/${c.id}`} aria-current={c.id === id ? "page" : undefined}>
            <Glyph category={c.id} />
            {c.short}
            <span className="num">{visible.toolsIn(c.id).length}</span>
          </Link>
        ))}
      </nav>
      <div className="catalogue-main" data-browse={browsing || undefined}>
        <h1>
          {id && <Glyph category={id} />}
          {category ? `${category.name} tools` : "All tools"}
        </h1>
        <p className="lead">
          {category ? `${category.line}. ${plural(all.length, "tool")}.` : `${all.length} tools in ${visible.categories.length} categories.`}
        </p>
        <div className="filters">
          <div className="filter-box">
            <Search aria-hidden />
            <Input
              className="q"
              type="search"
              placeholder={id ? "Filter these tools" : "Find by name or by what it does"}
              aria-label="Filter tools"
              value={query}
              onChange={(event) => {
                setTaskId("");
                setQuery(event.target.value);
              }}
            />
          </div>
          <IconButton
            icon={tiles ? LayoutList : LayoutGrid}
            label={tiles ? "Show descriptions" : "Show names only"}
            onClick={() => updateLibrary((l) => ({ ...l, listView: tiles ? "details" : "compact" }))}
          />
          <div className="chips" role="group" aria-label="Kind of input">
            {Object.entries(KINDS).map(([key, { label }]) => (
              <button
                key={key}
                type="button"
                className="chip"
                aria-pressed={kind === key}
                onClick={() => {
                  setTaskId("");
                  setKind(key);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              aria-pressed={onlyPinned}
              onClick={() => {
                setTaskId("");
                setOnlyPinned((v) => !v);
              }}
            >
              On my bench
            </button>
          </div>
        </div>
        {!id && (
          <div className="tasks" role="group" aria-label="Common tasks">
            <span className="caption">Or pick a task</span>
            <div className="chips">
              {TASKS.map((each) => (
                <button
                  key={each.id}
                  type="button"
                  className="chip"
                  aria-pressed={each.id === taskId}
                  onClick={() => {
                    clear();
                    if (each.id !== taskId) setTaskId(each.id);
                  }}
                >
                  {each.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {!filtering && id && jobGroups[id] && (
          <nav className="jumps" aria-label="Groups">
            {groups.map((group) => (
              <a key={group.id} href={`#${group.id}`}>
                {group.name} <span className="num">{group.list.length}</span>
              </a>
            ))}
          </nav>
        )}
        {ready && (
          <p className="ready">
            <Link className="chip" href={`/tools/${ready.tool.slug}`} onClick={() => prepare(ready.tool.slug, { options: ready.options })}>
              <Glyph tool={ready.tool.slug} />
              {ready.tool.name}: {ready.label}
            </Link>
          </p>
        )}
        {browsing && (
          <ul className="cat-rows" aria-label="Categories">
            {visible.categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.id}`}>
                  <Glyph category={c.id} />
                  <span className="cat-text">
                    <b>{c.name}</b>
                    <small>{c.line}</small>
                  </span>
                  <span className="num">{visible.toolsIn(c.id).length}</span>
                  <ChevronRight aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {groups.map((group) => {
          const capped = !filtering && Boolean(id) && group.list.length > SHOWN_OVER && !expanded.includes(group.id);
          return (
            <section key={group.id} id={group.id} className="tool-group" aria-label={group.name ?? title}>
              {group.name && (
                <header>
                  {!id && !task && !q && <Glyph category={group.id as CategoryId} />}
                  <h2>{group.name}</h2>
                  {group.more && (
                    <Link href={`/category/${group.id}`} aria-label={`${group.more} in ${group.name}`}>
                      {group.more}
                      <ChevronRight aria-hidden />
                    </Link>
                  )}
                </header>
              )}
              <ToolList tools={capped ? group.list.slice(0, SHOWN) : group.list} query={q} tiles={tiles} />
              {capped && (
                <Button className="show-more" aria-expanded="false" onClick={() => setExpanded((now) => [...now, group.id])}>
                  Show all {group.list.length}
                </Button>
              )}
            </section>
          );
        })}
        {!groups.length && (
          <EmptyState title="No tool matches" actions={<Button onClick={clear}>Clear filters</Button>}>
            <p>Try a shorter word, or clear the filters.</p>
          </EmptyState>
        )}
      </div>
    </div>
  );
}
