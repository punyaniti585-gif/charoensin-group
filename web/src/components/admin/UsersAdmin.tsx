"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Info, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { fieldErrors, staffAddSchema, staffEditSchema } from "@/lib/admin/schemas";
import { ASSIGNABLE_ROLES, ROLE_LABEL, formatDate, formatDateTime, isAppRole, type StaffRow } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, ConfirmDialog, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad, errorSummary, revealFirstError, useToast } from "./ui";

/* /admin/users — who may use the back office, and as what (super admin only).
   --------------------------------------------------------------------------
   Table user_roles + functions admin_list_users() / admin_add_user() from
   migration 009. This app has no service-role key (it must never be in the
   browser), so it cannot CREATE a sign-in account: the account is made in the
   Supabase Dashboard, and this page gives that account a role by e-mail.
   Everything here is checked again in the database: only a super admin may
   list or change roles, nobody may change their own role, and the last
   active super admin cannot be removed. */

const roleLabel = (role: string) => (isAppRole(role) ? ROLE_LABEL[role] : role);
const roleTone = (role: string) => (role === "super_admin" || role === "admin" ? "gold" : role === "hr" ? "green" : role === "content" ? "blue" : "gray");

export default function UsersAdmin() {
  const { userId } = useAdmin();
  const toast = useToast();
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().rpc("admin_list_users");
    if (error) throw error;
    return (data ?? []) as StaffRow[];
  }, []);

  const { data, error, loading, reload } = useLoad(load);
  const [editing, setEditing] = useState<StaffRow | "new" | null>(null);
  const [removing, setRemoving] = useState<StaffRow | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  /** `.select()` returns the deleted rows — none back means the database refused */
  const remove = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    const { data: gone, error: err } = await getSupabase().from("user_roles").delete().eq("user_id", removing.user_id).select("user_id");
    setRemoveBusy(false);
    const target = removing;
    setRemoving(null);
    if (err) return toast(false, errorText(err));
    if (!gone || gone.length === 0) return toast(false, "ลบไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์ลบ หรือรายการถูกลบไปแล้ว");
    toast(true, `ยกเลิกสิทธิ์ของ ${target.email} แล้ว`);
    reload();
  };

  return (
    <>
      <PageHeader
        title="ผู้ดูแลระบบ"
        description="กำหนดว่าใครเข้าใช้ระบบหลังบ้านได้ และเห็นเมนูใดบ้างตามบทบาท — เปิดได้เฉพาะผู้ดูแลระบบสูงสุด"
        actions={
          <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" aria-hidden /> เพิ่มผู้ดูแลระบบ
          </button>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ASSIGNABLE_ROLES.map((r) => (
          <Card key={r.value} className="p-4">
            <Badge tone={roleTone(r.value)}>{r.label}</Badge>
            <p className="mt-2 text-sm leading-relaxed text-[#0F172A]/65">{r.hint}</p>
          </Card>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={4} />
        ) : !data ? null : data.length === 0 ? (
          <EmptyState title="ยังไม่มีผู้ดูแลระบบ" hint="กด “เพิ่มผู้ดูแลระบบ” เพื่อให้สิทธิ์บัญชีแรก" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>อีเมล</th>
                  <th className={tableCls.th}>ชื่อ – ตำแหน่ง</th>
                  <th className={tableCls.th}>บทบาท</th>
                  <th className={tableCls.th}>วันที่เพิ่ม</th>
                  <th className={tableCls.th}>สถานะ</th>
                  <th className={tableCls.th}>
                    <span className="sr-only">จัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => {
                  const self = u.user_id === userId;
                  return (
                    <tr key={u.user_id}>
                      <td className={tableCls.td}>
                        <p className="break-all">
                          {u.email} {self && <span className="text-sm text-[#8A6A14]">(คุณ)</span>}
                        </p>
                        <p className="text-[13px] text-[#0F172A]/50">เข้าใช้ล่าสุด {u.last_sign_in_at ? formatDateTime(u.last_sign_in_at) : "ยังไม่เคยเข้าใช้"}</p>
                      </td>
                      <td className={tableCls.td}>
                        <p>{u.full_name || <span className="text-[#0F172A]/40">ไม่ได้ระบุชื่อ</span>}</p>
                        {u.position_title && <p className="text-sm text-[#0F172A]/55">{u.position_title}</p>}
                      </td>
                      <td className={tableCls.td}>
                        <Badge tone={roleTone(u.role)}>{roleLabel(u.role)}</Badge>
                      </td>
                      <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDate(u.created_at)}</td>
                      <td className={tableCls.td}>
                        <Badge tone={u.active ? "green" : "red"}>{u.active ? "ใช้งาน" : "ระงับ"}</Badge>
                      </td>
                      <td className={`${tableCls.td} text-right`}>
                        <div className="flex flex-wrap justify-end gap-2">
                          <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(u)}>
                            <Pencil className="h-4 w-4" aria-hidden /> แก้ไข
                          </button>
                          {/* Your own access is removed by another super admin (enforced in the database too) */}
                          {!self && (
                            <button type="button" className={`${btnDanger} px-3 py-1.5 text-sm`} onClick={() => setRemoving(u)} aria-label={`ยกเลิกสิทธิ์ของ ${u.email}`}>
                              <Trash2 className="h-4 w-4" aria-hidden /> ลบ
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-3 flex items-start gap-2 text-sm text-[#0F172A]/55">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B08D1E]" aria-hidden />
        รหัสผ่านและการสร้างบัญชีเข้าสู่ระบบจัดการที่ Supabase Dashboard › Authentication › Users หน้านี้กำหนดเฉพาะสิทธิ์ของบัญชีที่มีอยู่แล้ว การ “ลบ”
        คือการยกเลิกสิทธิ์เข้าหลังบ้าน บัญชีเข้าสู่ระบบยังอยู่ใน Supabase
      </p>

      {removing && (
        <ConfirmDialog title="ยกเลิกสิทธิ์ของบัญชีนี้?" confirmLabel="ยืนยันลบ" busy={removeBusy} onConfirm={remove} onCancel={() => setRemoving(null)}>
          {removing.email} จะเข้าใช้ระบบหลังบ้านไม่ได้อีกจนกว่าจะเพิ่มสิทธิ์ให้ใหม่ หากต้องการเพียงหยุดใช้ชั่วคราว ให้แก้ไขสถานะเป็น “ระงับ” แทน
        </ConfirmDialog>
      )}

      {editing && (
        <StaffForm
          key={editing === "new" ? "new" : editing.user_id}
          row={editing === "new" ? null : editing}
          self={editing !== "new" && editing.user_id === userId}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            toast(true, text);
            reload();
          }}
        />
      )}
    </>
  );
}

function StaffForm({ row, self, onClose, onSaved }: { row: StaffRow | null; self: boolean; onClose: () => void; onSaved: (text: string) => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    email: row?.email ?? "",
    full_name: row?.full_name ?? "",
    position_title: row?.position_title ?? "",
    role: row?.role ?? "hr",
    active: row?.active ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));
  /** A role from before migration 009 stays selectable for the row that already has it */
  const legacy = row && !ASSIGNABLE_ROLES.some((r) => r.value === row.role) ? row.role : null;

  const fail = (errs: Record<string, string>) => {
    setErrors(errs);
    toast(false, errorSummary(errs, { email: "อีเมล", full_name: "ชื่อ – นามสกุล", position_title: "ตำแหน่ง", role: "บทบาท", active: "เปิดใช้งานบัญชี" }));
    revealFirstError("staff-form");
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const supabase = getSupabase();
    if (!row) {
      const parsed = staffAddSchema.safeParse(f);
      if (!parsed.success) return fail(fieldErrors(parsed.error));
      setErrors({});
      setSaving(true);
      const { error } = await supabase.rpc("admin_add_user", {
        p_email: parsed.data.email,
        p_role: parsed.data.role,
        p_full_name: parsed.data.full_name,
        p_position: parsed.data.position_title,
      });
      setSaving(false);
      if (error) return toast(false, errorText(error));
      return onSaved(`เพิ่ม ${parsed.data.email} เป็น${roleLabel(parsed.data.role)}แล้ว`);
    }

    const parsed = staffEditSchema.safeParse(f);
    if (!parsed.success) return fail(fieldErrors(parsed.error));
    setErrors({});
    setSaving(true);
    const { data, error } = await supabase.from("user_roles").update(parsed.data).eq("user_id", row.user_id).select("user_id");
    setSaving(false);
    if (error) return toast(false, errorText(error));
    if (!data || data.length === 0) return toast(false, "บันทึกไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์แก้ไข หรือรายการถูกลบไปแล้ว");
    onSaved(`บันทึกสิทธิ์ของ ${row.email} แล้ว`);
  };

  return (
    <Drawer
      title={row ? "แก้ไขผู้ดูแลระบบ" : "เพิ่มผู้ดูแลระบบ"}
      subtitle={row?.email}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" form="staff-form" className={btnPrimary} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            บันทึก
          </button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} className="space-y-4" noValidate>
        {!row && (
          <p className="flex items-start gap-2 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B500C]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              บัญชีต้องมีอยู่ใน Supabase ก่อน — สร้างที่ Supabase Dashboard › Authentication › Users › Add user (ตั้งรหัสผ่านที่นั่น) แล้วกรอกอีเมลเดียวกันที่นี่เพื่อให้สิทธิ์
            </span>
          </p>
        )}
        <Field label="อีเมล *" error={errors.email} hint={row ? "อีเมลแก้ไขที่ Supabase Dashboard" : undefined}>
          <input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} maxLength={254} disabled={Boolean(row)} autoComplete="off" placeholder="name@charoensin.co.th" className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ชื่อ – นามสกุล" error={errors.full_name}>
            <input value={f.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={120} className={inputCls} />
          </Field>
          <Field label="ตำแหน่ง" error={errors.position_title}>
            <input value={f.position_title} onChange={(e) => set("position_title", e.target.value)} maxLength={120} placeholder="เช่น เจ้าหน้าที่ฝ่ายบุคคล" className={inputCls} />
          </Field>
        </div>

        <fieldset className="space-y-2 rounded-2xl border border-[#D4AF37]/25 bg-white p-4" disabled={self}>
          <legend className="px-1 font-kanit text-[15px] font-semibold text-[#0F172A]">บทบาท *</legend>
          {[...ASSIGNABLE_ROLES, ...(legacy ? [{ value: legacy, label: roleLabel(legacy), hint: "บทบาทแบบเดิมก่อนแบ่งสิทธิ์ตามฝ่าย" }] : [])].map((r) => (
            <label key={r.value} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition ${f.role === r.value ? "border-[#D4AF37] bg-[#FBF6E6]" : "border-transparent hover:bg-[#FAF8F5]"}`}>
              <input type="radio" name="role" value={r.value} checked={f.role === r.value} onChange={() => set("role", r.value)} className="mt-1 h-4 w-4 accent-[#D4AF37]" />
              <span>
                <span className="block text-[15px] text-[#0F172A]">{r.label}</span>
                <span className="block text-sm text-[#0F172A]/55">{r.hint}</span>
              </span>
            </label>
          ))}
          {errors.role && <p data-field-error className="text-[13px] text-[#A3271B]">{errors.role}</p>}
          {row && (
            <label className="flex items-center gap-3 border-t border-[#F1E9D6] pt-3 text-[15px]">
              <input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
              เปิดใช้งานบัญชี (เอาเครื่องหมายออก = ระงับชั่วคราว)
            </label>
          )}
          {self && <p className="text-[13px] text-[#0F172A]/55">บทบาทและสถานะของบัญชีตัวเองแก้ไขไม่ได้ — ให้ผู้ดูแลระบบสูงสุดอีกท่านดำเนินการ</p>}
        </fieldset>
      </form>
    </Drawer>
  );
}
