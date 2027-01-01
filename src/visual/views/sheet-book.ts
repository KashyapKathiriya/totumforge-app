import { Model } from "@ironcalc/workbook";
import { createStore } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { holds, keep, onRename, saves, slot, type Active } from "@/visual/workspace/files";
import { cleanCharts, MOST_CHARTS, type SheetChart } from "./sheet-charts";
import { blank, fill, ready, words } from "./sheet-import";

/** One opening of one file. Everything that is saved goes to its owner, whichever file is open by then. */
interface Session {
  owner: Active;
  /** Goes up with every change to the cells, so that an old Undo knows that it is old. */
  revision: number;
  /** Changes were taken from the engine and have not reached the file yet. */
  dirty: boolean;
}

export interface Book {
  session: Session;
  model: Model;
  name: string;
  /** Goes up when other cells take their place, so that the grid starts afresh. */
  turn: number;
  charts: SheetChart[];
}

/** One workbook serves every copy of the screen, so two copies never save over each other. */
export const current = createStore<Book | null>(null);
/** Goes up when cells have changed, so that charts are drawn again. */
export const edits = createStore(0);
/** The open file, when what it holds is not a workbook that can be read. */
export const unreadable = createStore<Active | null>(null);

let turns = 0;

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

/* ---------- Saving ---------- */

/** Gives the workbook as it is now to its file. Throws when the engine cannot pack it, and it stays marked as unsaved. */
function save({ session, model, name, charts }: Book) {
  session.dirty = true;
  const content = { name, bytes: model.toBytes(), text: words(model), charts };
  Object.assign(session.owner, { content, name });
  keep("sheet", session.owner);
  session.dirty = false;
}

/** Saves what has changed since the last look. False when that could not be done; it is tried again next time. */
export function drain(): boolean {
  const book = current.get();
  if (!book) return true;
  const { session, model } = book;
  // An empty queue is a single byte.
  const changed = model.flushSendQueue().length > 1;
  if (changed) {
    session.dirty = true;
    session.revision++;
  }
  try {
    if (session.dirty) save(book);
  } catch {
    saves.set((n) => n + 1);
    return false;
  }
  if (changed) edits.set((n) => n + 1);
  return true;
}

/**
 * Ends the typing in an open cell. The grid takes what was typed when it hears that the box lost the focus, so it
 * is told so. This also reaches a grid that the router has hidden and not removed.
 */
function commit() {
  for (const box of document.querySelectorAll(".ss-grid .ic-editor-container textarea")) box.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
}
/** The box over a cell shows only while one is typed in, there or in the bar above. */
const typing = () => document.querySelector(".ss-grid .ic-worksheet-wrapper .ic-editor-container:not(.ic-editor-container--hidden)") !== null;

holds.set("sheet", {
  commit,
  drain,
  busy: typing,
  stuck: () => current.get()?.session.dirty === true,
  named(owner) {
    const book = current.get();
    if (book?.session.owner === owner) current.set({ ...book, name: owner.name ?? book.name });
  },
});

let watching = 0;
let timer: ReturnType<typeof setInterval>;
/** Looks for changes once a second while a copy of the screen is there, and once more when the last one goes. */
export function watch() {
  if (!watching++) timer = setInterval(drain, 1000);
  return () => {
    if (!--watching) clearInterval(timer);
    drain();
    // The grid does not listen while the page is being taken away, which the browser's Back does with a cell still open.
    setTimeout(() => {
      commit();
      drain();
    });
  };
}

/* ---------- Opening ---------- */

/** Puts a file's workbook on screen, unless another file was opened while the engine loaded. */
export async function start(active: Active) {
  await ready();
  if (slot("sheet").get() !== active || current.get()?.session.owner === active) return;
  drain();
  const stored = active.content as { name: string; bytes: Uint8Array; charts?: unknown } | null | undefined;
  const name = active.name ?? stored?.name ?? (active.fresh ? "Untitled spreadsheet" : "Budget");
  let model: Model;
  try {
    // The example is only for a screen with no file. A file that holds nothing is an empty workbook.
    model = stored ? Model.fromBytes(stored.bytes, "en") : active.fresh || active.id ? blank(name) : sample();
  } catch {
    // Nothing takes its place, since the next change would then be saved over it.
    current.set(null);
    unreadable.set(active);
    return;
  }
  const book: Book = { session: { owner: active, revision: 0, dirty: false }, model, name, turn: ++turns, charts: cleanCharts(stored?.charts) };
  unreadable.set(null);
  current.set(book);
  // A new file is saved at once, so that it is in the list even if nothing is typed.
  if (active.fresh && !active.id) save(book);
}

/* ---------- Changes from outside the grid ---------- */

function change(book: Book) {
  current.set(book);
  save(book);
}

/** The workbook as it is now, if it is still the one that `from` shows. */
function still(from: Book): Book | null {
  const book = current.get();
  return book?.session === from.session && slot("sheet").get() === book.session.owner ? book : null;
}
const GONE = "That workbook is no longer open, so nothing was changed.";

export function rename(from: Book, name: string) {
  const book = still(from);
  if (book) change({ ...book, name });
}
onRename.set("sheet", (name) => {
  const book = current.get();
  // While another file is still being read, its name is on the file and is taken from there.
  if (!book || book.session.owner !== slot("sheet").get()) return false;
  change({ ...book, name });
});

/** Other cells in place of the ones there, in the same file. */
function put(book: Book, model: Model) {
  // These changes are saved here, and are not ones that someone made afterwards.
  model.flushSendQueue();
  book.session.revision++;
  change({ ...book, model, turn: ++turns });
}

/** Changes the cells from outside the grid, saves, draws the grid afresh and offers the cells as they were. */
export function rearrange(from: Book, act: () => void) {
  commit();
  drain();
  const book = still(from);
  if (!book || book.model !== from.model) throw new Error(GONE);
  const before = book.model.toBytes();
  try {
    act();
  } catch (problem) {
    // Part of the work may be done, so the workbook is put back.
    put(book, Model.fromBytes(before, "en"));
    throw problem;
  }
  put(book, book.model);
  const { revision } = book.session;
  toast("Rows updated", () => {
    commit();
    drain();
    const now = still(book);
    if (!now) toast(GONE);
    else if (now.session.revision !== revision) toast("The cells have changed since, so the rows were left as they are.");
    else put(now, Model.fromBytes(before, "en"));
  });
}

export function addChart(from: Book, chart: SheetChart) {
  const book = still(from);
  if (book) change({ ...book, charts: [...book.charts, chart] });
}

export function removeChart(from: Book, id: string) {
  const book = still(from);
  const at = book?.charts.findIndex((chart) => chart.id === id) ?? -1;
  if (!book || at < 0) return;
  const chart = book.charts[at]!;
  change({ ...book, charts: book.charts.filter((each) => each !== chart) });
  toast("Chart removed", () => {
    const now = still(book);
    if (!now) toast(GONE);
    else if (now.charts.length >= MOST_CHARTS) toast(`A workbook holds up to ${MOST_CHARTS} charts, so it was not put back.`);
    else if (!now.charts.some((each) => each.id === id)) change({ ...now, charts: now.charts.toSpliced(at, 0, chart) });
  });
}
