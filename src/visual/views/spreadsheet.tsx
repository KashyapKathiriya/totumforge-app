"use client";
import { darkThemeVariables, init, IronCalc, Model } from "@ironcalc/workbook";
import "@ironcalc/workbook/style.css";
import { ArrowUpDown, ChartColumn, Download, FilePlus, Upload } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { MOST_CELLS, writeCsv, type Grid } from "@/bridge/sheet";
import { Button } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { downloadFile } from "@/visual/lib/output";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { keep, onRename, openAsNew, slot, type Active } from "@/visual/workspace/files";
import { blank, fill, readWorkbook, words } from "./sheet-import";
import { AddChart, Charts, cleanCharts, MOST_CHARTS, type SheetChart } from "./sheet-charts";
import { SortFilter } from "./sheet-sort";
import "./spreadsheet.css";

interface Book {
  model: Model;
  name: string;
  /** Goes up when another workbook takes its place, so that the grid starts afresh. */
  turn: number;
  charts: SheetChart[];
}

/** Goes up when cells have changed, so that charts are drawn again. */
const edits = createStore(0);

/** One workbook serves every copy of the screen, so two copies never save over each other. */
const current = createStore<Book | null>(null);


function sample(): Model {
  const model = blank("Budget");
  fill(model, [
    ["Item", "Planned", "Spent", "Left"],
    ["Rent", "1200", "1200", "=B2-C2"],
    ["Food", "400", "352.5", "=B3-C3"],
    ["Travel", "150", "186", "=B4-C4"],
    ["Total", "=SUM(B2:B4)", "=SUM(C2:C4)", "=SUM(D2:D4)"],
  ]);
  return model;
}

function save(book: Book) {
  const active = slot("sheet").get();
  if (!active) return;
  active.content = { name: book.name, bytes: book.model.toBytes(), text: words(book.model), charts: book.charts };
  active.name = book.name;
  keep("sheet", active);
}

/** Saves when something has changed since the last look. */
function check() {
  const book = current.get();
  // An empty queue is a single byte.
  if (book && book.model.flushSendQueue().length > 1) {
    save(book);
    edits.set((n) => n + 1);
  }
}

onRename.set("sheet", (name) => {
  const book = current.get();
  // While another file is still being read, its name is on the file and is taken from there.
  if (!book || holding !== slot("sheet").get()) return;
  const next = { ...book, name };
  current.set(next);
  save(next);
});

/** The file the current workbook was read from. */
let holding: Active | null = null;
let turns = 0;

async function start(active: Active) {
  await init();
  if (holding === active) return;
  let model: Model | null = null;
  let name = active.name ?? (active.fresh ? "Untitled spreadsheet" : "Budget");
  const stored = active.content as { name: string; bytes: Uint8Array; charts?: unknown } | null | undefined;
  try {
    if (stored) [model, name] = [Model.fromBytes(stored.bytes, "en"), active.name ?? stored.name];
  } catch {
    toast("The saved workbook could not be read, so a new one was opened.");
  }
  holding = active;
  const book = { model: model ?? (active.fresh ? blank(name) : sample()), name, turn: ++turns, charts: cleanCharts(stored?.charts) };
  current.set(book);
  if (active.fresh && !active.id) save(book);
}

function replace(model: Model, name: string, charts = current.get()?.charts ?? []) {
  const book = { model, name, turn: ++turns, charts };
  current.set(book);
  save(book);
}

/** Changes the cells from outside the grid, saves, draws the grid afresh and offers the workbook as it was. */
function rearrange(act: () => void) {
  const { model, name } = current.get()!;
  const before = model.toBytes();
  try {
    act();
  } catch (problem) {
    // Part of the work may be done, so the workbook is put back.
    replace(Model.fromBytes(before, "en"), name);
    throw problem;
  }
  replace(model, name);
  toast("Rows updated", () => replace(Model.fromBytes(before, "en"), name));
}

async function openFile(file: File) {
  try {
    const { name, content } = await readWorkbook(file);
    await openAsNew("sheet", name, content);
    toast(`Opened ${file.name}`);
  } catch (error) {
    toast(error instanceof Error ? error.message : "That file could not be opened.");
  }
}

