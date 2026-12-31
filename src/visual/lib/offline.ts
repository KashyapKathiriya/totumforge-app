import { platform } from "@/platform/current";
import { restartWorkers, run, sampleInputs, sampleFiles, getTool, cleanOptions, loadTool, type ToolDeclaration } from "@/bridge";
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

/** Screens of their own that show PDF pages, so they declare no inputs to tell by. */
const PDF_SCREENS = new Set(["pdf-annotate", "pdf-redact", "pdf-compare"]);
const showsPdf = (tool: ToolDeclaration) =>
  PDF_SCREENS.has(tool.slug) || tool.inputs.some((input) => input.kind === "files" && input.accept.includes("application/pdf"));

/** What an opened tool needs in order to run without the network. */
export async function keepTool(slug: string) {
  const tool = getTool(slug);
  if (!tool || !navigator.serviceWorker?.controller) return;
  // A failure only means that the tool needs the network next time.
  await loadTool(slug).catch(() => {});
  if (!showsPdf(tool)) return;
  // The pictures of the pages come from two other tools. Drawing one page fetches what drawing needs.
  await loadTool("pdf-redact").catch(() => {});
  const [sample] = await sampleFiles("pdf-merge").catch(() => []);
  if (sample) await run("pdf-to-images", { files: [sample] }, { pages: "1", dpi: "72", format: "jpeg", quality: 70, password: "" }).catch(() => {});
}

export const slugOf = (pathname: string) => /^\/tools\/([^/]+)\/?$/.exec(pathname)?.[1];

/** Saved pipelines and recent tools, which someone expects to work offline. */
async function keepFavorites() {
  await keepToolsOffline(pipelines.read().flatMap((pipeline) => pipeline.steps));
  for (const slug of currentLibrary().recent) await keepTool(slug);
}

export const keepUrls = (urls: string[]) => navigator.serviceWorker?.controller?.postMessage({ type: "keep", urls });

export function startOffline(): () => void {
  // The apps carry every file with them.
  if (platform.kind !== "web" || !("serviceWorker" in navigator)) return () => {};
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
    const open = slugOf(location.pathname);
    void (open ? keepTool(open).then(keepFavorites) : keepFavorites());
  };
  navigator.serviceWorker.addEventListener("controllerchange", onControl);
  // A new build has a new address, so the browser installs it and it replaces the old caches.
  navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`).catch(() => {
    // Without it the app still works, only not offline.
  });
  return () => navigator.serviceWorker.removeEventListener("controllerchange", onControl);
}
