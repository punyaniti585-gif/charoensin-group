"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2, Lock, LogIn } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import { loginSchema } from "@/lib/admin/schemas";
import { Field, btnPrimary, inputCls } from "./ui";

/* /admin/login — email + password (Supabase Auth). No sign-up: accounts are
   created by an administrator.

   • One neutral message for every rejected sign-in, so the form never reveals
     whether an email address has an account (user enumeration).
   • After 5 failed attempts the form locks for 5 minutes. This lock lives in
     this browser (localStorage) — it slows down someone at this keyboard, and
     is easy to clear. The limit that cannot be bypassed is Supabase Auth's
     own server-side rate limiting (Authentication → Rate Limits). */

const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60_000;
const GUARD_KEY = "csg-admin-login-guard";
const IDLE_FLAG = "csg-admin-idle";
const GENERIC_ERROR = "อีเมลหรือรหัสผ่านไม่ถูกต้อง";

interface Guard {
  fails: number;
  until: number;
}

function readGuard(): Guard {
  try {
    const raw = JSON.parse(localStorage.getItem(GUARD_KEY) ?? "null") as Partial<Guard> | null;
    return { fails: Number(raw?.fails) || 0, until: Number(raw?.until) || 0 };
  } catch {
    return { fails: 0, until: 0 };
  }
}

function writeGuard(guard: Guard | null) {
  try {
    if (guard) localStorage.setItem(GUARD_KEY, JSON.stringify(guard));
    else localStorage.removeItem(GUARD_KEY);
  } catch {}
}

function wasIdleSignOut(): boolean {
  try {
    const hit = sessionStorage.getItem(IDLE_FLAG) === "1";
    sessionStorage.removeItem(IDLE_FLAG);
    return hit;
  } catch {
    return false;
  }
}

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guard, setGuard] = useState<Guard>(readGuard);
  const [now, setNow] = useState(() => Date.now());
  const [idleNotice] = useState(wasIdleSignOut);

  const lockedFor = Math.max(0, guard.until - now);
  const locked = lockedFor > 0;

  // Count the lock down
  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [locked]);

  const registerFailure = () => {
    const current = readGuard();
    const fails = current.fails + 1;
    const next: Guard = fails >= MAX_ATTEMPTS ? { fails: 0, until: Date.now() + LOCK_MS } : { fails, until: 0 };
    writeGuard(next);
    setGuard(next);
    setNow(Date.now());
    setPassword("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || readGuard().until > Date.now()) return;
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      // A malformed address can never sign in — same neutral message, no request sent
      setError(GENERIC_ERROR);
      return;
    }

    setBusy(true);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword(parsed.data);
      if (!authError) {
        writeGuard(null);
        return; // AdminShell hears the auth change, checks the role and redirects
      }
      const status = authError.status ?? 0;
      if (status === 429) setError("พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่");
      else if (status >= 400 && status < 500) {
        registerFailure();
        setError(GENERIC_ERROR);
      } else setError("เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่");
    } catch {
      setError("เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่");
    }
    setBusy(false);
  };

  const minutes = Math.floor(lockedFor / 60_000);
  const seconds = String(Math.ceil((lockedFor % 60_000) / 1000) % 60).padStart(2, "0");
  const remaining = !locked && guard.fails > 0 ? MAX_ATTEMPTS - guard.fails : null;

  return (
    <div className="w-full max-w-[420px]">
      <div className="rounded-3xl border border-[#D4AF37]/25 bg-white px-7 py-9 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.45)] sm:px-9">
        <div className="text-center">
          <Image src="/img/csg-emblem.png" alt="Charoensin Group" width={64} height={64} className="mx-auto h-16 w-16 object-contain" priority />
          <h1 className="mt-4 font-kanit text-2xl font-semibold text-[#0F172A]">ระบบหลังบ้าน</h1>
          <p className="mt-1 text-[15px] text-[#0F172A]/60">กลุ่มบริษัทเจริญสิน · สำหรับเจ้าหน้าที่เท่านั้น</p>
          <span className="mx-auto mt-4 block h-[2px] w-14 rounded-full bg-[#D4AF37]" aria-hidden />
        </div>

        {idleNotice && !error && !locked && (
          <p role="status" className="mt-6 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-3 py-2 text-[15px] text-[#6B500C]">
            ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งาน กรุณาเข้าสู่ระบบอีกครั้ง
          </p>
        )}

        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <Field label="อีเมล">
            <input type="email" name="email" autoComplete="username" required maxLength={254} disabled={locked} value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </Field>
          <Field label="รหัสผ่าน">
            <input type="password" name="password" autoComplete="current-password" required maxLength={200} disabled={locked} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </Field>

          {locked ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-[#EFC3BC] bg-[#FBEAE7] px-3 py-2 text-[15px] text-[#8A1F15]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                กรอกข้อมูลไม่ถูกต้องครบ {MAX_ATTEMPTS} ครั้ง ระบบล็อกชั่วคราว ลองใหม่ได้ในอีก{" "}
                <strong className="font-garamond text-[17px] tabular-nums">
                  {minutes}:{seconds}
                </strong>{" "}
                นาที
              </span>
            </p>
          ) : (
            error && (
              <p role="alert" className="rounded-xl border border-[#EFC3BC] bg-[#FBEAE7] px-3 py-2 text-[15px] text-[#8A1F15]">
                {error}
                {remaining !== null && error === GENERIC_ERROR && <span className="block text-[13px] opacity-80">เหลืออีก {remaining} ครั้งก่อนระบบล็อกชั่วคราว</span>}
              </p>
            )
          )}

          <button type="submit" disabled={busy || locked || !email.trim() || !password} className={`${btnPrimary} w-full py-2.5`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogIn className="h-4 w-4" aria-hidden />}
            {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
          </button>
        </form>
      </div>
      <p className="mt-5 text-center text-sm text-[#0F172A]/50">
        <Link href="/" className="underline decoration-[#D4AF37] underline-offset-4 hover:text-[#0F172A]">
          กลับไปหน้าเว็บไซต์
        </Link>
      </p>
    </div>
  );
}
