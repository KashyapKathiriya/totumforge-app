import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import * as Y from "yjs";
import type { Channel, Copies, CopyState, DocInfo, Person, Session, Status, Transport } from "./contract";
import { newSecrets, readSecret, seal, sign, unseal, verify, viewSecret, type Keys } from "./keys";
import { joiner, split } from "./wire";

/** Message types. UPDATE and STOPPED carry a signature. */
const HELLO = 1; // "this is what I have", answered with what is missing
const UPDATE = 2;
const AWARENESS = 3;
const STOPPED = 4;
/** Sent again now and then, so anything a relay lost is filled in. */
const HEAL_EVERY = 20_000;
/** Stored copies cost writes, so one is saved soon after a change but not again for a while. */
const COPY_AFTER = 15_000;
const COPY_EVERY = 5 * 60_000;

const REMOTE = Symbol("remote");
const TABS = Symbol("tabs");

export interface Persistence {
  whenLoaded: Promise<unknown>;
  /** What changes read from disk are marked with. */
  origin?: unknown;
  destroy(): Promise<void>;
}
export interface SessionHost {
  transport: Transport;
  copies?: Copies;
  persist(id: string, doc: Y.Doc): Persistence;
  save(info: DocInfo): Promise<void>;
  /** Carries changes between tabs of one browser. */
  tabs?: (id: string) => BroadcastChannel;
}

