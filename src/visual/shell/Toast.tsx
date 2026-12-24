"use client";
import { useEffect } from "react";
import { Button } from "@/visual/components/controls";
import { useStore } from "@/visual/lib/useStore";
import { toastMessage } from "@/visual/lib/ui";

export function Toast() {
  const message = useStore(toastMessage);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => toastMessage.set(null), message.undo ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [message]);
  // The region is always there, so screen readers notice when text appears in it.
  return (
    <div role="status">
      {message && (
        <div className="toast" key={message.id}>
          <p>{message.text}</p>
          {message.undo && (
            <Button
              onClick={() => {
                message.undo?.();
                toastMessage.set(null);
              }}
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
