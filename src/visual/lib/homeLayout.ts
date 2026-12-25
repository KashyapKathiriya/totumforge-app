import { flushSync } from "react-dom";
import { pin } from "./library";
import { blockName, COLUMNS, fitHeight, fitWidth, HEIGHT_STEP, isTool, type Block } from "./layout";
import { prefs, setPref } from "./prefs";
import { createStore } from "./store";
import { toast } from "./ui";

/** Changes to the home page that the user makes while arranging it. */

/** Tells screen readers what a move or a new size did. */
export const layoutMessage = createStore("");
const describe = (id: string) => {
  const { w, h } = home()[placeOf(id)];
  layoutMessage.set(
    `${blockName(id)}: place ${placeOf(id) + 1} of ${home().length}, ${w} of ${COLUMNS} columns wide${h ? `, ${h} pixels high` : ""}`,
  );
};

/** A layout that is on its way to the page. The next change builds on it, however quickly it comes. */
let coming: Block[] | null = null;
const home = () => coming ?? prefs.get().home;

const calm = () => !prefs.get().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Blocks glide to their new place where the browser can do that. */
function save(next: Block[], glide = true, done?: () => void) {
  const focused = document.activeElement;
  coming = next;
  const apply = () => {
    // A quicker change may have replaced this one.
    if (coming !== next) return;
    coming = null;
    flushSync(() => setPref("home", next));
    // Moving an element in the page drops its focus.
    if (focused instanceof HTMLElement && focused.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
    done?.();
  };
  if (glide && !calm() && document.startViewTransition)
    document.startViewTransition(apply).ready.catch(() => {
      // Skipped, because another change came first. The change itself still happens.
    });
  else apply();
}

export const placeOf = (id: string) => home().findIndex((block) => block.id === id);

/** `to` counts places in the list without the moved block. */
export function moveBlock(id: string, to: number) {
  const block = home()[placeOf(id)];
  const others = home().filter((other) => other !== block);
  if (!block) return;
  save(others.toSpliced(Math.min(others.length, Math.max(0, to)), 0, block), true, () => describe(id));
}
export const moveBlockBy = (id: string, step: number) => moveBlock(id, placeOf(id) + step);
export function resizeBlock(id: string, size: { w?: number; h?: number }, glide = true) {
  save(
    home().map((block) =>
      block.id === id
        ? { ...block, ...(size.w === undefined ? {} : { w: fitWidth(size.w) }), ...(size.h === undefined ? {} : { h: fitHeight(size.h) }) }
        : block,
    ),
    glide,
    () => describe(id),
  );
}
/** `height` is what the panel measures now, for a panel that has no height of its own yet. */
export function resizeBlockBy(id: string, columns: number, steps: number, height: number) {
  const { w, h } = home()[placeOf(id)];
  resizeBlock(id, { ...(columns ? { w: w + columns } : {}), ...(steps ? { h: (h ?? height) + steps * HEIGHT_STEP } : {}) });
}
export function replaceHome(next: Block[], message: string) {
  const before = home();
  save(next);
  toast(message, () => save(before));
}
export function addBlock(id: string) {
  if (placeOf(id) >= 0) return;
  if (isTool(id)) pin(id);
  const block: Block = isTool(id) ? { id, w: COLUMNS / 2 } : { id, w: COLUMNS };
  // A new panel goes where it is seen: after the last panel that holds a tool.
  const last = home().findLastIndex((other) => other.id === "tabs" || isTool(other.id));
  save(home().toSpliced(isTool(id) ? last + 1 : home().length, 0, block));
}
export const removeBlock = (id: string) =>
  replaceHome(
    home().filter((block) => block.id !== id),
    isTool(id) && placeOf("tabs") >= 0 ? `${blockName(id)} is back in the tabs` : `${blockName(id)} removed from the page`,
  );
