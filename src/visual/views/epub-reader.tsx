"use client";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cleanShelf, newReading, progressOf, type Look, type Reading } from "@/bridge/books";
import { workspace } from "@/bridge/workspace";
import { IconButton } from "@/visual/components/controls";
import { downloadText } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { useStore } from "@/visual/lib/useStore";
import { changed, openAsNew, openFile, slot } from "@/visual/workspace/files";
import type { ViewProps } from ".";
import { Picker, read, Status, useDrops, useJob, type Picked } from "./p4files/kit";
import { Reader } from "./reader/reader";
import type { Book } from "./reader/types";
import { savedStore } from "./saved";
import "./epub-reader.css";

const shelf = savedStore("totumforge.reading", cleanShelf);
const EMPTY = cleanShelf(null);
const ACCEPT = ".epub,.fb2,.fb2.zip,.mobi,.prc,.azw,.azw3,.cbz,.cbr";

interface Stored {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}
const isStored = (value: unknown): value is Stored => !!value && typeof value === "object" && (value as Stored).bytes instanceof Uint8Array && typeof (value as Stored).name === "string";

/** A cover small enough to keep with the reading places. */
async function thumbnail(src: string) {
  if (!src) return "";
  try {
    const picture = await createImageBitmap(await (await fetch(src)).blob(), { resizeWidth: 240, resizeQuality: "high" });
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    canvas.getContext("2d")!.drawImage(picture, 0, 0);
    picture.close();
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return "";
  }
}

/* ---------- The shelf ---------- */

interface Entry {
  id: string;
  name: string;
}

/* eslint-disable @next/next/no-img-element -- Covers made on this device. */
function Library({ onOpen, onFiles }: { onOpen: (id: string) => void; onFiles: (files: Picked[]) => void }) {
  const state = useStore(shelf, EMPTY);
  const [books, setBooks] = useState<Entry[]>([]);
  const list = useCallback(() => void workspace.list({ kind: "book" }).then(setBooks, () => setBooks([])), []);
  useEffect(list, [list]);
  const remove = async (entry: Entry) => {
    await workspace.trash(entry.id);
    changed(entry.id);
    list();
    toast(`Moved ${entry.name} to the trash`, () => void workspace.restore(entry.id).then(list));
  };
  return (
    <>
      <Picker slug="epub-reader" title="Open a book" hint="EPUB, FB2, MOBI, AZW3, CBZ or CBR, without copy protection." onFiles={onFiles} accept={ACCEPT} />
      {books.length > 0 && (
        <section aria-label="Your library">
          <h2 className="er-heading">Your library</h2>
          <ul className="er-shelf">
            {books.map((entry) => {
              const book = state.books[entry.id];
              const title = book?.title || entry.name;
              return (
                <li key={entry.id}>
                  <button type="button" className="er-book" onClick={() => onOpen(entry.id)}>
                    {book?.cover ? <img src={book.cover} alt="" /> : <span className="er-blank">{title}</span>}
                    <span className="er-title">{title}</span>
                    <span className="caption">{book?.author || "\u00a0"}</span>
                    <progress value={book?.progress ?? 0} aria-label={`Read ${Math.round((book?.progress ?? 0) * 100)}%`} />
                  </button>
                  <IconButton label={`Remove ${title}`} icon={Trash2} onClick={() => void remove(entry)} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

/* ---------- Reading ---------- */

/** The shelf, and the book itself, full screen, once it is open. */
export default function EbookReader({ onBench }: ViewProps) {
  const job = useJob("epub-reader");
  const active = useStore(slot("book"), null);
  const stored = active && isStored(active.content) ? active.content : null;
  const id = active?.id ?? "";
  const [book, setBook] = useState<Book | null>(null);
  // On the home page's small panel the book opens only when asked; on its own page it opens at once.
  const [shown, setShown] = useState(!onBench);
  const state = useStore(shelf, EMPTY);
  const reading = state.books[id] ?? newReading();

  const chapter = Math.min(reading.chapter, (book?.chapters.length ?? 1) - 1);

  const update = useCallback(
    (change: (now: Reading) => Partial<Reading>) =>
      shelf.set((all) => {
        const now = all.books[id] ?? newReading();
        return { ...all, books: { ...all.books, [id]: { ...now, ...change(now) } } };
      }),
    [id],
  );

  const load = useCallback(async () => {
    if (!stored || !id) return;
    const made = read<Book>(await job.go([{ name: stored.name, blob: new Blob([stored.bytes]) }]));
    if (!made) return;
    const detail = (label: string) => made.details.find(([name]) => name === label)?.[1] ?? "";
    setBook(made);
    const cover = shelf.get().books[id]?.cover || (await thumbnail(made.cover));
    update(() => ({ title: detail("Title") || stored.name, author: detail("Author"), cover }));
  }, [stored, id, job.go, update]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const add = async ([next]: Picked[]) => {
    if (!next) return;
    if (next.blob.size > 200 * 1024 ** 2) return toast("That book is over 200 MB.");
    const bytes = new Uint8Array(await next.blob.arrayBuffer());
    setShown(true);
    await openAsNew("book", next.name, { name: next.name, bytes } satisfies Stored);
  };
  useDrops("epub-reader", onBench, (files) => void add(files));

  const place = useCallback(
    (to: number, at: number) => {
      if (!book) return;
      const sizes = book.chapters.map((c) => c.text.length + c.blocks.length * 20);
      update(() => ({ chapter: to, at, progress: progressOf(sizes, to, at) }));
    },
    [book, update],
  );
  const setLook = useCallback((change: Partial<Look>) => shelf.set((all) => ({ ...all, look: cleanShelf({ look: { ...all.look, ...change } }).look })), []);
  const save = (kind: "text" | "markdown", ending: string) => downloadText(book!.chapters.map((c) => c[kind]).join("\n\n"), `${stored!.name.replace(/\.[^.]+$/, "")}.${ending}`);

  if (!shown || !stored || !book)
    return (
      <div className="view er">
        <Status job={job} />
        <Library
          onOpen={(next) => {
            setShown(true);
            if (next !== id) void openFile("book", next);
          }}
          onFiles={(files) => void add(files)}
        />
      </div>
    );

  return (
    <>
      <div className="view er">
        <Library onOpen={() => setShown(true)} onFiles={(files) => void add(files)} />
      </div>
      <Reader
        book={book}
        title={reading.title || stored.name}
        chapter={chapter}
        reading={reading}
        look={state.look}
        onPlace={place}
        onLook={setLook}
        onReading={update}
        onSave={(kind) => save(kind, kind === "text" ? "txt" : "md")}
        onClose={() => setShown(false)}
      />
    </>
  );
}
