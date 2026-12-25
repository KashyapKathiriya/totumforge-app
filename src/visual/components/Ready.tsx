"use client";
import { useEarlyInput } from "@/visual/lib/earlyInput";

/** For a page drawn on the server: tells the script in the page head that the app has started. */
export function Ready() {
  useEarlyInput();
  return null;
}
