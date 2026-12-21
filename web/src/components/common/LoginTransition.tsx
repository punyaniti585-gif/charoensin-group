"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { endLoginTransition, getLoginTransition, getLoginTransitionServer, subscribeLoginTransition } from "@/lib/login-transition";

/* Full-screen navy overlay with the Charoensin logo, shown after a successful
   sign-in while the app moves on to /admin or /eservice.

   The redirect itself is done by the shells as soon as the session changes; this
   overlay only covers it, so nothing about authentication is delayed. It stays at
   least MIN_MS, then fades out once the page has left /admin/login (or after
   MAX_MS at the latest, e.g. when the account has no role and stays on the form).
   CSS animations on transform / opacity only (see globals.css, `.lt-*`). */

const MIN_MS = 1000;
const MAX_MS = 5000;
const FADE_MS = 450;

export default function LoginTransition() {
  const startedAt = useSyncExternalStore(subscribeLoginTransition, getLoginTransition, getLoginTransitionServer);
  const pathname = usePathname();
  const [leaving, setLeaving] = useState(false);

  const active = startedAt > 0;
  const onLogin = pathname.startsWith("/admin/login");

  // Decide when to start fading out
  useEffect(() => {
    if (!active) return;
    const elapsed = () => Date.now() - startedAt;
    let t: number;
    if (!onLogin) t = window.setTimeout(() => setLeaving(true), Math.max(0, MIN_MS - elapsed()));
    else t = window.setTimeout(() => setLeaving(true), Math.max(0, MAX_MS - elapsed()));
    return () => window.clearTimeout(t);
  }, [active, startedAt, onLogin]);

  // Remove it once the fade-out has finished
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => {
      endLoginTransition();
      setLeaving(false);
    }, FADE_MS);
    return () => window.clearTimeout(t);
  }, [leaving]);

  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="กำลังเข้าสู่ระบบ"
      className={`lt-overlay fixed inset-0 z-[300] grid place-items-center bg-[#0B1530] ${leaving ? "lt-out" : "lt-in"}`}
    >
      <div aria-hidden className="lt-glow" />
      <div className="lt-logo relative w-[min(340px,72vw)]" style={{ aspectRatio: "1000 / 750" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/csg-vertical-white.png" alt="" width={1000} height={750} className="absolute inset-0 h-full w-full object-contain" />
        <div aria-hidden className="lt-shine-mask absolute inset-0">
          <div className="lt-shine" />
        </div>
      </div>
      <p className="lt-caption absolute bottom-[14vh] font-kanit text-sm tracking-[0.2em] text-white/60">กำลังเข้าสู่ระบบ</p>
    </div>
  );
}
