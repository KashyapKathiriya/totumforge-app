import { devices } from "@playwright/test";
import { expect, open, test } from "./setup";

/**
 * How much script a page may load, unpacked. It was about 1.3 MB when this was written, and the shadcn
 * controls added about 65 kB. A library that
 * slips into every page shows up here: the PDF library once added half a megabyte.
 */
const MOST_SCRIPT = 1_550_000;

for (const path of ["/", "/tools", "/tools/json-formatter", "/tools/pdf-merge", "/pipelines"])
  test(`${path} stays within its script budget`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The files are the same in every browser.");
    await open(page, path);
    await page.waitForLoadState("networkidle");
    // What the page itself loads. A tool that runs loads its own code in a worker, which is not counted.
    const total = await page.evaluate(() =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => ["script", "link"].includes(entry.initiatorType) && new URL(entry.name).pathname.endsWith(".js"))
        .reduce((sum, entry) => sum + entry.decodedBodySize, 0),
    );
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(MOST_SCRIPT);
  });

test.describe("on a phone", () => {
  const { viewport, hasTouch, userAgent } = devices["iPhone SE"];
  test.use({ viewport, hasTouch, userAgent });
  test("the buttons beside a file are big enough for a finger", async ({ page }) => {
    await open(page, "/tools/image-compressor");
    await page.getByRole("button", { name: "Try a sample" }).click();
    const box = await page
      .getByRole("button", { name: /^Remove / })
      .first()
      .boundingBox();
    test.skip(!(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)), "This browser does not report a finger.");
    expect(Math.round(box!.height)).toBeGreaterThanOrEqual(44);
  });
});
