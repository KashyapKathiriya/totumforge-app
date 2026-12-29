/** What one conversion tool needs to run: its reader, its writer and a sample. */
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../core/contract";
import { ROUTES, routeSlug, type Route } from "./graph";
import { convert } from "./run";

const find = (slug: string): Route => {
  const route = ROUTES.find((one) => routeSlug(one) === slug);
  if (!route) throw new ToolError("internal", `There is no tool called ${slug}.`);
  return route;
};

/** Fetches the code for each side, so that the conversion still works once the network is gone. */
const HUB_CODE = {
  document: () => import("./io/document").then((io) => io.load()),
  table: () => import("./io/table"),
  data: () => import("./io/data"),
  image: () => import("./io/image"),
  cues: () => import("./io/cues"),
  geo: () => import("./io/geo"),
  archive: () => import("./io/archive"),
};

export function routeRunner(slug: string) {
  const route = find(slug);
  const run: RunTool = (inputs, options, context) => convert((inputs.files as FileItem[])[0], route.to.id, options, context, route.from.id);
  return {
    run,
    load: async () => {
      await Promise.all([HUB_CODE[route.read](), HUB_CODE[route.write](), route.read === route.write ? null : import("./bridges")]);
    },
  };
}

export async function routeSamples(slug: string): Promise<EngineFile[]> {
  const { sampleOf } = await import("./samples");
  const { from, to } = find(slug);
  return sampleOf(from.id, to.id);
}
