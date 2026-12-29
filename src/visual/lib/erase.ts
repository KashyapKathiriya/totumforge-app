import { DATABASE } from "./library";

/** Removes everything this site keeps in the browser, then starts again. */
export async function eraseEverything() {
  localStorage.clear();
  sessionStorage.clear();
  // A blocked delete goes ahead as soon as the page is left, which happens just below.
  indexedDB.deleteDatabase(DATABASE);
  // Documents and boards, one database each and one that lists them.
  const others = (await indexedDB.databases?.()) ?? [];
  for (const { name } of others) if (name?.startsWith("totumforge-collab")) indexedDB.deleteDatabase(name);
  if ("caches" in window) await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
  // A full load, so that nothing held in memory is written back.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.assign("/");
}
