import { useSyncExternalStore } from "react";
import { isMac } from "./keys";

const never = () => () => {};
/** False on the server, then the real answer. */
export const useIsMac = () => useSyncExternalStore(never, isMac, () => false);
