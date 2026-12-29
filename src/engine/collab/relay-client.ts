import type { Transport } from "./contract";

const MAX_WAIT = 30_000;
/** Close codes from the relay that mean it will not take this connection for now. */
const REFUSED = new Set([4001, 4002, 4003]);

/**
 * A WebSocket to the relay. It reconnects by itself, and when the host is about to end the connection
 * it opens the next one first, so nothing is missed.
 */
export function relayTransport(address: (room: string) => string): Transport {
  return (room, on) => {
    let current: WebSocket | null = null;
    let next: WebSocket | null = null;
    let stopped = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waiting: Uint8Array<ArrayBuffer>[] = [];

    const start = () => {
      const socket = new WebSocket(address(room));
      socket.binaryType = "arraybuffer";
      next = socket;
      socket.onopen = () => {
        const old = current;
        current = socket;
        next = null;
        tries = 0;
        for (const frame of waiting.splice(0)) socket.send(frame);
        on.open();
        old?.close();
      };
      socket.onmessage = (event) => {
        if (typeof event.data !== "string") on.data(new Uint8Array(event.data as ArrayBuffer));
        else if (event.data === "reconnect" && !next) start();
      };
      socket.onclose = (event) => {
        if (stopped || (socket !== current && socket !== next)) return;
        if (socket === next) next = null;
        if (socket === current) current = null;
        if (current || next) return;
        const refused = REFUSED.has(event.code);
        on.down(refused);
        const wait = refused ? MAX_WAIT : Math.min(MAX_WAIT, 500 * 2 ** tries++);
        timer = setTimeout(start, wait * (0.75 + Math.random() / 2));
      };
    };
    start();

    return {
      send: (frame) => {
        const copy = new Uint8Array(frame);
        if (current?.readyState === WebSocket.OPEN) current.send(copy);
        else if (waiting.length < 64) waiting.push(copy);
      },
      close: () => {
        stopped = true;
        clearTimeout(timer);
        current?.close();
        next?.close();
      },
    };
  };
}
