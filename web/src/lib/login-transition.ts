/* Tiny shared store for the "signed in" logo overlay. The login form starts it;
   <LoginTransition /> (mounted once in the root layout) shows and ends it. It
   lives outside React so it survives the form unmounting and the route change. */

type Listener = () => void;

let startedAt = 0;
const listeners = new Set<Listener>();

export function startLoginTransition() {
  startedAt = Date.now();
  listeners.forEach((l) => l());
}

export function endLoginTransition() {
  startedAt = 0;
  listeners.forEach((l) => l());
}

export function subscribeLoginTransition(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** 0 when idle, otherwise the time the overlay was started (ms since epoch) */
export const getLoginTransition = () => startedAt;
export const getLoginTransitionServer = () => 0;
