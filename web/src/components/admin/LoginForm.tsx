"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, Eye, EyeOff, Loader2, Lock, LogIn, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import { loginSchema } from "@/lib/admin/schemas";
import { startLoginTransition } from "@/lib/login-transition";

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
const EMAIL_KEY = "csg-login-email"; // only the address, and only if "remember" is ticked — never the password
const fieldCls = "w-full rounded-xl border border-[#DCDCE6] bg-white px-3.5 py-3 text-[15px] text-[#0F172A] outline-none transition-[border-color,box-shadow] placeholder:text-[#0F172A]/35 hover:border-[#5E5AA6]/50 focus:border-[#5E5AA6] focus:ring-4 focus:ring-[#5E5AA6]/15 disabled:cursor-not-allowed disabled:bg-[#F4F4F8]";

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

function readSavedEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

function readTarget(): "admin" | "eservice" {
  try {
    return (new URLSearchParams(window.location.search).get("next") ?? "").startsWith("/eservice") ? "eservice" : "admin";
  } catch {
    return "admin";
  }
}

export default function LoginForm() {
  // The form only renders after the session check (never server-rendered), so reading the browser here is safe
  const [savedEmail] = useState(readSavedEmail);
  const [email, setEmail] = useState(savedEmail);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guard, setGuard] = useState<Guard>(readGuard);
  const [now, setNow] = useState(() => Date.now());
  const [idleNotice] = useState(wasIdleSignOut);
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(savedEmail !== "");
  const [forgot, setForgot] = useState(false);
  // Where the person is heading (/admin/login/?next=…) picks the title
  const [target] = useState<"admin" | "eservice">(readTarget);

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
        try {
          if (remember) localStorage.setItem(EMAIL_KEY, parsed.data.email);
          else localStorage.removeItem(EMAIL_KEY);
        } catch {}
        startLoginTransition(); // logo overlay; the shell redirects behind it
        return;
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

  const eservice = target === "eservice";

  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-white lg:grid-cols-2 lg:grid-rows-1">
      {/* ---------------- Left: team photo on a warm panel ---------------- */}
      <aside className="p-3 sm:p-4 lg:p-6">
        <div className="relative isolate h-[200px] overflow-hidden rounded-2xl bg-[#FFE4CC] sm:h-[260px] lg:h-full lg:min-h-[560px]">
          <div aria-hidden className="lg-glow lg-glow-a absolute -left-16 -top-16 h-72 w-72 rounded-full" />
          <div aria-hidden className="lg-glow lg-glow-b absolute -bottom-24 -right-10 h-80 w-80 rounded-full" />
          <Link href="/" aria-label="กลับไปหน้าเว็บไซต์" className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full bg-white/70 py-1.5 pl-2 pr-3.5 text-[13px] font-medium text-[#0F172A]/80 shadow-sm transition-transform duration-300 hover:-translate-y-0.5 lg:left-6 lg:top-6">
            <Image src="/img/csg-emblem.png" alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" />
            Charoensin Group
          </Link>
          <div className="lg-photo absolute inset-x-0 bottom-0 top-12 lg:top-24">
            <Image src="/img/careers/team-cheer.webp" alt="ทีมงานกลุ่มบริษัทเจริญสิน" fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain object-bottom" />
          </div>
          <div className="lg-badge lg-badge-a absolute right-4 top-16 z-10 hidden items-center gap-2 rounded-2xl bg-white/80 px-3 py-2 text-[13px] font-medium text-[#0F172A] shadow-[0_10px_30px_-12px_rgba(120,70,20,0.35)] sm:flex lg:right-8 lg:top-28">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E8E6F7] text-[#5E5AA6]"><CalendarCheck className="h-4 w-4" aria-hidden /></span>
            ลา · อนุมัติ · ข้อมูลพนักงาน
          </div>
          <div className="lg-badge lg-badge-b absolute bottom-24 left-4 z-10 hidden items-center gap-2 rounded-2xl bg-white/80 px-3 py-2 text-[13px] font-medium text-[#0F172A] shadow-[0_10px_30px_-12px_rgba(120,70,20,0.35)] lg:flex lg:left-8">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#DDF3E6] text-[#2F7D55]"><ShieldCheck className="h-4 w-4" aria-hidden /></span>
            ปลอดภัยด้วยสิทธิ์ตามหน้าที่
          </div>
        </div>
      </aside>

      {/* ---------------- Right: the form ---------------- */}
      <main className="relative isolate flex items-start justify-center overflow-hidden px-6 pb-10 pt-8 sm:px-10 lg:items-center lg:py-10">
        <div aria-hidden className="lg-pastel pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-2/5" />
        <div className="w-full max-w-[380px]">
          <h1 className="lg-rise text-center text-[26px] font-semibold leading-snug tracking-tight text-[#3B3B45]" style={{ animationDelay: "0.05s", fontFamily: "var(--nf-inter), system-ui, sans-serif" }}>
            Charoensin Group
            <span className="block">{eservice ? "e-Service" : "ระบบหลังบ้าน"}</span>
          </h1>
          <p className="lg-rise mt-1 text-center text-sm text-[#0F172A]/50" style={{ animationDelay: "0.12s" }}>
            {eservice ? "เข้าสู่ระบบด้วยบัญชีพนักงาน" : "สำหรับเจ้าหน้าที่ที่ได้รับสิทธิ์"}
          </p>

          {idleNotice && !error && !locked && (
            <p role="status" className="mt-6 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-3 py-2 text-[15px] text-[#6B500C]">
              ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งาน กรุณาเข้าสู่ระบบอีกครั้ง
            </p>
          )}

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <div className="lg-rise" style={{ animationDelay: "0.18s" }}>
              <label htmlFor="login-email" className="mb-1.5 block text-sm text-[#0F172A]/60">อีเมล</label>
              <input id="login-email" type="email" name="email" autoComplete="username" required maxLength={254} disabled={locked} value={email} onChange={(e) => setEmail(e.target.value)} className={fieldCls} />
            </div>
            <div className="lg-rise" style={{ animationDelay: "0.24s" }}>
              <label htmlFor="login-password" className="mb-1.5 block text-sm text-[#0F172A]/60">รหัสผ่าน</label>
              <div className="relative">
                <input id="login-password" type={showPw ? "text" : "password"} name="password" autoComplete="current-password" required maxLength={200} disabled={locked} value={password} onChange={(e) => setPassword(e.target.value)} className={`${fieldCls} pr-11`} />
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"} aria-pressed={showPw} className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-[#0F172A]/45 transition-colors hover:bg-[#5E5AA6]/10 hover:text-[#5E5AA6] focus-visible:outline-2 focus-visible:outline-[#5E5AA6]">
                  {showPw ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
                </button>
              </div>
            </div>

            <div className="lg-rise flex items-center justify-between text-[13px] text-[#0F172A]/55" style={{ animationDelay: "0.3s" }}>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 cursor-pointer accent-[#5E5AA6]" />
                จำอีเมลไว้ในเครื่องนี้
              </label>
              <button type="button" onClick={() => setForgot((v) => !v)} aria-expanded={forgot} className="rounded underline-offset-4 transition-colors hover:text-[#5E5AA6] hover:underline focus-visible:outline-2 focus-visible:outline-[#5E5AA6]">
                ลืมรหัสผ่าน
              </button>
            </div>

            {forgot && (
              <p role="status" className="admin-pop rounded-xl bg-[#F1F0FA] px-3 py-2 text-[14px] leading-relaxed text-[#3F3C7A]">
                ติดต่อผู้ดูแลระบบเพื่อรีเซ็ตรหัสผ่านของคุณ บัญชีทั้งหมดสร้างและจัดการโดยผู้ดูแลระบบ
              </p>
            )}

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
                <p role="alert" className="lg-shake rounded-xl border border-[#EFC3BC] bg-[#FBEAE7] px-3 py-2 text-[15px] text-[#8A1F15]">
                  {error}
                  {remaining !== null && error === GENERIC_ERROR && <span className="block text-[13px] opacity-80">เหลืออีก {remaining} ครั้งก่อนระบบล็อกชั่วคราว</span>}
                </p>
              )
            )}

            <div className="lg-rise" style={{ animationDelay: "0.36s" }}>
              <button
                type="submit"
                disabled={busy || locked || !email.trim() || !password}
                className="lg-submit inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5E5AA6] px-4 py-3 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(94,90,166,0.8)] transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[#524F98] hover:shadow-[0_16px_28px_-12px_rgba(94,90,166,0.85)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E5AA6] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none disabled:hover:translate-y-0"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogIn className="h-4 w-4" aria-hidden />}
                {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
              </button>
            </div>
          </form>

          <p className="lg-rise mt-7 text-center text-sm text-[#0F172A]/45" style={{ animationDelay: "0.42s" }}>
            <Link href="/" className="underline decoration-[#5E5AA6]/50 underline-offset-4 transition-colors hover:text-[#5E5AA6]">
              กลับไปหน้าเว็บไซต์
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
