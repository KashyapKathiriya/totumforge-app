import { useSyncExternalStore } from "react";

const never = () => () => {};
/** False on the server and in the first render, then true. For parts that only the browser can fill in. */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
