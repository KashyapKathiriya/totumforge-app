/**
 * The relay: passes sealed frames between the people in a room. It cannot read them.
 * It imports nothing, so Node can run this file as it is.
 */
export interface RelaySocket {
  send(data: Uint8Array | string): void;
  close(code: number, reason: string): void;
}
/** Links several server instances, when one room's people are spread over them. */
export interface RelayBus {
  publish(room: string, frame: Uint8Array): void;
  /** Frames published by other instances. Returns a function that stops listening. */
  subscribe(room: string, on: (frame: Uint8Array) => void): () => void;
}
export interface Limits {
  people: number;
  frameBytes: number;
  /** Bytes a connection may send at once, and how fast that allowance comes back. */
  burstBytes: number;
  bytesPerSecond: number;
  burstFrames: number;
  framesPerSecond: number;
}
export const LIMITS: Limits = {
  people: 20,
  frameBytes: 160_000,
  burstBytes: 30_000_000,
  bytesPerSecond: 200_000,
  burstFrames: 600,
  framesPerSecond: 60,
};
export const isRoom = (room: unknown): room is string => typeof room === "string" && /^[0-9a-f]{32}$/.test(room);

export function createHub({ bus, limits = LIMITS }: { bus?: RelayBus; limits?: Limits } = {}) {
  const rooms = new Map<string, { members: Set<RelaySocket>; stop?: () => void }>();

  return {
    /** Takes a new connection. Null when it was turned away. */
    accept(room: string, socket: RelaySocket) {
      let entry = rooms.get(room);
      if (!entry) {
        const members = new Set<RelaySocket>();
        rooms.set(room, (entry = { members }));
        entry.stop = bus?.subscribe(room, (frame) => members.forEach((member) => member.send(frame)));
      }
      const { members } = entry;
      if (members.size >= limits.people) {
        socket.close(4001, "room full");
        return null;
      }
      members.add(socket);
      let bytes = limits.burstBytes;
      let frames = limits.burstFrames;
      let last = Date.now();
      return {
        message(frame: Uint8Array) {
          const now = Date.now();
          const seconds = (now - last) / 1000;
          last = now;
          bytes = Math.min(limits.burstBytes, bytes + seconds * limits.bytesPerSecond) - frame.length;
          frames = Math.min(limits.burstFrames, frames + seconds * limits.framesPerSecond) - 1;
          if (frame.length > limits.frameBytes || bytes < 0 || frames < 0) return socket.close(4002, "too much");
          for (const member of members) if (member !== socket) member.send(frame);
          bus?.publish(room, frame);
        },
        closed() {
          members.delete(socket);
          if (!members.size && rooms.get(room)?.members === members) {
            entry.stop?.();
            rooms.delete(room);
          }
        },
      };
    },
    rooms: () => rooms.size,
  };
}
