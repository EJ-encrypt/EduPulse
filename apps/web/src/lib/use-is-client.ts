import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * false during the server render and hydration, true afterwards. For parts of
 * a page that depend on browser-only things (localStorage, window size) and
 * would otherwise render differently on the server.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
