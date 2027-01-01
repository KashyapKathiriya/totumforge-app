"use client";
import { darkThemeVariables, IronCalc, type Model } from "@ironcalc/workbook";
import "@ironcalc/workbook/style.css";
import { ArrowUpDown, ChartColumn, Download, FilePlus, Upload } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { MOST_CELLS, writeCsv, type Grid } from "@/bridge/sheet";
import { Button } from "@/visual/components/controls";
import { Select } from "@/visual/components/Select";
import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import type { ViewProps } from ".";
import { begin, openAsNew, openFile, slot, type Active } from "@/visual/workspace/files";
import { addChart, current, edits, rearrange, removeChart, rename, start, unreadable, watch, type Book } from "./sheet-book";
import { AddChart, Charts, MOST_CHARTS } from "./sheet-charts";
import { readWorkbook } from "./sheet-import";
import { SortFilter } from "./sheet-sort";
import "./spreadsheet.css";

async function openLocal(file: File) {
  // Asked for now. If something else is opened while this is read, that stays open.
  const turn = begin("sheet");
  try {
    const { name, content } = await readWorkbook(file);
    if (await openAsNew("sheet", name, content, turn)) toast(`Opened ${file.name}`);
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

const fileName = (name: string) => name.replace(/[\\/:*?"<>|\n]+/g, " ").trim() || "workbook";

function download(book: Book, format: string) {
  const file = fileName(book.name);
  try {
    if (format === "csv") return downloadFile({ name: `${file}.csv`, blob: new Blob(["\uFEFF", writeCsv(sheetRows(book.model))], { type: "text/csv" }) });
    const bytes = new Uint8Array(book.model.toXlsx());
    downloadFile({ name: `${file}.xlsx`, blob: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) });
  } catch {
    toast("This workbook could not be saved in that format.");
  }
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
  return <Charts grid={book.model as unknown as Grid} charts={here} remove={(id) => removeChart(book, id)} />;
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

/** In place of a workbook that the engine cannot read. Its file is left as it is. */
function Unreadable({ file }: { file: Active }) {
  const { bytes } = (file.content ?? {}) as { bytes?: Uint8Array };
  return (
    <div className="view ss-stop" role="alert">
      <h2>This workbook could not be read</h2>
      <p>Nothing in it was changed. An earlier version may still open: look under File, then Version history, in the Sheets app.</p>
      <div className="row">
        <Button variant="default" onClick={() => void openFile("sheet", "new")}>
          New workbook
        </Button>
        {bytes && (
          <Button icon={Download} onClick={() => downloadFile({ name: `${fileName(file.name ?? "workbook")}.ic`, blob: new Blob([new Uint8Array(bytes)]) })}>
            Download its data
          </Button>
        )}
      </div>
    </div>
  );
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

  const damaged = useSyncExternalStore(unreadable.subscribe, unreadable.get, () => null);

  useEffect(() => {
    if (active && !failed) start(active).catch(() => setFailed(true));
  }, [active, failed]);

  useEffect(watch, []);

  if (failed)
    return (
      <div className="view ss-stop" role="alert">
        <p>The spreadsheet could not start. Your files were not changed.</p>
        <div className="row">
          <Button onClick={() => setFailed(false)}>Try again</Button>
        </div>
      </div>
    );
  if (active && damaged === active) return <Unreadable file={active} />;
  // The workbook of the file before this one is never shown in its place.
  if (!book || book.session.owner !== active) return <p className="view" role="status">Opening the spreadsheet…</p>;

  return (
    <div className={onBench ? "view ss on-bench" : "view ss"}>
      <div className="ss-bar" role="toolbar" aria-label="Workbook">
        <input
          className="ss-name"
          aria-label="Workbook name"
          maxLength={100}
          value={book.name}
          onChange={(event) => rename(book, event.target.value)}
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
            input.onchange = () => input.files?.[0] && void openLocal(input.files[0]);
            input.click();
          }}
        >
          Open
        </Button>
        <Button
          icon={FilePlus}
          variant="ghost"
          className="ss-new"
          onClick={() => void openFile("sheet", "new").then((file) => file && file !== active && toast(active.id ? "New workbook. The one before is in your files." : "New workbook"))}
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
          add={(chart) => addChart(book, chart)}
          close={() => setAdding(false)}
        />
      )}
      {sorting && <SortFilter grid={book.model as unknown as Grid} sheet={book.model.getSelectedSheet()} changed={(act) => rearrange(book, act)} close={() => setSorting(false)} />}
    </div>
  );
}
