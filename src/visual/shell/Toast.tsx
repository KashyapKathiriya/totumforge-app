"use client";
import { useEffect, useState } from "react";
import { Button } from "@/visual/components/controls";
import { useStore } from "@/visual/lib/useStore";
import { toastMessage } from "@/visual/lib/ui";

export function Toast() {
  const message = useStore(toastMessage);
  // The message stays while the pointer or focus is on it.
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => {
    if (!message || held === message.id) return;
    const timer = setTimeout(() => toastMessage.set(null), message.undo ? 10_000 : 3500);
    return () => clearTimeout(timer);
  }, [message, held]);
  // The region is always there, so screen readers notice when text appears in it.
  return (
    <div role="status">
      {message && (
        <div
          className="toast"
          key={message.id}
          onPointerEnter={() => setHeld(message.id)}
          onPointerLeave={() => setHeld(null)}
          onFocus={() => setHeld(message.id)}
          onBlur={() => setHeld(null)}
        >
          <p>{message.text}</p>
          {message.undo && (
            <Button
              onClick={() => {
                // First, so that what the button does can say something of its own.
                toastMessage.set(null);
                message.undo?.();
              }}
            >
              {message.action}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
