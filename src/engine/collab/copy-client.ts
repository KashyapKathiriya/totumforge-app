import type { Copies } from "./contract";

/** Stored copies over HTTP. A host without a store says so in a header. */
export function httpCopies(address: (room: string) => string): Copies {
  return {
    get: async (room) => {
      const response = await fetch(address(room), { cache: "no-store" });
      if (response.headers.get("x-copies") === "off") return undefined;
      return response.status === 200 ? new Uint8Array(await response.arrayBuffer()) : null;
    },
    put: async (room, writeKey, data) => {
      const body = new Uint8Array(data);
      // A small save finishes even if the tab is closing. Browsers allow that only up to 64 KB.
      const response = await fetch(address(room), { method: "PUT", headers: { "x-write-key": writeKey }, body, keepalive: body.length < 60_000 });
      if (response.headers.get("x-copies") === "off") return "off";
      if (response.status === 413) return "too large";
      return response.ok ? "saved" : "failed";
    },
    remove: async (room, writeKey) => void (await fetch(address(room), { method: "DELETE", headers: { "x-write-key": writeKey } })),
  };
}