export async function openSession(record: DocInfo, host: SessionHost): Promise<Session> {
  const info = { ...record };
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  const persistence = host.persist(info.id, doc);
  await persistence.whenLoaded;
  const meta = doc.getMap<string>("meta");
  const listeners = new Set<() => void>();
  let keys: Keys | null = info.secret ? await readSecret(info.secret) : null;
  let channel: Channel | null = null;
  let status: Status = "local";
  let closed = false;
  let join = joiner();
  let outgoing: Promise<unknown> = Promise.resolve();
  let incoming: Promise<unknown> = Promise.resolve();
  let heal: ReturnType<typeof setInterval> | undefined;
  let saving: ReturnType<typeof setTimeout> | undefined;
  let copyState: CopyState = host.copies ? "unknown" : "off";
  /** Changes made here that the stored copy lacks. */
  let dirty = false;
  let copying: ReturnType<typeof setTimeout> | undefined;
  let copiedAt = 0;
  let stored: Promise<unknown> = Promise.resolve();

  const emit = () => listeners.forEach((listener) => listener());
  const setStatus = (next: Status) => {
    if (status !== next) {
      status = next;
      emit();
    }
  };
  const save = () => {
    clearTimeout(saving);
    saving = undefined;
    return host.save({ ...info });
  };
  const saveSoon = () => (saving ??= setTimeout(() => void save(), 600));

  /** Seals and sends in the order asked for. Signing happens here, so callers stay simple. */
  const send = (type: number, payload: Uint8Array) => {
    const to = channel;
    const using = keys;
    if (!to || !using) return outgoing;
    return (outgoing = outgoing.then(async () => {
      const signed = type === UPDATE || type === STOPPED;
      if (signed && !using.sign) return;
      const body = signed ? await sign(using, type, payload) : payload;
      const plain = new Uint8Array(body.length + 1);
      plain[0] = type;
      plain.set(body, 1);
      for (const frame of split(await seal(using, plain))) to.send(frame);
    }));
  };
  const setCopy = (next: CopyState) => {
    if (copyState !== next) {
      copyState = next;
      emit();
    }
  };
  const flush = () => {
    clearTimeout(copying);
    copying = undefined;
    const using = keys;
    const copies = host.copies;
    if (!dirty || !using?.write || !using.sign || !copies || copyState === "off" || !info.synced) return stored;
    dirty = false;
    copiedAt = Date.now();
    const state = Y.encodeStateAsUpdate(doc);
    return (stored = stored.then(async () => {
      // The same signed and sealed form as a message between people, so it is checked the same way.
      const body = await sign(using, UPDATE, state);
      const plain = new Uint8Array(body.length + 1);
      plain[0] = UPDATE;
      plain.set(body, 1);
      const result = await copies.put(using.room, using.write!, await seal(using, plain)).catch(() => "failed" as const);
      if (result === "failed") dirty = true;
      else setCopy(result === "saved" ? "kept" : result);
    }));
  };
  const flushSoon = () => {
    if (!keys?.write || !host.copies || copyState === "off") return;
    copying ??= setTimeout(() => void flush(), Math.max(COPY_AFTER, copiedAt + COPY_EVERY - Date.now()));
  };
  /** Brings in the stored copy: the content for a newcomer, and what others changed while you were away. */
  const fetchCopy = async () => {
    const using = keys;
    if (!using || !host.copies) return;
    const data = await host.copies.get(using.room).catch(() => null);
    if (closed || keys !== using) return;
    if (data === undefined) return setCopy("off");
    const plain = data && (await unseal(using, data));
    const update = plain?.[0] === UPDATE ? await verify(using, UPDATE, plain.subarray(1)) : null;
    if (!update) return;
    Y.applyUpdate(doc, update, REMOTE);
    setCopy("kept");
    if (!info.synced) {
      info.synced = true;
      void save();
      emit();
    }
  };

  const hello = (reply: boolean) => {
    const vector = Y.encodeStateVector(doc);
    const payload = new Uint8Array(vector.length + 1);
    payload[0] = reply ? 1 : 0;
    payload.set(vector, 1);
    void send(HELLO, payload);
  };
  const presence = (clients = [doc.clientID]) => {
    if (awareness.getLocalState()) void send(AWARENESS, encodeAwarenessUpdate(awareness, clients));
  };

  const receive = async (frame: Uint8Array) => {
    const using = keys;
    const message = join(frame);
    if (!message || !using) return;
    const plain = await unseal(using, message);
    if (!plain?.length || closed) return;
    const type = plain[0];
    const body = plain.subarray(1);
    if (type === HELLO && body.length) {
      if (using.sign && info.synced) void send(UPDATE, Y.encodeStateAsUpdate(doc, body.subarray(1)));
      if (!body[0]) {
        presence();
        hello(true);
      }
    } else if (type === UPDATE) {
      const update = await verify(using, type, body);
      if (!update) return;
      Y.applyUpdate(doc, update, REMOTE);
      if (!info.synced) {
        info.synced = true;
        void save();
        emit();
      }
      setStatus("live");
    } else if (type === AWARENESS) {
      applyAwarenessUpdate(awareness, body, REMOTE);
    } else if (type === STOPPED) {
      if ((await verify(using, type, body)) === null) return;
      // The owner ended the link. Keep the copy here, as your own.
      disconnect();
      clearTimeout(copying);
      keys = null;
      delete info.secret;
      info.role = "edit";
      await save();
      emit();
    }
  };

  const connect = () => {
    if (closed || channel || !keys) return;
    join = joiner();
    setStatus("connecting");
    channel = host.transport(keys.room, {
      open: () => {
        setStatus(info.synced ? "live" : "waiting");
        hello(false);
        presence();
      },
      data: (frame) => {
        incoming = incoming.then(() => receive(frame)).catch(() => {});
      },
      down: (refused) => {
        const others = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID);
        removeAwarenessStates(awareness, others, REMOTE);
        setStatus(refused ? "unavailable" : "offline");
      },
    });
    heal = setInterval(() => hello(true), HEAL_EVERY);
    void fetchCopy();
  };
  const disconnect = () => {
    clearInterval(heal);
    channel?.close();
    channel = null;
    removeAwarenessStates(
      awareness,
      [...awareness.getStates().keys()].filter((id) => id !== doc.clientID),
      REMOTE,
    );
    setStatus("local");
  };
  /** Says goodbye first, so others do not see a ghost for half a minute. */
  const leave = async () => {
    if (channel && awareness.getLocalState()) {
      const state = awareness.getLocalState();
      awareness.setLocalState(null);
      await send(AWARENESS, encodeAwarenessUpdate(awareness, [doc.clientID], new Map()));
      awareness.setLocalState(state);
    }
    disconnect();
  };

  const tabs = host.tabs?.(info.id);
  if (tabs) tabs.onmessage = (event: MessageEvent<Uint8Array>) => Y.applyUpdate(doc, event.data, TABS);

  doc.on("update", (update: Uint8Array, origin: unknown) => {
    // What was loaded from disk is not a change.
    if (persistence.origin && origin === persistence.origin) return;
    if (origin !== TABS) tabs?.postMessage(update);
    if (origin !== REMOTE && origin !== TABS) {
      void send(UPDATE, update);
      dirty = true;
      flushSoon();
    }
    info.updated = Date.now();
    saveSoon();
  });
  meta.observe(() => {
    const title = meta.get("title");
    if (title !== undefined && title !== info.title) {
      info.title = title;
      saveSoon();
      emit();
    }
  });
  if (meta.get("title") !== undefined) info.title = meta.get("title")!;

  awareness.on("update", ({ added, updated, removed }: Record<"added" | "updated" | "removed", number[]>, origin: unknown) => {
    const changed = [...added, ...updated, ...removed];
    if (origin !== REMOTE && changed.includes(doc.clientID)) presence();
    // Someone new: introduce yourself.
    else if (added.length) presence();
  });
  awareness.on("change", emit);

  connect();

  return {
    id: info.id,
    kind: info.kind,
    get role() {
      return info.role;
    },
    doc,
    awareness,
    info: () => ({ ...info }),
    status: () => status,
    copy: () => copyState,
    flush: async () => void (await flush()),
    ready: () => info.synced,
    people: () =>
      [...awareness.getStates()].flatMap(([id, state]): Person[] => {
        const user = state.user as { name?: unknown; color?: unknown; role?: unknown } | undefined;
        if (!user) return [];
        // Names and colors come from other people, so they are checked before they are shown.
        const name = typeof user.name === "string" ? user.name.slice(0, 40) : "Guest";
        const color = typeof user.color === "string" && /^#[\da-f]{6}$/i.test(user.color) ? user.color : "#808080";
        return [{ id, name, color, role: user.role === "view" ? "view" : "edit", self: id === doc.clientID }];
      }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setPerson: ({ name, color }) => awareness.setLocalStateField("user", { name, color, role: info.role }),
    setTitle: (title) => {
      if (info.role === "edit") meta.set("title", title.slice(0, 200));
    },
    share: async () => {
      if (!info.secret) {
        const secrets = await newSecrets();
        info.secret = secrets.edit;
        keys = await readSecret(secrets.edit);
        meta.set("title", info.title);
        await save();
        connect();
        // The link should work at once, even if this tab is closed right after copying it.
        dirty = true;
        await flush();
      }
      return info.role === "edit" ? { edit: info.secret, view: viewSecret(info.secret) } : { view: info.secret };
    },
    stopSharing: async () => {
      if (info.role !== "edit" || !info.secret) return;
      await send(STOPPED, new Uint8Array());
      await leave();
      clearTimeout(copying);
      await stored;
      if (keys?.write && copyState !== "off") await host.copies?.remove(keys.room, keys.write).catch(() => {});
      copyState = host.copies ? "unknown" : "off";
      keys = null;
      delete info.secret;
      await save();
      emit();
    },
    pause: () => void leave(),
    resume: connect,
    close: async () => {
      if (closed) return;
      await flush();
      await leave();
      closed = true;
      listeners.clear();
      tabs?.close();
      awareness.destroy();
      await save();
      await persistence.destroy();
      doc.destroy();
    },
  };
}