/** Every cell of the open sheet up to its last filled one, as it shows on screen. */
function sheetRows(model: Model): string[][] {
  const sheet = model.getSelectedSheet();
  const last: number[] = [];
  // The engine only says where each row ends, so every row a table here can have is asked.
  for (let row = 1; row <= MOST_CELLS; row++) last.push(model.getLastNonEmptyInRowBeforeColumn(sheet, row, 16_385) ?? 0);
  while (last.length && !last.at(-1)) last.pop();
  const width = last.reduce((most, column) => Math.max(most, column), 0);
  return last.map((_, r) => Array.from({ length: width }, (_, c) => model.getFormattedCellValue(sheet, r + 1, c + 1)));
}

function download(book: Book, format: string) {
  const file = book.name.replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "workbook";
  try {
    if (format === "csv") return downloadFile({ name: `${file}.csv`, blob: new Blob(["\uFEFF", writeCsv(sheetRows(book.model))], { type: "text/csv" }) });
    const bytes = new Uint8Array(book.model.toXlsx());
    downloadFile({ name: `${file}.xlsx`, blob: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) });
  } catch {
    toast("This workbook could not be saved in that format.");
  }
}

function setCharts(charts: SheetChart[]) {
  const next = { ...current.get()!, charts };
  current.set(next);
  save(next);
}

/** The charts of the sheet on screen. Changing sheets is not a change to the cells, so it is watched here. */
function SheetCharts({ book }: { book: Book }) {
  const [sheet, setSheet] = useState(() => book.model.getSelectedSheet());
  useEffect(() => {
    const timer = setInterval(() => setSheet(book.model.getSelectedSheet()), 500);
    return () => clearInterval(timer);
  }, [book.model]);
  const here = book.charts.filter((chart) => chart.sheet === sheet);
  if (!here.length) return null;
  const remove = (id: string) => {
    const before = book.charts;
    setCharts(before.filter((chart) => chart.id !== id));
    toast("Chart removed", () => setCharts(before));
  };
  return <Charts grid={book.model as unknown as Grid} charts={here} remove={remove} />;
}

type Theme = NonNullable<Parameters<typeof IronCalc>[0]["themeVariables"]>;

/** The site's colours as plain values, which the grid's canvas can draw with. */
function readTheme(): { key: string; variables: Theme } {
  const probe = document.body.appendChild(document.createElement("i"));
  const color = (value: string) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const [text, surface, soft, line, edge, muted, accent, onAccent, wash] = ["--text", "--surface", "--soft", "--line", "--edge", "--muted", "--accent", "--on-accent", "--wash"].map((name) => color(`var(${name})`));
  const faint = color("color-mix(in srgb, var(--accent) 12%, transparent)");
  const family = getComputedStyle(document.body).fontFamily;
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  probe.remove();
  const variables: Theme = {
    ...(scheme === "dark" || (scheme !== "light" && dark) ? darkThemeVariables : {}),
    "--typography-font-family": family,
    "--palette-common-black": text,
    "--palette-common-white": surface,
    "--palette-primary-main": accent,
    "--palette-primary-light": accent,
    "--palette-primary-dark": accent,
    "--palette-primary-contrast-text": onAccent,
    "--palette-surface-elevated": surface,
    "--palette-surface-elevated-border": edge,
    "--palette-input-background": surface,
    "--palette-input-border": edge,
    "--palette-sheet-header-corner-background": soft,
    "--palette-sheet-header-background": soft,
    "--palette-sheet-header-text-color": muted,
    "--palette-sheet-header-selected-background": wash,
    "--palette-sheet-header-full-selected-background": faint,
    "--palette-sheet-header-selected-color": text,
    "--palette-sheet-header-border-color": line,
    "--palette-sheet-grid-color": line,
    "--palette-sheet-grid-separator-color": edge,
    "--palette-sheet-default-text-color": text,
    "--palette-sheet-outline-color": accent,
    "--palette-sheet-outline-editing-color": faint,
    "--palette-sheet-outline-background-color": faint,
  };
  return { key: `${text}${surface}${accent}${family}`, variables };
}

function useTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const read = () => requestAnimationFrame(() => setTheme((before) => ((next) => (next.key === before.key ? before : next))(readTheme())));
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true });
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", read);
    return () => {
      watch.disconnect();
      media.removeEventListener("change", read);
    };
  }, []);
  return theme;
}

