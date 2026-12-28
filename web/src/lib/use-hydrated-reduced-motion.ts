import { useReducedMotion } from "framer-motion";
import { useMounted } from "./use-mounted";

/**
 * `useReducedMotion()` that is false in the static HTML and during hydration,
 * then the real setting. Framer's hook is already true while hydrating, so
 * use this one wherever the setting decides which elements, text or classes
 * are rendered (React error #418). Animation props can keep Framer's hook:
 * `initial` is only read on the first render.
 */
export function useHydratedReducedMotion(): boolean {
  const reduce = useReducedMotion();
  const mounted = useMounted();
  return mounted && !!reduce;
}
