/*
 * Android's Back button: close what is on top first, then go back, and leave the app only from Home.
 * MainActivity.kt calls window.totumBack(); false means the app may be left.
 */
function closeTop() {
  const popover = [...document.querySelectorAll<HTMLElement>(":popover-open:not(.tooltip)")].at(-1);
  if (popover) {
    popover.hidePopover();
    return true;
  }
  const native = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
  if (native) {
    // The same as Escape: a dialog that must not be dismissed says so here.
    if (native.dispatchEvent(new Event("cancel", { cancelable: true }))) native.close();
    return true;
  }
  const dialog = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], .tools-menu.narrow')]
    .filter((element) => element.checkVisibility())
    .at(-1);
  if (!dialog) return false;
  const target = dialog.contains(document.activeElement) ? document.activeElement! : dialog;
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
  return true;
}

export function goBack() {
  if (closeTop()) return true;
  if (location.pathname === "/") return false;
  if (history.length > 1) history.back();
  else location.replace("/");
  return true;
}
