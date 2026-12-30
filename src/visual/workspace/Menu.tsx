"use client";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useId, useRef, type MouseEvent, type ReactNode, type ToggleEvent } from "react";

/**
 * A list of actions that opens from a button. It is the browser's own popover, so Escape and a click outside
 * close it, and nothing has to be loaded for it.
 */
export function Menu({ label, className, popup, trigger, children }: { label: string; className?: string; popup?: string; trigger: ReactNode; children: ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** Under the button, pulled back inside the window. */
  const place = (event: ToggleEvent<HTMLDivElement>) => {
    const menu = list.current;
    if (event.newState !== "open" || !menu || !button.current) return;
    const from = button.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    menu.style.left = `${Math.max(8, Math.min(from.left, window.innerWidth - width - 8))}px`;
    menu.style.top = `${from.bottom + height + 12 > window.innerHeight ? Math.max(8, from.top - height - 4) : from.bottom + 4}px`;
  };
  // Choosing something closes the list.
  const close = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("a, button")) list.current?.hidePopover();
  };
  return (
    <>
      <button ref={button} type="button" className={className ?? "button ghost square"} aria-label={label} popoverTarget={id}>
        {trigger}
      </button>
      <div ref={list} id={id} popover="auto" className={popup ? `ws-menu ${popup}` : "ws-menu"} role="group" aria-label={label} onToggle={place} onClick={close}>
        {children}
      </div>
    </>
  );
}

export function MenuItem({ icon: Icon, onClick, href, children }: { icon?: LucideIcon; onClick?: (event: MouseEvent) => void; href?: string; children: ReactNode }) {
  const body = (
    <>
      {Icon && <Icon aria-hidden />}
      {children}
    </>
  );
  return href ? (
    <Link className="ws-menu-item" href={href} onClick={onClick}>
      {body}
    </Link>
  ) : (
    <button type="button" className="ws-menu-item" onClick={onClick}>
      {body}
    </button>
  );
}
