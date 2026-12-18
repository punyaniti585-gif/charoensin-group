/* ==========================================================================
   Cloudflare Turnstile — "is this a person?" for the public forms
   --------------------------------------------------------------------------
   Enabled only when the site is built with NEXT_PUBLIC_TURNSTILE_SITE_KEY.
   The token made here proves nothing in the browser: it is sent with the
   form to the Edge Function `submit`, which verifies it with Cloudflare
   (supabase/functions/submit). See docs/security-phase3-setup.md.

   No widget sits in the forms. A token is asked for at the moment of
   sending: most visitors see nothing; when Cloudflare wants a click, its
   small box appears at the bottom of the screen, above any open drawer.
   The script is loaded on first use, so pages that never send a form never
   contact Cloudflare.
   ========================================================================== */

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Long enough for someone to notice the box and click it */
const TOKEN_TIMEOUT_MS = 90_000;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      appearance?: "always" | "execute" | "interaction-only";
      callback: (token: string) => void;
      "error-callback"?: () => void;
      "timeout-callback"?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptRequest: Promise<TurnstileApi | null> | null = null;

function loadScript(): Promise<TurnstileApi | null> {
  scriptRequest ??= new Promise((resolve) => {
    if (window.turnstile) return resolve(window.turnstile);
    const el = document.createElement("script");
    el.src = SCRIPT_SRC;
    el.async = true;
    el.onload = () => resolve(window.turnstile ?? null);
    el.onerror = () => {
      scriptRequest = null; // blocked or offline: try again on the next send
      resolve(null);
    };
    document.head.appendChild(el);
  });
  return scriptRequest;
}

/** A fresh one-time token, or null (script blocked, challenge failed, or nobody answered in time) */
export async function getTurnstileToken(): Promise<string | null> {
  if (!TURNSTILE_SITE_KEY || typeof window === "undefined") return null;
  const api = await loadScript();
  if (!api) return null;

  return new Promise((resolve) => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;max-width:calc(100vw - 16px)";
    document.body.appendChild(box);

    let widgetId = "";
    let settled = false;
    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        if (widgetId) api.remove(widgetId);
      } catch {}
      box.remove();
      resolve(token);
    };
    const timer = window.setTimeout(() => finish(null), TOKEN_TIMEOUT_MS);

    try {
      widgetId = api.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: "interaction-only",
        callback: (token) => finish(token),
        "error-callback": () => finish(null),
        "timeout-callback": () => finish(null),
      });
    } catch {
      finish(null);
    }
  });
}
