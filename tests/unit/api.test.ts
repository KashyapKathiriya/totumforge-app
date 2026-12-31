import { describe, expect, it } from "vitest";
import { build, queryRows, withQuery } from "@/engine/api/build";
import { cleanCollection, newRequest, noAuth, noBody, sampleCollection, type Environment } from "@/engine/api/collection";
import { fromCurl, fromPostman, toCurl, toPostman } from "@/engine/api/exchange";

const env: Environment = { id: "e", name: "Local", vars: [{ on: true, key: "base", value: "localhost:3000" }, { on: true, key: "token", value: "t0k" }, { on: false, key: "off", value: "x" }] };

describe("API requests", () => {
  it("fills variables, adds authorisation and a content type, and leaves out what a browser refuses", () => {
    const request = newRequest({
      method: "POST",
      url: "{{base}}/items",
      auth: { ...noAuth(), type: "bearer", token: "{{token}}" },
      headers: [{ on: true, key: "Cookie", value: "a=1" }, { on: true, key: "X-Trace", value: "{{off}}" }, { on: false, key: "X-No", value: "1" }],
      body: { ...noBody(), mode: "json", text: '{"a":1}' },
    });
    const { wire, missing, dropped } = build(request, env);
    expect(wire.url).toBe("http://localhost:3000/items");
    expect(wire.headers).toEqual([["X-Trace", "{{off}}"], ["Authorization", "Bearer t0k"], ["Content-Type", "application/json"]]);
    expect(wire.body).toBe('{"a":1}');
    expect(missing).toEqual(["off"]);
    expect(dropped).toEqual(["Cookie"]);
  });

  it("assumes https, sends no body with GET, and can put a key in the address", () => {
    const { wire } = build(newRequest({ url: "example.com/a?x=1#top", auth: { ...noAuth(), type: "apikey", key: "key", value: "a b", in: "query" }, body: { ...noBody(), mode: "text", text: "no" } }));
    expect(wire.url).toBe("https://example.com/a?x=1&key=a%20b#top");
    expect(wire.body).toBeNull();
    expect(build(newRequest({ method: "WS", url: "example.com" })).wire.url).toBe("wss://example.com");
    expect(build(newRequest({ auth: { ...noAuth(), type: "basic", user: "é", password: "p" } })).wire.headers).toEqual([["Authorization", `Basic ${Buffer.from("é:p").toString("base64")}`]]);
  });

  it("edits the query part of an address without losing variables", () => {
    const url = "{{base}}/s?q=a%20b&flag#h";
    expect(queryRows(url)).toEqual([{ on: true, key: "q", value: "a b" }, { on: true, key: "flag", value: "" }]);
    expect(withQuery(url, [{ on: true, key: "q", value: "a&b={{token}}" }])).toBe("{{base}}/s?q=a%26b%3D{{token}}#h");
    expect(withQuery(url, [])).toBe("{{base}}/s#h");
  });

  it("reads a cURL command and writes one that reads back the same", () => {
    const read = fromCurl(`curl -sSL -XPUT 'https://api.test/a' -H 'Content-Type: application/json' -u me:pw --data-raw '{"name":"O'\\''Brien"}'`);
    expect(read).toMatchObject({ method: "PUT", url: "https://api.test/a", auth: { type: "basic", user: "me", password: "pw" }, body: { mode: "json", text: `{"name":"O'Brien"}` } });
    const again = fromCurl(toCurl(build(read).wire));
    expect(build(again).wire).toEqual(build(read).wire);
    expect(fromCurl("curl example.com -d a=1 -d b=2").body).toMatchObject({ mode: "form", fields: [{ key: "a", value: "1" }, { key: "b", value: "2" }] });
    expect(fromCurl("curl -G example.com -d a=1")).toMatchObject({ method: "GET", url: "example.com?a=1" });
    expect(() => fromCurl("wget x")).toThrow("not a curl command");
  });

  it("takes a Postman collection with folders, and writes it back", () => {
    const file = JSON.stringify({
      info: { name: "Shop" },
      auth: { type: "bearer", bearer: [{ key: "token", value: "{{t}}" }] },
      variable: [{ key: "base", value: "https://shop.test" }],
      item: [{ name: "Orders", item: [{ name: "Add", event: [], request: { method: "POST", url: { raw: "{{base}}/orders" }, header: [{ key: "A", value: "1", disabled: true }], body: { mode: "urlencoded", urlencoded: [{ key: "n", value: "2" }] } } }] }],
    });
    const found = fromPostman(file);
    expect(found.requests[0]).toMatchObject({ name: "Add", folder: "Orders", method: "POST", url: "{{base}}/orders", auth: { type: "bearer", token: "{{t}}" }, headers: [{ on: false, key: "A" }] });
    expect(found.environments[0]!.vars[0]).toEqual({ on: true, key: "base", value: "https://shop.test" });
    expect(found.notes).toEqual(["Scripts and tests are not run here."]);
    const back = fromPostman(toPostman({ ...sampleCollection(), requests: found.requests }, "Shop"));
    expect({ ...back.requests[0], id: "" }).toEqual({ ...found.requests[0], id: "" });
    expect(fromPostman('{"name":"Prod","values":[{"key":"a","value":"b","enabled":true}]}').environments[0]!.name).toBe("Prod");
    expect(() => fromPostman("{}")).toThrow("not a Postman");
  });

  it("cleans whatever was saved", () => {
    expect(cleanCollection(null).requests.length).toBe(2);
    const cleaned = cleanCollection({ requests: [{ method: "BREW", auth: 5 }], active: "gone", environment: "gone" });
    expect(cleaned.requests[0]).toMatchObject({ method: "GET", auth: { type: "none" } });
    expect(cleaned.active).toBe(cleaned.requests[0]!.id);
    expect(cleaned.environment).toBe("");
  });
});
