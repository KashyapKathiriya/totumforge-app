import { describe, expect, it } from "vitest";
import type { Copies, DocInfo, Session, Transport } from "@/engine/collab/contract";
import { newSecrets, readSecret, seal, sign, unseal, verify, viewSecret } from "@/engine/collab/keys";
import { handleCopy, type CopyStore } from "@/engine/collab/relay/copies";
import { createHub, LIMITS } from "@/engine/collab/relay/hub";
import { openSession, type SessionHost } from "@/engine/collab/session";
import { CHUNK, joiner, split } from "@/engine/collab/wire";

/** A transport into a real hub, in memory. */
function through(hub: ReturnType<typeof createHub>, seen?: Uint8Array[]): Transport {
  return (room, on) => {
    const member = hub.accept(room, { send: (data) => queueMicrotask(() => on.data(data as Uint8Array)), close: () => on.down(true) });
    queueMicrotask(() => on.open());
    return {
      send: (frame) => {
        seen?.push(frame);
        member?.message(frame);
      },
      close: () => member?.closed(),
    };
  };
}
const host = (transport: Transport): SessionHost => ({
  transport,
  persist: () => ({ whenLoaded: Promise.resolve(), destroy: () => Promise.resolve() }),
  save: () => Promise.resolve(),
});
const own = (): DocInfo => ({ id: "a", kind: "document", title: "Plan", updated: 0, role: "edit", synced: true });
const joined = (secret: string, role: "edit" | "view"): DocInfo => ({ ...own(), id: "b", title: "Shared", role, secret, synced: false });
const text = (session: Session) => session.doc.getText("body").toString();
async function until(check: () => boolean) {
  for (let i = 0; i < 300 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
}

describe("keys", () => {
  it("lets a view link read and check, but not sign", async () => {
    const secrets = await newSecrets();
    const [edit, view] = [await readSecret(secrets.edit), await readSecret(secrets.view)];
    expect(viewSecret(secrets.edit)).toBe(secrets.view);
    expect([view.role, view.room, view.sign]).toEqual(["view", edit.room, undefined]);
    const signed = await sign(edit, 2, Uint8Array.of(1, 2, 3));
    expect(await verify(view, 2, signed)).toEqual(Uint8Array.of(1, 2, 3));
    expect(await verify(view, 4, signed)).toBeNull();
    signed[10] ^= 1;
    expect(await verify(view, 2, signed)).toBeNull();
    const other = await readSecret((await newSecrets()).edit);
    expect(await unseal(other, await seal(edit, Uint8Array.of(9)))).toBeNull();
  });
  it("says so when a link was cut short", async () => {
    await expect(readSecret("abc")).rejects.toThrow("incomplete");
  });
});

describe("large messages", () => {
  it("arrive whole, in any order", () => {
    const big = Uint8Array.from({ length: CHUNK * 3 + 5 }, (_, i) => i % 251);
    const join = joiner();
    const results = split(big).reverse().map(join);
    expect(results.slice(0, -1)).toEqual([null, null, null]);
    expect(results.at(-1)).toEqual(big);
  });
});

describe("sessions", () => {
  it("bring a newcomer up to date and keep both in step", async () => {
    const hub = createHub();
    const seen: Uint8Array[] = [];
    const first = await openSession(own(), host(through(hub, seen)));
    first.doc.getText("body").insert(0, "a very private marker ");
    const { edit } = await first.share();
    const second = await openSession(joined(edit!, "edit"), host(through(hub)));
    await until(() => text(second) === "a very private marker ");
    expect(second.info().title).toBe("Plan");
    second.doc.getText("body").insert(0, "B ");
    first.doc.getText("body").insert(first.doc.getText("body").length, "A");
    await until(() => text(first) === "B a very private marker A" && text(second) === text(first));
    const wire = seen.map((frame) => new TextDecoder().decode(frame)).join("");
    expect(wire).not.toContain("private marker");
    await Promise.all([first.close(), second.close()]);
    expect(hub.rooms()).toBe(0);
  });

  it("ignores changes from someone with a view link", async () => {
    const hub = createHub();
    const owner = await openSession(own(), host(through(hub)));
    owner.doc.getText("body").insert(0, "original");
    const { view } = await owner.share();
    const viewer = await openSession(joined(view, "view"), host(through(hub)));
    await until(() => text(viewer) === "original");
    viewer.doc.getText("body").insert(0, "forged ");
    await new Promise((r) => setTimeout(r, 100));
    expect(text(owner)).toBe("original");
    await Promise.all([owner.close(), viewer.close()]);
  });

  it("leaves others with their own copy when sharing stops", async () => {
    const hub = createHub();
    const owner = await openSession(own(), host(through(hub)));
    owner.doc.getText("body").insert(0, "kept");
    const { view } = await owner.share();
    const viewer = await openSession(joined(view, "view"), host(through(hub)));
    await until(() => text(viewer) === "kept");
    await owner.stopSharing();
    await until(() => viewer.status() === "local" && viewer.role === "edit");
    expect(text(viewer)).toBe("kept");
    await Promise.all([owner.close(), viewer.close()]);
  });
});

describe("the relay", () => {
  it("turns away a full room and a flood, and links instances", () => {
    const links = new Set<(frame: Uint8Array) => void>();
    const bus = () => {
      let mine: (frame: Uint8Array) => void = () => {};
      return {
        publish: (_: string, frame: Uint8Array) => links.forEach((on) => on !== mine && on(frame)),
        subscribe: (_: string, on: (frame: Uint8Array) => void) => {
          links.add((mine = on));
          return () => links.delete(on);
        },
      };
    };
    const got: string[] = [];
    const socket = (name: string) => ({
      send: () => got.push(name),
      close: (code: number) => got.push(`${name} closed ${code}`),
    });
    const one = createHub({ bus: bus(), limits: { ...LIMITS, people: 2, burstFrames: 2, framesPerSecond: 0 } });
    const two = createHub({ bus: bus() });
    const a = one.accept("r", socket("a"))!;
    one.accept("r", socket("b"));
    two.accept("r", socket("c"));
    expect(one.accept("r", socket("d"))).toBeNull();
    a.message(Uint8Array.of(1));
    expect(got).toEqual(["d closed 4001", "b", "c"]);
    a.message(Uint8Array.of(1));
    a.message(Uint8Array.of(1));
    expect(got.at(-1)).toBe("a closed 4002");
  });
});

describe("stored copies", () => {
  const memory = () => {
    const saved = new Map<string, Uint8Array>();
    const store: CopyStore = {
      read: async (name) => saved.get(name) ?? null,
      write: async (name, data) => void saved.set(name, data),
      remove: async (name) => void saved.delete(name),
    };
    const ask = (method: string, room: string, writeKey: string | null, data = new Uint8Array()) =>
      handleCopy({ method, room, writeKey, body: async () => data }, store);
    const copies: Copies = {
      get: async (room) => (await ask("GET", room, null)).data ?? null,
      put: async (room, key, data) => ((await ask("PUT", room, key, new Uint8Array(data))).status === 204 ? "saved" : "failed"),
      remove: async (room, key) => void (await ask("DELETE", room, key)),
    };
    return { saved, ask, copies };
  };

  it("open a link when nobody else is there, and go when sharing stops", async () => {
    const { saved, copies } = memory();
    const hub = createHub();
    const with_ = () => ({ ...host(through(hub)), copies });
    const owner = await openSession(own(), with_());
    owner.doc.getText("body").insert(0, "left for later");
    const { view, edit } = await owner.share();
    expect(owner.copy()).toBe("kept");
    owner.doc.getText("body").insert(0, "and ");
    await owner.close();
    expect(hub.rooms()).toBe(0);
    expect(new TextDecoder().decode([...saved.values()][0])).not.toContain("left for later");
    const viewer = await openSession(joined(view, "view"), with_());
    await until(() => text(viewer) === "and left for later");
    await viewer.close();
    const again = await openSession({ ...own(), secret: edit }, with_());
    await again.stopSharing();
    expect(saved.size).toBe(0);
    await again.close();
  });

  it("can only be replaced by whoever wrote them first", async () => {
    const { ask } = memory();
    const room = "a".repeat(32);
    expect((await ask("PUT", room, "1".repeat(64), Uint8Array.of(1))).status).toBe(204);
    expect((await ask("PUT", room, "2".repeat(64), Uint8Array.of(2))).status).toBe(403);
    expect((await ask("DELETE", room, "2".repeat(64))).status).toBe(403);
    expect((await ask("GET", room, null)).data).toEqual(Uint8Array.of(1));
    expect((await handleCopy({ method: "GET", room, writeKey: null, body: async () => new Uint8Array() }, null)).off).toBe(true);
  });
});
