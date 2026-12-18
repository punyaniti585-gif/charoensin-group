"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Search } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { AUDIT_ACTION_LABEL, AUDIT_CATEGORIES, formatDateTime, type AuditLogRow, type Tone } from "@/lib/admin/types";
import { Badge, Card, EmptyState, ErrorNote, PageHeader, TableSkeleton, inputCls, btnGhost, tableCls } from "./ui";

/* /admin/audit-logs — who did what in the back office (super admin only).
   --------------------------------------------------------------------------
   Table admin_audit_logs (migration 009). Rows are written by database
   triggers on every create / edit / delete / status change a staff member
   makes; this page only reads. There is no insert, update or delete grant on
   the table, so the history cannot be edited from any browser. */

const PAGE = 100;
const ACTION_TONE: Record<string, Tone> = { create: "green", update: "blue", delete: "red", status: "gold", view: "gray", download: "gray", export: "gray" };
const categoryOf = (value: string) => AUDIT_CATEGORIES.find((c) => c.value === value) ?? { label: value, tone: "gray" as Tone };
/** PostgREST pattern: keep letters, digits and the usual e-mail punctuation only */
const emailPattern = (q: string) => q.replace(/[^\p{L}\p{N}@._+\-]/gu, "").slice(0, 100);

export default function AuditLogAdmin() {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  /** The search that was actually sent (typing waits a moment) */
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<AuditLogRow[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<"first" | "more" | null>("first");
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = emailPattern(query.trim());
      if (next === email) return;
      setBusy("first");
      setEmail(next);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, email]);

  /** Newest first; `before` = load the page that follows the last row on screen */
  const fetchPage = useCallback(
    async (before?: AuditLogRow) => {
      let q = getSupabase().from("admin_audit_logs").select("*").order("id", { ascending: false }).limit(PAGE + 1);
      if (category !== "all") q = q.eq("category", category);
      if (email) q = q.ilike("actor_email", `%${email}%`);
      if (before) q = q.lt("id", before.id);
      const { data, error: err } = await q;
      if (err) throw err;
      const list = (data ?? []) as AuditLogRow[];
      return { list: list.slice(0, PAGE), more: list.length > PAGE };
    },
    [category, email],
  );

  useEffect(() => {
    let alive = true;
    fetchPage().then(
      (r) => {
        if (!alive) return;
        setRows(r.list);
        setMore(r.more);
        setError(null);
        setBusy(null);
      },
      (e) => {
        if (!alive) return;
        setError(errorText(e));
        setBusy(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [fetchPage, tick]);

  const restart = (run: () => void) => {
    setBusy("first");
    run();
  };

  const loadMore = async () => {
    if (!rows || rows.length === 0) return;
    setBusy("more");
    try {
      const r = await fetchPage(rows[rows.length - 1]);
      setRows((list) => [...(list ?? []), ...r.list]);
      setMore(r.more);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(null);
  };

  return (
    <>
      <PageHeader title="ประวัติการใช้งาน" description="บันทึกการสร้าง แก้ไข ลบ และเปลี่ยนสถานะในระบบหลังบ้าน — เปิดได้เฉพาะผู้ดูแลระบบสูงสุด" />

      <p className="mb-4 flex items-start gap-2 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B500C]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        อ่านอย่างเดียว — ฐานข้อมูลบันทึกรายการเหล่านี้เองทุกครั้งที่มีการเปลี่ยนแปลง และไม่มีผู้ใช้คนใดแก้ไขหรือลบประวัติผ่านระบบหลังบ้านได้
      </p>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <label className="relative block">
            <span className="sr-only">ค้นหาตามอีเมล</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F172A]/40" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาตามอีเมลผู้ทำรายการ" maxLength={100} className={`${inputCls} pl-9`} />
          </label>
          <select aria-label="กรองตามหมวดหมู่" value={category} onChange={(e) => restart(() => setCategory(e.target.value))} className={inputCls}>
            <option value="all">ทุกหมวดหมู่</option>
            {AUDIT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={() => restart(() => setTick((t) => t + 1))} />
        </div>
      )}

      <Card className="overflow-hidden">
        {busy === "first" ? (
          <TableSkeleton columns={4} rows={6} />
        ) : !rows ? null : rows.length === 0 ? (
          <EmptyState
            title={category === "all" && !email ? "ยังไม่มีประวัติการใช้งาน" : "ไม่พบประวัติตามเงื่อนไขที่เลือก"}
            hint={category === "all" && !email ? "รายการจะปรากฏที่นี่เมื่อมีการสร้าง แก้ไข ลบ หรือเปลี่ยนสถานะในระบบหลังบ้าน" : "ลองเปลี่ยนหมวดหมู่หรือคำค้นหา"}
          />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>วัน-เวลา (พ.ศ.)</th>
                  <th className={tableCls.th}>อีเมลผู้ทำรายการ</th>
                  <th className={tableCls.th}>หมวดหมู่</th>
                  <th className={tableCls.th}>รายละเอียดการกระทำ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const c = categoryOf(r.category);
                  return (
                    <tr key={r.id}>
                      <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDateTime(r.created_at)}</td>
                      <td className={`${tableCls.td} break-all`}>{r.actor_email}</td>
                      <td className={tableCls.td}>
                        <Badge tone={c.tone}>{c.label}</Badge>
                      </td>
                      <td className={tableCls.td}>
                        <span className="mr-2 inline-block align-middle">
                          <Badge tone={ACTION_TONE[r.action] ?? "gray"}>{AUDIT_ACTION_LABEL[r.action] ?? r.action}</Badge>
                        </span>
                        <span className="align-middle">{r.detail}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {rows && rows.length > 0 && busy !== "first" && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-sm text-[#0F172A]/50">แสดง {rows.length.toLocaleString()} รายการล่าสุด</p>
          {more && (
            <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={loadMore} disabled={busy !== null}>
              {busy === "more" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              โหลดรายการก่อนหน้า
            </button>
          )}
        </div>
      )}
    </>
  );
}
