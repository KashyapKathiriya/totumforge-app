import { useSyncExternalStore } from "react";
import { isDark, prefs } from "./prefs";

const subscribe = (listener: () => void) => {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  system.addEventListener("change", listener);
  const stop = prefs.subscribe(listener);
  return () => {
    system.removeEventListener("change", listener);
    stop();
  };
};
export const useIsDark = () =>
  useSyncExternalStore(
    subscribe,
    () => isDark(prefs.get().theme),
    () => false,
  );
