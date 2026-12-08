import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false in the static HTML and during hydration, true once on the client.
 * Use it to gate browser-only output (portals, scroll effects) instead of a
 * `useEffect(() => setMounted(true), [])` state flip.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
