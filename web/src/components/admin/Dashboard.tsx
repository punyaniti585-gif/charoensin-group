"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, Inbox, ShieldAlert, UserPlus } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import { APPLICATION_STATUSES, ROLE_LABEL, formatDateTime, statusOf, type JobApplicationRow } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner, useLoad } from "./ui";

type Recent = Pick<JobApplicationRow, "id" | "application_no" | "full_name" | "position_title" | "status" | "created_at">;

interface Summary {
  newApplications: number;
  openPositions: number;
  newContacts: number;
  /** null = this role may not read complaints */
  newComplaints: number | null;
  recent: Recent[];
}

/** /admin — summary numbers. Each count is a HEAD request; RLS decides what the role may count. */
export default function Dashboard() {
  const { email, role, isAdmin } = useAdmin();

  const load = useCallback(async (): Promise<Summary> => {
    const supabase = getSupabase();
    const count = async (table: string, column: string, value: string | boolean) => {
      const { count: n, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq(column, value);
      if (error) throw error;
      return n ?? 0;
    };
    const [newApplications, openPositions, newContacts, newComplaints, recent] = await Promise.all([
      count("job_applications", "status", "new"),
      count("job_positions", "published", true),
      count("contact_submissions", "status", "new"),
      isAdmin ? count("complaint_submissions", "status", "new") : Promise.resolve(null),
      supabase
        .from("job_applications")
        .select("id, application_no, full_name, position_title, status, created_at")
        .order("created_at", { ascending: false })
        .limit(5)
        .then(({ data, error }) => {
          if (error) throw error;
          return (data ?? []) as Recent[];
        }),
    ]);
    return { newApplications, openPositions, newContacts, newComplaints, recent };
  }, [isAdmin]);

  const { data, error, loading, reload } = useLoad(load);

  const stats = [
    { label: "ผู้สมัครใหม่", value: data?.newApplications, hint: "ใบสมัครที่ยังไม่ได้ดำเนินการ", href: "/admin/careers/", icon: UserPlus },
    { label: "ตำแหน่งที่เปิดรับ", value: data?.openPositions, hint: "แสดงอยู่บนหน้าร่วมงานกับเรา", href: "/admin/careers/?tab=positions", icon: Briefcase },
    { label: "ข้อความที่ยังไม่ได้อ่าน", value: data?.newContacts, hint: "ข้อความติดต่อทั่วไปสถานะ “ใหม่”", href: "/admin/inbox/", icon: Inbox },
    ...(isAdmin
      ? [{ label: "เรื่องร้องเรียนใหม่", value: data?.newComplaints ?? undefined, hint: "เห็นเฉพาะผู้ดูแลระบบ", href: "/admin/inbox/?tab=complaints", icon: ShieldAlert }]
      : []),
  ];

  return (
    <>
      <PageHeader title="ภาพรวม" description={`สวัสดี ${email} — เข้าใช้งานในฐานะ${ROLE_LABEL[role]}`} />

      {error && (
        <div className="mb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        {stats.map(({ label, value, hint, href, icon: Icon }) => (
          <Link key={label} href={href} className="group rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]">
            <Card className="h-full p-5 transition group-hover:border-[#D4AF37] group-hover:shadow-md">
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FBF1CF] text-[#8A6A14]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <ArrowRight className="h-4 w-4 text-[#111e46]/30 transition group-hover:translate-x-0.5 group-hover:text-[#B08D1E]" aria-hidden />
              </div>
              <p className="mt-4 font-garamond text-[44px] font-medium leading-none text-[#111e46]">{loading ? "…" : (value ?? "—")}</p>
              <p className="mt-2 font-kanit text-[17px] text-[#111e46]">{label}</p>
              <p className="text-sm text-[#111e46]/55">{hint}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <div className="flex items-center justify-between border-b border-[#EADFC6] px-5 py-4">
          <h2 className="font-kanit text-lg font-semibold">ใบสมัครล่าสุด</h2>
          <Link href="/admin/careers/" className="text-sm text-[#8A6A14] underline-offset-4 hover:underline">
            ดูทั้งหมด
          </Link>
        </div>
        {loading ? (
          <Spinner />
        ) : !data || data.recent.length === 0 ? (
          <EmptyState title="ยังไม่มีใบสมัคร" hint="ใบสมัครจากหน้าร่วมงานกับเราจะแสดงที่นี่" />
        ) : (
          <ul className="divide-y divide-[#F1E9D6]">
            {data.recent.map((r) => {
              const s = statusOf(APPLICATION_STATUSES, r.status);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[#111e46]">{r.full_name}</p>
                    <p className="truncate text-sm text-[#111e46]/55">
                      {r.position_title} · {r.application_no}
                    </p>
                  </div>
                  <span className="text-sm text-[#111e46]/55">{formatDateTime(r.created_at)}</span>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
