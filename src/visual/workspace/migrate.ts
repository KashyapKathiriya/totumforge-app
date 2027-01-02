import { KINDS, workspace } from "@/bridge/workspace";
import { toast } from "@/visual/lib/ui";
import { bookStore } from "@/visual/views/book-store";

export const legacyId = (kind: string) => `legacy-${kind}`;

/** A name the old save carried, such as a deck's title. */
const nameIn = (content: unknown) => {
  const name = (content as { name?: unknown } | null)?.name;
  return typeof name === "string" && name.trim() ? name : undefined;
};

async function oldSave(kind: string): Promise<unknown> {
  const { legacy } = KINDS[kind]!;
  if (!legacy) return null;
  if ("storage" in legacy) {
    const value: unknown = JSON.parse(localStorage.getItem(legacy.storage) ?? "null");
    return Array.isArray(value) && !value.length ? null : value;
  }
  // Opening a database that is not there would make an empty one.
  const known = await indexedDB.databases?.();
  if (known && !known.some(({ name }) => name === legacy.database)) return null;
  return (await bookStore<unknown>(legacy.database).load()) ?? null;
}

let running: Promise<void> | null = null;
/**
 * Each screen used to keep one copy of its own. Those become files here, once each.
 * The old save is left where it is, so nothing is lost if this goes wrong.
 */
export const bringOldSaves = () =>
  (running ??= (async () => {
    // First what the last visit could not finish saving.
    try {
      const { copies, failed } = await workspace.recover();
      if (failed) toast("Some changes from your last visit could not be put back yet. They are kept, and tried again next time.");
      else if (copies.length) toast(`A file was changed in two places before they closed. The other version is in ${copies.map((name) => `“${name}”`).join(", ")}.`);
    } catch {
      // Nothing can be read, which opening a file reports.
    }
    for (const kind of Object.keys(KINDS)) {
      try {
        await workspace.once(kind, async () => {
          const content = await oldSave(kind);
          if (content === null) return false;
          await workspace.adopt(kind, { id: legacyId(kind), name: nameIn(content) ?? `My ${KINDS[kind]!.label.toLowerCase()}`, content });
          return true;
        });
      } catch {
        // A damaged save is skipped. It stays where it was.
      }
    }
  })());
