import { describe, expect, test } from "vitest";
import { sniffFile } from "@/engine/core/files";
import { formatOfName, FORMATS, getFormat } from "@/engine/convert/formats";
import { ROUTES, routeSlug, type Route } from "@/engine/convert/graph";
import { convert } from "@/engine/convert/run";
import { sampleOf } from "@/engine/convert/samples";
import { DECLARATIONS } from "@/engine/registry.generated";

const context = () => ({ signal: new AbortController().signal, progress: () => {} });
/** Pictures need a browser's canvas, so the browser tests run those routes. */
// Nothing here can make a RAR, so CBR has no sample. It is read in a browser.
const here = ROUTES.filter((route) => route.read !== "image" && route.from.id !== "cbr");
/** What the first bytes of a result should say. */
const expected = (route: Route) => {
  const { accept, id } = route.to;
  if (id === "ico" || id === "tar" || id === "tgz") return null;
  return accept[0];
};

describe("every conversion that runs without a canvas", () => {
  test.each(here.map((route) => [routeSlug(route), route] as const))("%s", async (_, route) => {
    const [file] = await sampleOf(route.from.id, route.to.id);
    const output = await convert(file, route.to.id, {}, context(), route.from.id);
    expect(output.file.blob.size).toBeGreaterThan(0);
    const first = output.parts?.[0] ?? output.file;
    expect(formatOfName(first.name)?.extensions[0]).toBe(route.to.extensions[0]);
    const want = expected(route);
    if (want) expect(await sniffFile(first.blob)).toBe(want);
  });
});

describe("the route table", () => {
  test("has no duplicate addresses", () => {
    const slugs = DECLARATIONS.map((tool) => tool.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(DECLARATIONS.map((tool) => tool.name.toLowerCase())).size).toBe(slugs.length);
  });
  test("reads only what can be read and writes only what can be written", () => {
    for (const route of ROUTES) expect([route.from.read, route.to.write, route.from === route.to]).toEqual([true, true, false]);
  });
  test("every format is used", () => {
    for (const format of FORMATS) expect(ROUTES.some((route) => route.from === format || route.to === format), format.id).toBe(true);
  });
  test("tells a format by the longest ending", () => {
    expect(formatOfName("a.tar.gz")?.id).toBe("tgz");
    expect(formatOfName("Photo.JPEG")?.id).toBe("jpg");
    expect(formatOfName("noending")).toBeUndefined();
    expect(getFormat("word")?.extensions[0]).toBe("docx");
  });
});

describe("what survives the trip", () => {
  const text = (name: string, value: string) => ({ name, blob: new Blob([value]) });
  const out = async (name: string, value: string, to: string) => (await convert(text(name, value), to, {}, context())).file.blob.text();

  test("CSV and JSON go both ways, keeping codes as text", async () => {
    const json = await out("a.csv", "id,code,ok\n1,007,true\n", "json");
    expect(JSON.parse(json)).toEqual([{ id: 1, code: "007", ok: true }]);
    expect(await out("a.json", json, "csv")).toBe("id,code,ok\n1,007,TRUE\n");
  });
  test("nested data becomes dotted columns", async () => {
    expect(await out("a.json", '{"users":[{"name":"Ada","home":{"city":"London"}}]}', "csv")).toBe("name,home.city\nAda,London\n");
  });
  test("subtitles keep their times", async () => {
    const vtt = await out("a.srt", "1\n00:01:02,500 --> 00:01:04,000\nHello\n", "vtt");
    expect(vtt).toBe("WEBVTT\n\n00:01:02.500 --> 00:01:04.000\nHello\n");
    expect(await out("a.vtt", vtt, "srt")).toBe("1\n00:01:02,500 --> 00:01:04,000\nHello\n");
  });
  test("contacts come back out of a vCard", async () => {
    const card = await out("a.csv", 'name,email\n"Lovelace, Ada",ada@example.com\n', "vcard");
    expect(await out("a.vcf", card, "csv")).toContain('"Lovelace, Ada",ada@example.com');
  });
  test("places keep latitude and longitude the right way round", async () => {
    const geo = JSON.parse(await out("a.csv", "name,lat,lon\nLondon,51.5,-0.12\n", "geojson"));
    expect(geo.features[0].geometry.coordinates).toEqual([-0.12, 51.5]);
  });
  test("an unsafe path in an archive is left out", async () => {
    const { zipSync, strToU8, unzipSync } = await import("fflate");
    const blob = new Blob([zipSync({ "../evil.txt": strToU8("x"), "ok.txt": strToU8("y") }) as Uint8Array<ArrayBuffer>]);
    const tar = await convert({ name: "a.zip", blob }, "tar", {}, context());
    const back = await convert(tar.file, "zip", {}, context(), "tar");
    expect(Object.keys(unzipSync(new Uint8Array(await back.file.blob.arrayBuffer())))).toEqual(["ok.txt"]);
  });
});
