"use client";

import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, CalendarDays, Inbox, Newspaper, ShieldAlert, UserPlus } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import {
  APPLICATION_STATUSES,
  CONTACT_SUBJECT_LABEL,
  ROLE_LABEL,
  SUBMISSION_STATUSES,
  formatDateTime,
  statusOf,
  type ContactRow,
  type JobApplicationRow,
} from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Skeleton, useLoad } from "./ui";

type RecentApplication = Pick<JobApplicationRow, "id" | "application_no" | "full_name" | "position_title" | "status" | "created_at">;
type RecentContact = Pick<ContactRow, "id" | "ticket_no" | "full_name" | "subject" | "status" | "created_at">;

interface Summary {
  /** null = this role may not read that part (the query is not even sent) */
  newApplications: number | null;
  openPositions: number | null;
  newContacts: number | null;
  newComplaints: number | null;
  publishedNews: number | null;
  publishedNotices: number | null;
  applications: RecentApplication[];
  contacts: RecentContact[];
}

/** /admin — summary numbers and latest activity. Counts are HEAD requests; RLS decides what the role may count. */
export default function Dashboard() {
  const { email, role, isAdmin, can } = useAdmin();
  const hr = can("applications");
  const inbox = can("inbox");
  const content = can("news");

  const load = useCallback(async (): Promise<Summary> => {
    const supabase = getSupabase();
    const count = async (table: string, column: string, value: string | boolean) => {
      const { count: n, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq(column, value);
      if (error) throw error;
      return n ?? 0;
    };
    const latest = async <T,>(table: string, columns: string) => {
      const { data, error } = await supabase.from(table).select(columns).order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return (data ?? []) as T[];
    };
    const none = Promise.resolve(null);
    const [newApplications, openPositions, newContacts, newComplaints, publishedNews, publishedNotices, applications, contacts] = await Promise.all([
      hr ? count("job_applications", "status", "new") : none,
      hr ? count("job_positions", "published", true) : none,
      inbox ? count("contact_submissions", "status", "new") : none,
      isAdmin ? count("complaint_submissions", "status", "new") : none,
      content ? count("news_articles", "published", true) : none,
      content ? count("calendar_announcements", "published", true) : none,
      hr ? latest<RecentApplication>("job_applications", "id, application_no, full_name, position_title, status, created_at") : Promise.resolve([]),
      inbox ? latest<RecentContact>("contact_submissions", "id, ticket_no, full_name, subject, status, created_at") : Promise.resolve([]),
    ]);
    return { newApplications, openPositions, newContacts, newComplaints, publishedNews, publishedNotices, applications, contacts };
  }, [hr, inbox, content, isAdmin]);

  const { data, error, loading, reload } = useLoad(load);

  // Each role sees the numbers of its own department only
  const stats = [
    ...(hr
      ? [
          { label: "ผู้สมัครใหม่", value: data?.newApplications, hint: "ใบสมัครที่ยังไม่ได้ดำเนินการ", href: "/admin/careers/", icon: UserPlus },
          { label: "ตำแหน่งที่เปิดรับ", value: data?.openPositions, hint: "แสดงอยู่บนหน้าร่วมงานกับเรา", href: "/admin/careers/positions/", icon: Briefcase },
        ]
      : []),
    ...(content
      ? [
          { label: "ข่าวที่เผยแพร่", value: data?.publishedNews, hint: "แสดงอยู่บนหน้าข่าวสารและกิจกรรม", href: "/admin/news/", icon: Newspaper },
          { label: "ประกาศบนปฏิทิน", value: data?.publishedNotices, hint: "ประกาศที่เผยแพร่อยู่", href: "/admin/calendar/", icon: CalendarDays },
        ]
      : []),
    ...(inbox ? [{ label: "ข้อความที่ยังไม่ได้อ่าน", value: data?.newContacts, hint: "ข้อความติดต่อทั่วไปสถานะ “ใหม่”", href: "/admin/inbox/", icon: Inbox }] : []),
    ...(isAdmin ? [{ label: "เรื่องร้องเรียนใหม่", value: data?.newComplaints, hint: "เห็นเฉพาะผู้ดูแลระบบสูงสุด", href: "/admin/inbox/?tab=complaints", icon: ShieldAlert }] : []),
  ];

  return (
    <>
      <PageHeader title="ภาพรวม" description={`สวัสดี ${email} — เข้าใช้งานในฐานะ${ROLE_LABEL[role]}`} />

      {error && (
        <div className="mb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <div className={`grid gap-4 sm:grid-cols-2 ${stats.length >= 4 ? "xl:grid-cols-3 2xl:grid-cols-4" : stats.length === 3 ? "xl:grid-cols-3" : ""}`}>
        {stats.map(({ label, value, hint, href, icon: Icon }) => (
          <Link key={label} href={href} className="group rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]">
            <Card className="h-full p-5 transition duration-200 group-hover:-translate-y-0.5 group-hover:border-[#D4AF37]/70 group-hover:shadow-lg">
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F172A] text-[#D4AF37]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <ArrowRight className="h-4 w-4 text-[#0F172A]/30 transition group-hover:translate-x-0.5 group-hover:text-[#B08D1E]" aria-hidden />
              </div>
              {loading ? (
                <Skeleton className="mt-4 h-11 w-16" />
              ) : (
                <p className="mt-4 font-garamond text-[44px] font-medium leading-none text-[#0F172A]">{value ?? "—"}</p>
              )}
              <p className="mt-2 font-kanit text-[17px] text-[#0F172A]">{label}</p>
              <p className="text-sm text-[#0F172A]/55">{hint}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className={`mt-6 grid gap-6 ${hr && inbox ? "xl:grid-cols-2" : ""}`}>
        {hr && (
        <Recent title="ใบสมัครล่าสุด" href="/admin/careers/" loading={loading} empty={!data || data.applications.length === 0} emptyTitle="ยังไม่มีใบสมัคร">
          {data?.applications.map((r) => {
            const s = statusOf(APPLICATION_STATUSES, r.status);
            return (
              <Item key={r.id} primary={r.full_name} secondary={`${r.position_title} · ${r.application_no}`} when={r.created_at}>
                <Badge tone={s.tone}>{s.label}</Badge>
              </Item>
            );
          })}
        </Recent>
        )}
        {inbox && (
        <Recent title="ข้อความล่าสุด" href="/admin/inbox/" loading={loading} empty={!data || data.contacts.length === 0} emptyTitle="ยังไม่มีข้อความ">
          {data?.contacts.map((r) => {
            const s = statusOf(SUBMISSION_STATUSES, r.status);
            return (
              <Item key={r.id} primary={r.full_name} secondary={`${CONTACT_SUBJECT_LABEL[r.subject] ?? r.subject} · ${r.ticket_no}`} when={r.created_at}>
                <Badge tone={s.tone}>{s.label}</Badge>
              </Item>
            );
          })}
        </Recent>
        )}
      </div>
    </>
  );
}

function Recent({ title, href, loading, empty, emptyTitle, children }: { title: string; href: string; loading: boolean; empty: boolean; emptyTitle: string; children: ReactNode }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-[#D4AF37]/25 px-5 py-4">
        <h2 className="font-kanit text-lg font-semibold">{title}</h2>
        <Link href={href} className="text-sm text-[#8A6A14] underline-offset-4 hover:underline">
          ดูทั้งหมด
        </Link>
      </div>
      {loading ? (
        <div role="status" aria-label="กำลังโหลดข้อมูล" className="divide-y divide-[#F1E9D6]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 px-5 py-3.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
          ))}
        </div>
      ) : empty ? (
        <EmptyState title={emptyTitle} />
      ) : (
        <ul className="divide-y divide-[#F1E9D6]">{children}</ul>
      )}
    </Card>
  );
}

function Item({ primary, secondary, when, children }: { primary: string; secondary: string; when: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[#0F172A]">{primary}</p>
        <p className="truncate text-sm text-[#0F172A]/55">{secondary}</p>
      </div>
      <span className="text-sm text-[#0F172A]/50">{formatDateTime(when)}</span>
      {children}
    </li>
  );
}
