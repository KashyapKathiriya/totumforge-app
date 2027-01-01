"use client";
import {
  Bookmark,
  Eye,
  EyeOff,
  CornerDownLeft,
  Keyboard,
  BookOpen,
  History,
  House,
  LayoutDashboard,
  List,
  Moon,
  PaletteIcon,
  Rows2,
  Search,
  SlidersHorizontal,
  X,
  Workflow,
  type LucideIcon,
  Zap,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { getTool, parseCommand, run, tools, type CategoryId, type ToolDeclaration } from "@/bridge";
import { EmptyState } from "@/visual/components/controls";
import { Glyph } from "@/visual/components/Glyph";
import { categories, getCategory, toolsIn } from "@/visual/lib/categories";
import { cn } from "@/visual/lib/cn";
import { plural } from "@/visual/lib/plural";
import { showKeys } from "@/visual/lib/keys";
import { DEFAULT_LIBRARY, hideTool, library } from "@/visual/lib/library";
import { copyText, outputText } from "@/visual/lib/output";
import {
  LAYOUTS,
  LOOKS,
  setLayout,
  setLook,
  setPref,
  toggleTheme,
  togglePower,
  prefs as prefsStore,
  DEFAULT_PREFS,
  type LayoutName,
  type LookName,
  type Prefs,
} from "@/visual/lib/prefs";
import { prepare } from "@/visual/lib/sessions";
import { useStore } from "@/visual/lib/useStore";
import { useVisible } from "@/visual/lib/visible";
import { arranging, findConversion, palette, searchTools, shortcutsOpen, toast, type Picker } from "@/visual/lib/ui";
import { useIsMac } from "@/visual/lib/useIsMac";
import { Dialog } from "./Dialog";

interface Item {
  key: string;
  label: string;
  note?: string;
  icon?: LucideIcon;
  tool?: ToolDeclaration;
  category?: CategoryId;
  /** Shown whole, because it is the answer itself. */
  answer?: boolean;
  run: () => void;
}
type Scope = "all" | "tools" | "places";
const SCOPES: { id: Scope; name: string }[] = [
  { id: "all", name: "All" },
  { id: "tools", name: "Tools" },
  { id: "places", name: "Pages and settings" },
];
/** Groups that lead somewhere other than a tool, for the phone's scope chips. */
const PLACES = new Set(["Categories", "Go to and change"]);
interface Group {
  name: string;
  items: Item[];
}

/** Runs a one-line command such as "uuid" or "b64 hello" as it is typed. */
function useAnswer(query: string, enabled: boolean): string | null {
  const [answer, setAnswer] = useState<{ query: string; text: string } | null>(null);
  useEffect(() => {
    if (!enabled || !query.trim()) return;
    const controller = new AbortController();
    void (async () => {
      const command = await parseCommand(query);
      if (!command || controller.signal.aborted) return;
      const { output } = await run(command.slug, command.inputs, command.options, { signal: controller.signal });
      const text = outputText(output);
      if (text && !controller.signal.aborted) setAnswer({ query, text });
    })().catch(() => {
      // A half-typed command often fails. The search results below still help.
    });
    return () => controller.abort();
  }, [query, enabled]);
  return enabled && answer?.query === query ? answer.text : null;
}

function PaletteDialog({ picker }: { picker: Picker | null }) {
  const id = useId();
  const router = useRouter();
  const path = usePathname();
  const mac = useIsMac();
  const list = useRef<HTMLUListElement>(null);
  const { bench, recent, presets, keys, hidden } = useStore(library, null) ?? DEFAULT_LIBRARY;
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [scope, setScope] = useState<Scope>("all");
  const visible = useVisible();
  const answer = useAnswer(query, !picker);
  const close = () => palette.set(false);
  const { power } = useStore(prefsStore, DEFAULT_PREFS);

  const groups = useMemo<Group[]>(() => {
    const open = (tool: ToolDeclaration) => router.push(`/tools/${tool.slug}`);
    const forTool = (tool: ToolDeclaration, note = getCategory(tool.category).name): Item => ({
      key: tool.slug,
      label: tool.name,
      note,
      tool,
      run: () => (picker ? picker.pick(tool) : open(tool)),
    });
    // On a tool's own page, search offers to take that tool out of the lists you browse (or put it back).
    const here = path?.startsWith("/tools/") ? getTool(path.slice(7).replace(/\/$/, "")) : undefined;
    const away = here ? hidden.tools.includes(here.slug) : false;
    const tidy: Item[] = here
      ? [
          {
            key: "hide-here",
            label: away ? `Show ${here.name} in lists` : `Hide ${here.name} from lists`,
            note: "Search still finds it",
            icon: away ? Eye : EyeOff,
            run: () => {
              hideTool(here.slug, !away);
              toast(away ? `${here.name} is back in the lists` : `${here.name} hidden from the lists`, () => hideTool(here.slug, away));
            },
          },
        ]
      : [];
    const actions: Item[] = [
      ...tidy,
      { key: "home", label: "Home", icon: House, note: showKeys(keys.home, mac), run: () => router.push("/") },
      { key: "tools", label: "All categories", icon: List, note: showKeys(keys.tools, mac), run: () => router.push("/tools") },
      ...(power ? [{ key: "pipelines", label: "Pipelines", icon: Workflow, run: () => router.push("/pipelines") }] : []),
      { key: "history", label: "History", icon: History, run: () => router.push("/history") },
      { key: "settings", label: "Settings", icon: SlidersHorizontal, note: showKeys(keys.customize, mac), run: () => router.push("/settings") },
      { key: "guides", label: "Guides", icon: BookOpen, run: () => router.push("/guides") },
      ...(power
        ? [
            {
              key: "arrange",
              label: "Arrange the home page",
              icon: LayoutDashboard,
              run: () => {
                arranging.set(true);
                router.push("/");
              },
            },
          ]
        : []),
      { key: "power", label: power ? "Turn power mode off" : "Turn power mode on", icon: Zap, run: togglePower },
      { key: "theme", label: "Switch light and dark", icon: Moon, note: showKeys(keys.theme, mac), run: toggleTheme },
      { key: "help", label: "Keyboard shortcuts", icon: Keyboard, note: showKeys(keys.help, mac), run: () => shortcutsOpen.set(true) },
      ...(Object.keys(LAYOUTS) as LayoutName[]).map((layout) => ({
        key: `layout-${layout}`,
        label: `Layout: ${LAYOUTS[layout].name}`,
        icon: LayoutDashboard,
        run: () => setLayout(layout),
      })),
      ...(Object.keys(LOOKS) as LookName[]).map((look) => ({
        key: `look-${look}`,
        label: `Look: ${LOOKS[look].name}`,
        icon: PaletteIcon,
        run: () => setLook(look),
      })),
      ...(["compact", "default", "comfortable"] as Prefs["density"][]).map((density) => ({
        key: `density-${density}`,
        label: `Density: ${density}`,
        icon: Rows2,
        run: () => setPref("density", density),
      })),
    ];

    const q = query.trim().toLowerCase();
    // What you hid stays out of the empty list, and comes back when you type its name.
    const places = (q ? categories : visible.categories).map(({ id, name }): Item => ({
      key: `category-${id}`,
      label: name,
      note: plural(toolsIn(id).length, "tool"),
      category: id,
      run: () => router.push(`/category/${id}`),
    }));

    const pinned = bench;
    if (picker && q) return [{ name: picker.title, items: searchTools(q, picker.from).map((tool) => forTool(tool)) }];
    if (picker)
      return categories.map(({ id, name }) => ({
        name,
        items: toolsIn(id)
          .filter((tool) => picker.from.includes(tool))
          .map((tool) => forTool(tool, "")),
      }));
    if (!q) {
      const others = recent.filter((slug) => !pinned.includes(slug)).slice(0, 5);
      return [
        { name: "On your bench", items: pinned.map((slug, i) => forTool(getTool(slug)!, i < 9 ? showKeys(`alt+${i + 1}`, mac) : undefined)) },
        { name: "Recent", items: others.map((slug) => forTool(getTool(slug)!)) },
        { name: "Categories", items: places },
        { name: "Go to and change", items: actions.slice(0, 7) },
      ];
    }
    const conversion = findConversion(q);
    return [
      {
        name: "Answer",
        items: answer ? [{ key: "answer", label: answer, note: "Copy", icon: CornerDownLeft, answer: true, run: () => void copyText(answer) }] : [],
      },
      {
        name: "Conversion",
        items: conversion
          ? [
              {
                ...forTool(conversion.tool, conversion.label),
                key: "conversion",
                run: () => {
                  prepare(conversion.tool.slug, { options: conversion.options });
                  open(conversion.tool);
                },
              },
            ]
          : [],
      },
      { name: "Tools", items: searchTools(q, tools, [...pinned, ...recent]).map((tool) => forTool(tool)) },
      { name: "Categories", items: places.filter((place) => place.label.toLowerCase().includes(q)) },
      {
        name: "Presets",
        items: Object.entries(presets).flatMap(([slug, saved]) => {
          const tool = getTool(slug)!;
          return saved
            .filter((preset) => `${preset.name} ${tool.name}`.toLowerCase().includes(q))
            .map((preset) => ({
              key: `${slug}-${preset.name}`,
              label: preset.name,
              note: tool.name,
              icon: Bookmark,
              run: () => {
                prepare(slug, { options: preset.options });
                open(tool);
              },
            }));
        }),
      },
      { name: "Go to and change", items: actions.filter((action) => action.label.toLowerCase().includes(q)) },
    ];
  }, [query, picker, answer, bench, recent, presets, keys, mac, router, power, visible.categories, path, hidden.tools]);

  const shown = groups.filter((group) => group.items.length && (picker || scope === "all" || (scope === "places") === PLACES.has(group.name)));
  const items = shown.flatMap((group) => group.items);
  const index = Math.min(selected, items.length - 1);
  const choose = (item: Item | undefined) => {
    if (!item) return;
    close();
    item.run();
  };

  useEffect(() => {
    const option = list.current?.querySelector('[aria-selected="true"]');
    // The heading above the first result should stay visible.
    if (index === 0) list.current?.scrollTo(0, 0);
    else option?.scrollIntoView({ block: "nearest" });
  }, [index]);

  return (
    <Dialog className="palette" aria-label="Search" onClose={close}>
      <div className="q">
        <Search aria-hidden />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-autocomplete="list"
          aria-label="Search"
          aria-activedescendant={items.length ? `${id}-${index}` : undefined}
          placeholder={picker?.title ?? "Find a tool, or run one: b64 hello"}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={(event) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (step && items.length) {
              event.preventDefault();
              setSelected((index + step + items.length) % items.length);
            } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              choose(items[index]);
            }
          }}
        />
        <button type="button" className="palette-close" aria-label="Close search" onClick={close}>
          <X aria-hidden />
        </button>
      </div>
      {!picker && (
        <div className="palette-scopes" role="group" aria-label="Search in">
          {SCOPES.map(({ id: key, name }) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={scope === key}
              onClick={() => {
                setScope(key);
                setSelected(0);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <ul id={id} role="listbox" aria-label="Results" ref={list}>
        {shown.map((group) => (
          <li key={group.name} role="presentation">
            <ul role="group" aria-label={group.name}>
              <li className="g" role="presentation">
                {group.name}
              </li>
              {group.items.map((item) => {
                const at = items.indexOf(item);
                return (
                  <li
                    key={item.key}
                    id={`${id}-${at}`}
                    className="o"
                    role="option"
                    aria-selected={at === index}
                    onClick={() => choose(item)}
                    onPointerMove={() => at !== index && setSelected(at)}
                  >
                    {item.tool ? (
                      <Glyph tool={item.tool.slug} />
                    ) : item.category ? (
                      <Glyph category={item.category} />
                    ) : (
                      item.icon && <item.icon aria-hidden />
                    )}
                    <span className={cn(item.answer ? "ans" : "clip")}>{item.label}</span>
                    {item.note && <span className="caption clip">{item.note}</span>}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
        {!items.length && (
          <li role="presentation">
            <EmptyState title={`Nothing matches “${query}”`}>
              <p>Try what you have, such as “json”, or what you want, such as “compress”.</p>
            </EmptyState>
          </li>
        )}
      </ul>
      {!picker && (
        <footer>
          <span>
            Also try: <b>uuid</b>
          </span>
          <b>password 24</b>
          <b>png to webp</b>
        </footer>
      )}
    </Dialog>
  );
}

export function Palette() {
  const open = useStore(palette);
  return open ? <PaletteDialog picker={open === true ? null : open} /> : null;
}