/** Gaps in the workbook's own markup, filled so that screen readers and keyboards can use it. */
function mend(root: HTMLElement) {
  const set = (selector: string, name: string, value: string | null) =>
    root.querySelectorAll(selector).forEach((element) => {
      if (value === null) element.removeAttribute(name);
      else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    });
  // These sit on a plain box around the button that opens the menu.
  set(".ic-format-menu-anchor, .ic-toolbar-menu-anchor", "aria-haspopup", null);
  set(".ic-format-menu-anchor, .ic-toolbar-menu-anchor", "aria-expanded", null);
  // A sheet's tab holds its own menu button, so it cannot be a tab to a screen reader.
  set(".ic-sheet-tab[role]", "role", null);
  set(".ic-sheet-tab", "aria-selected", null);
  set(".ic-editor-container textarea", "aria-label", "Cell contents");
  set(".ic-worksheet-wrapper", "tabindex", "0");
  set(".ic-worksheet-wrapper", "role", "group");
  set(".ic-worksheet-wrapper", "aria-label", "Cells");
}

function useMended() {
  return useCallback((root: HTMLDivElement | null) => {
    if (!root) return;
    mend(root);
    const watch = new MutationObserver(() => mend(root));
    watch.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-haspopup", "aria-expanded", "role", "aria-selected"] });
    return () => watch.disconnect();
  }, []);
}

export default function Spreadsheet({ onBench }: ViewProps) {
  const book = useSyncExternalStore(current.subscribe, current.get, current.get);
  const [failed, setFailed] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [adding, setAdding] = useState(false);
  useSyncExternalStore(edits.subscribe, edits.get, edits.get);
  const [format, setFormat] = useState("xlsx");
  const theme = useTheme();
  const mended = useMended();

  const file = slot("sheet");
  const active = useSyncExternalStore(file.subscribe, file.get, () => null);

  useEffect(() => {
    if (active) start(active).catch(() => setFailed(true));
  }, [active]);

  useEffect(() => {
    const timer = setInterval(check, 1000);
    window.addEventListener("pagehide", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", check);
      check();
    };
  }, []);

  if (failed) return <p className="view">The spreadsheet could not start in this browser.</p>;
  if (!book) return <p className="view" role="status">Opening the spreadsheet…</p>;

  return (
    <div className={onBench ? "view ss on-bench" : "view ss"}>
      <div className="ss-bar" role="toolbar" aria-label="Workbook">
        <input
          className="ss-name"
          aria-label="Workbook name"
          maxLength={100}
          value={book.name}
          onChange={(event) => {
            const next = { ...book, name: event.target.value };
            current.set(next);
            save(next);
          }}
        />
        <span className="grow" />
        <Button icon={ChartColumn} variant="ghost" disabled={book.charts.length >= MOST_CHARTS} onClick={() => setAdding(true)}>
          Chart
        </Button>
        <Button icon={ArrowUpDown} variant="ghost" onClick={() => setSorting(true)}>
          Sort and filter
        </Button>
        <Button
          icon={Upload}
          variant="ghost"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".xlsx,.csv,.tsv,.txt";
            input.onchange = () => input.files?.[0] && void openFile(input.files[0]);
            input.click();
          }}
        >
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          className="ss-new"
          onClick={() => {
            const before = book;
            replace(blank(), "Untitled", []);
            toast("New workbook", () => replace(before.model, before.name, before.charts));
          }}
        >
          New
        </Button>
        <div className="ss-save">
          <Select aria-label="Save as" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="xlsx">Excel (.xlsx)</option>
            <option value="csv">CSV, this sheet</option>
          </Select>
          <Button variant="default" icon={Download} onClick={() => download(book, format)}>
            Save
          </Button>
        </div>
      </div>
      <div
        ref={mended}
        className="ss-grid"
        // Keys typed into the grid are not the page's shortcuts.
        onKeyDown={(event) => !(event.ctrlKey || event.metaKey) && event.stopPropagation()}
      >
        <IronCalc key={`${book.turn} ${theme.key}`} model={book.model} themeVariables={theme.variables} />
      </div>
      <SheetCharts book={book} />
      {adding && (
        <AddChart
          grid={book.model as unknown as Grid}
          sheet={book.model.getSelectedSheet()}
          add={(chart) => setCharts([...book.charts, chart])}
          close={() => setAdding(false)}
        />
      )}
      {sorting && <SortFilter grid={book.model as unknown as Grid} sheet={book.model.getSelectedSheet()} changed={rearrange} close={() => setSorting(false)} />}
    </div>
  );
}
