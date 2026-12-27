"use client";
import { useLayoutEffect, useRef, type ComponentProps } from "react";

/** The browser's own dialog. It traps focus, closes on Escape and gives focus back. Mount it to open it. */
export function Dialog({ onClose, children, ...props }: ComponentProps<"dialog"> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Closing before the element leaves the page is what gives focus back.
  useLayoutEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      // Escape reaches the page as "cancel". The parent decides, so React stays in charge of what is open.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      {...props}
    >
      {children}
    </dialog>
  );
}
