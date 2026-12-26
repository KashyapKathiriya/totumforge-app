"use client";
import { useState } from "react";

/**
 * Tells a screen reader that work started and how it ended. It stays on the page the whole time,
 * because a live region that appears together with its words is often not read at all.
 */
export function Announce({ busy, done }: { busy: boolean; done: string }) {
  const [worked, setWorked] = useState(false);
  if (busy && !worked) setWorked(true);
  return (
    <p className="sr-only" role="status">
      {busy ? "Working" : worked ? done : ""}
    </p>
  );
}
