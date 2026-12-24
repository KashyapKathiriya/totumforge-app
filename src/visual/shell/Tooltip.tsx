"use client";
import { useEffect, useRef, useState } from "react";

const DELAY = 400;

/** One tooltip for the whole app. Any element with a data-tip attribute gets it. */
export function Tooltip() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const tip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let tabbed = false;
    const hide = () => {
      clearTimeout(timer);
      setTarget(null);
    };
    const find = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null);
    const onPointerOver = (event: PointerEvent) => {
      hide();
      const element = event.pointerType === "mouse" ? find(event) : null;
      if (element) timer = setTimeout(() => element.isConnected && setTarget(element), DELAY);
    };
    const onFocus = (event: FocusEvent) => {
      hide();
      const element = find(event);
      if (tabbed && element?.matches(":focus-visible")) setTarget(element);
    };
    const onKey = (event: KeyboardEvent) => {
      tabbed = event.key === "Tab";
      if (event.key === "Escape") hide();
    };
    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", onKey, true);
    return () => {
      hide();
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", onKey, true);
    };
  }, []);

  useEffect(() => {
    const element = tip.current;
    if (!element || !target) return;
    // The browser's popover layer sits above open dialogs.
    element.showPopover();
    const box = target.getBoundingClientRect();
    const beside = target.classList.contains("nav-item");
    const left = beside ? box.right + 8 : box.left + box.width / 2 - element.offsetWidth / 2;
    const below = box.bottom + 34 <= window.innerHeight;
    element.style.left = `${Math.max(8, Math.min(window.innerWidth - element.offsetWidth - 8, left))}px`;
    element.style.top = `${beside ? box.top + box.height / 2 - 13 : below ? box.bottom + 6 : box.top - 32}px`;
  }, [target]);

  // The side rail only needs tooltips while its names are hidden.
  if (!target?.dataset.tip || (target.classList.contains("nav-item") && target.offsetWidth > 100)) return null;
  return (
    <div className="tooltip" role="tooltip" ref={tip} key={target.dataset.tip} popover="manual">
      {target.dataset.tip}
    </div>
  );
}
