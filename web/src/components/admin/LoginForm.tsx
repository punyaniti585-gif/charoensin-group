"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2, LogIn } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import { Field, btnPrimary, inputCls } from "./ui";

/** /admin/login — email + password (Supabase Auth). There is no sign-up: accounts are created by an administrator. */
export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        const status = authError.status ?? 0;
        if (status === 400) setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
        else if (status === 429) setError("พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่");
        else setError("เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่");
        setBusy(false);
      }
      // success: AdminShell hears the auth change, checks the role and redirects
    } catch {
      setError("เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่");
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-[420px]">
      <div className="rounded-3xl border border-[#EADFC6] bg-white px-7 py-9 shadow-[0_20px_60px_-30px_rgba(17,30,70,0.35)] sm:px-9">
        <div className="text-center">
          <Image src="/img/csg-emblem.png" alt="Charoensin Group" width={64} height={64} className="mx-auto h-16 w-16 object-contain" priority />
          <h1 className="mt-4 font-kanit text-2xl font-semibold text-[#111e46]">ระบบหลังบ้าน</h1>
          <p className="mt-1 text-[15px] text-[#111e46]/60">กลุ่มบริษัทเจริญสิน · สำหรับเจ้าหน้าที่เท่านั้น</p>
          <span className="mx-auto mt-4 block h-[3px] w-14 rounded-full bg-[#D4AF37]" aria-hidden />
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <Field label="อีเมล">
            <input type="email" name="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </Field>
          <Field label="รหัสผ่าน">
            <input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </Field>

          {error && (
            <p role="alert" className="rounded-lg border border-[#EFC3BC] bg-[#FBEAE7] px-3 py-2 text-[15px] text-[#8A1F15]">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy || !email.trim() || !password} className={`${btnPrimary} w-full py-2.5`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogIn className="h-4 w-4" aria-hidden />}
            {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
          </button>
        </form>
      </div>
      <p className="mt-5 text-center text-sm text-[#111e46]/50">
        <Link href="/" className="underline decoration-[#D4AF37] underline-offset-4 hover:text-[#111e46]">
          กลับไปหน้าเว็บไซต์
        </Link>
      </p>
    </div>
  );
}
