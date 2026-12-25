import { ToolError } from "../../core/contract";

export function frameDelay(own: string | undefined, fallback: number, file: number): number {
  const text = own?.trim();
  if (!text) return fallback;
  const value = Number(text.replace(/\s*ms$/i, ""));
  if (!Number.isFinite(value) || value < 20 || value > 60_000)
    throw new ToolError("invalid_input", `“${text.slice(0, 20)}” is not a frame time.`, { fix: "Type milliseconds from 20 to 60000.", file });
  return value;
}

export function frameOrder(count: number, order: string): number[] {
  const forward = Array.from({ length: count }, (_, i) => i);
  if (order === "reverse") return forward.reverse();
  // Back and forth shows the two ends only once in each round.
  if (order === "bounce") return [...forward, ...forward.slice(1, -1).reverse()];
  return forward;
}

export const playCount = (loop: string, times: number) => (loop === "forever" ? 0 : loop === "once" ? 1 : times);
