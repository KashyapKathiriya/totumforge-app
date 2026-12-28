import { setPref } from "@/visual/lib/prefs";

/** Goes by what is on screen, because until someone chooses, the width of the window decides. */
export function toggleSidebar() {
  const width = document.querySelector<HTMLElement>(".side")?.offsetWidth;
  if (width) setPref("sidebar", width > 100 ? "rail" : "open");
}
