/**
 * Links server instances through Vercel Queues, which needs no account or secret beyond the project's own.
 * Each instance is its own consumer group on a topic per room, and skips what it sent itself.
 * It polls quickly while frames arrive and slowly when a room is quiet.
 */
import { BufferTransport, PollingQueueClient } from "@vercel/queue";
import type { RelayBus } from "./hub";

const QUICK = 250;
const SLOW = 2000;
const ID_BYTES = 16;
type Region = ConstructorParameters<typeof PollingQueueClient>[0]["region"];

export function queueBus(region: string): RelayBus {
  const client = new PollingQueueClient({
    region: region as Region,
    transport: new BufferTransport(),
    // People on an old deployment and a new one must still reach each other.
    deploymentId: null,
  });
  const self = crypto.randomUUID().replaceAll("-", "").slice(0, ID_BYTES);
  const report = (what: string, error: unknown) => console.error(`collab bus: ${what}`, error instanceof Error ? error.message : error);

  return {
    publish(room, frame) {
      const message = Buffer.concat([Buffer.from(self), frame]);
      void client.send(`collab-${room}`, message, { retentionSeconds: 60 }).catch((error) => report("send", error));
    },
    subscribe(room, on) {
      let stopped = false;
      let timer: ReturnType<typeof setTimeout>;
      let wait = QUICK;
      const poll = async () => {
        try {
          const result = await client.receive<Buffer>(
            `collab-${room}`,
            `relay-${self}`,
            (message) => {
              if (message.subarray(0, ID_BYTES).toString() !== self) on(message.subarray(ID_BYTES));
            },
            { limit: 10 },
          );
          wait = result.ok ? QUICK : Math.min(SLOW, wait * 1.3);
        } catch (error) {
          report("receive", error);
          wait = SLOW * 5;
        }
        if (!stopped) timer = setTimeout(poll, wait);
      };
      void poll();
      return () => {
        stopped = true;
        clearTimeout(timer);
      };
    },
  };
}
