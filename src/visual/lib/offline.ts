import { restartWorkers, run, sampleInputs, getTool, cleanOptions } from "@/bridge";
import { currentLibrary } from "./library";
import { isEligible, pipelines, type Step } from "./pipelines";

/**
 * Runs tools once on their own sample, in the background. Whatever they load while doing so passes
 * through the service worker, which keeps it for offline use. It does nothing without one.
 */
export async function keepToolsOffline(steps: Step[]) {
  if (!navigator.serviceWorker?.controller) return;
  for (const step of steps) {
    const tool = getTool(step.slug);
    if (!tool || !isEligible(tool)) continue;
    const options = cleanOptions(tool, step.options);
    // A failure is fine: the code has been fetched by then.
    await run(tool.slug, sampleInputs(tool, options), options).catch(() => {});
  }
}

/** Saved pipelines and recent tools, which someone expects to work offline. */
function keepFavorites() {
  const recent = currentLibrary().recent.map((slug) => ({ slug, options: {} }));
  return keepToolsOffline([...pipelines.read().flatMap((pipeline) => pipeline.steps), ...recent]);
}

export const keepUrls = (urls: string[]) => navigator.serviceWorker?.controller?.postMessage({ type: "keep", urls });

export function startOffline(): () => void {
  if (!("serviceWorker" in navigator)) return () => {};
  if (process.env.NODE_ENV !== "production") {
    // A worker left over from a production build on this address would serve old files to the dev server.
    void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((registration) => void registration.unregister()));
    return () => {};
  }
  const onControl = () => {
    // Workers that started before this would fetch around the service worker.
    restartWorkers();
    const loaded = performance.getEntriesByType("resource").map((entry) => entry.name);
    keepUrls([location.href, ...loaded.filter((url) => url.startsWith(location.origin) && !url.includes("_rsc="))]);
    void keepFavorites();
  };
  navigator.serviceWorker.addEventListener("controllerchange", onControl);
  // A new build has a new address, so the browser installs it and it replaces the old caches.
  navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`).catch(() => {
    // Without it the app still works, only not offline.
  });
  return () => navigator.serviceWorker.removeEventListener("controllerchange", onControl);
}
