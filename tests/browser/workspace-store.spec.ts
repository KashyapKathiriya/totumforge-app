import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import ts from "typescript";

/*
 * The workspace's storage on the browser's own database, with two connections as two tabs have. The unit tests
 * cover more cases on a stand-in; these show that the checks also hold inside a real transaction.
 */
const PARTS = ["store", "backends", "contract", "kinds"];

test("two connections to one database lose nothing, whichever write gets in between", async ({ page }) => {
  await page.route("**/*", (route) => {
    const part = new URL(route.request().url()).pathname.slice(1);
    if (!part) return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!PARTS.includes(part)) return route.abort();
    const { outputText } = ts.transpileModule(readFileSync(`src/engine/workspace/${part}.ts`, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return route.fulfill({ contentType: "application/javascript", body: outputText });
  });
  await page.goto("https://workspace.invalid/");
  const results = await page.evaluate(async () => {
    const load = (part: string) => import(/* @vite-ignore */ part);
    const { indexedDbBackend } = (await load("/backends")) as typeof import("../../src/engine/workspace/backends");
    const { createWorkspace } = (await load("/store")) as typeof import("../../src/engine/workspace/store");
    /** `between` runs once, after tab `a` has read and before it writes. */
    async function setup() {
      const name = crypto.randomUUID();
      const backend = indexedDbBackend(name);
      const b = createWorkspace(indexedDbBackend(name));
      let between: (() => Promise<unknown>) | null = null;
      const a = createWorkspace({
        ...backend,
        write: async (...given) => {
          const act = between;
          between = null;
          await act?.();
          return backend.write(...given);
        },
      });
      const { id, revision } = await b.create("sheet", { name: "Budget", content: "base" });
      const rescue = (content: string) => ({ snapshot: content, id, kind: "sheet", name: "Budget", was: "Budget", content, over: [revision] });
      const contents = async () => (await Promise.all((await b.list()).map((file) => b.read(file.id)))).sort();
      return { a, b, id, revision, rescue, contents, inject: (act: () => Promise<unknown>) => void (between = act) };
    }
    const closing = await setup();
    await closing.a.rescue(closing.rescue("alpha"));
    await closing.b.rescue(closing.rescue("beta"));
    await Promise.all([closing.a.recover(), closing.b.recover()]);
    await closing.a.recover();

    const saving = await setup();
    await saving.a.rescue(saving.rescue("alpha"));
    saving.inject(() => saving.b.rescue(saving.rescue("beta")));
    await saving.a.write(saving.id, "alpha", { over: saving.revision, rescued: ["alpha"] });
    await saving.b.recover();

    const starring = await setup();
    starring.inject(() => starring.b.write(starring.id, "beta", { over: starring.revision }));
    await starring.a.star(starring.id, true);
    const stale = await starring.a.write(starring.id, "stale", { over: starring.revision }).then(
      () => "saved",
      (problem: Error) => problem.message,
    );

    const details = await setup();
    details.inject(async () => {
      await details.b.star(details.id, true);
      await details.b.rename(details.id, "Plan");
    });
    await details.a.write(details.id, "alpha", { over: details.revision, name: "Budget", was: "Budget" });
    const { name, starred } = (await details.b.get(details.id))!;

    const making = await setup();
    await making.a.rescue({ ...making.rescue("rescued"), id: "planned", over: [] });
    making.inject(() => making.b.create("sheet", { id: "planned", content: "created" }));
    await making.a.recover();
    await making.b.recover();

    const made = await setup();
    await made.b.rescue({ ...made.rescue("rescued"), id: "planned", over: [] });
    made.inject(() => made.b.recover());
    const taken = await made.a.create("sheet", { id: "planned", content: "created" }).then(
      () => "made",
      () => "refused",
    );
    return {
      closing: await closing.contents(),
      saving: await saving.contents(),
      starring: [await starring.contents(), stale, (await starring.b.get(starring.id))!.starred],
      details: [await details.contents(), name, starred],
      making: await making.contents(),
      made: [await made.contents(), taken],
    };
  });
  expect(results).toEqual({
    closing: ["alpha", "beta"],
    saving: ["alpha", "beta"],
    starring: [["beta"], "This file was changed somewhere else.", true],
    details: [["alpha"], "Plan", true],
    making: ["base", "created", "rescued"],
    made: [["base", "rescued"], "refused"],
  });
});
