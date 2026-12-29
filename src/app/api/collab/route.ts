import { upgradeWebSocket, getDeadline } from "@vercel/functions";
import { connection } from "next/server";
import { createHub, isRoom, LIMITS, queueBus } from "@/bridge/collab-server";

/** The longest a connection lasts. The browser opens the next one shortly before. */
export const maxDuration = 300;

let hub: ReturnType<typeof createHub> | null = null;
const relay = () => (hub ??= createHub({ bus: process.env.VERCEL_REGION ? queueBus(process.env.VERCEL_REGION) : undefined }));

export async function GET(request: Request) {
  await connection();
  // A switch to turn sharing off, if it ever uses up the hosting allowance.
  if (process.env.COLLAB_DISABLED) return new Response("Sharing is turned off", { status: 503 });
  const room = new URL(request.url).searchParams.get("room");
  const origin = request.headers.get("origin");
  // Only this site's own pages may connect.
  if (!origin || new URL(origin).host !== request.headers.get("host")) return new Response("Forbidden", { status: 403 });
  if (!isRoom(room)) return new Response("Bad room", { status: 400 });

  return upgradeWebSocket(
    (ws) => {
      // Temporary: proves that instances can reach each other from inside a connection. Removed straight after.
      if (new URL(request.url).searchParams.get("check") === "f699f40f93680a2e043d39d7") {
        setTimeout(async () => {
          try {
            const bus = queueBus(process.env.VERCEL_REGION!);
            const other = queueBus(process.env.VERCEL_REGION!);
            const started = Date.now();
            const stop = bus.subscribe(room, () => (ws.send(`ok ${Date.now() - started}`), stop()));
            const errors: string[] = [];
            console.error = (...parts: unknown[]) => errors.push(parts.join(" "));
            setTimeout(() => other.publish(room, Uint8Array.of(1)), 500);
            setTimeout(() => (ws.send(`errors ${errors.slice(0, 3).join(" ; ") || "none"}`), stop()), 8000);
          } catch (error) {
            ws.send(`threw ${error instanceof Error ? error.message : error}`);
          }
        }, 1000);
        return;
      }
      const member = relay().accept(room, {
        send: (data) => ws.readyState === ws.OPEN && ws.send(data),
        close: (code, reason) => ws.close(code, reason),
      });
      if (!member) return;
      const left = (getDeadline()?.getTime() ?? Date.now() + maxDuration * 1000) - Date.now();
      const warn = setTimeout(() => ws.send("reconnect"), Math.max(1000, left - 20_000));
      ws.on("message", (data: Buffer, binary: boolean) => binary && member.message(data));
      ws.on("close", () => {
        clearTimeout(warn);
        member.closed();
      });
    },
    { maxPayload: LIMITS.frameBytes },
  );
}
