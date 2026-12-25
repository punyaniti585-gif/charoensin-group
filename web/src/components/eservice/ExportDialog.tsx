"use client";

import { useState } from "react";
import { Download, Loader2, TriangleAlert } from "lucide-react";
import { useToast } from "@/components/admin/ui";
import { downloadCsv, type CsvCell } from "@/lib/admin/csv";
import { eserviceErrorText } from "@/lib/eservice/api";
import { logHrExport, type PersonMonth } from "@/lib/eservice/hr";
import { fullFile, maskedFile, MIN_GROUP, summaryFile, type ExportKind } from "@/lib/eservice/mask";
import { BTN_ACCENT, BTN_OUTLINE } from "./fields";
import { Modal } from "./overlay";

const KINDS: { kind: ExportKind; title: string; text: string }[] = [
  { kind: "summary", title: "สรุปรายแผนก", text: "ไม่มีข้อมูลรายคน เหมาะกับรายงานหรือใช้กับ AI" },
  { kind: "masked", title: "รายคน ใช้รหัสแทนชื่อ", text: "ไม่มีชื่อและรหัสพนักงาน รวมวันลาทุกประเภท เหมาะกับการวิเคราะห์ภายใน HR" },
  { kind: "full", title: "ข้อมูลเต็ม", text: "มีชื่อ รหัสพนักงาน และวันลาแยกประเภท" },
];
const WARNING: Partial<Record<ExportKind, string>> = {
  masked: "ยังถือเป็นข้อมูลส่วนบุคคล เพราะคนที่รู้จักกันอาจเดาได้จากตัวเลข ห้ามส่งออกนอกบริษัทหรือใส่ใน AI ภายนอก",
  full: "มีข้อมูลส่วนบุคคลและข้อมูลสุขภาพ (วันลาป่วย) ใช้เฉพาะงาน HR ห้ามส่งออกนอกบริษัทหรือใส่ใน AI ภายนอก",
};
const show = (value: CsvCell) => (value && typeof value === "object" ? value.phone : String(value ?? ""));

/** Which file to take: without names by default. `everyone` ignores the department filter, `filtered` follows it. */
export default function ExportDialog({ month, monthLabel, everyone, filtered, filterLabel, onClose }: { month: string; monthLabel: string; everyone: PersonMonth[]; filtered: PersonMonth[]; filterLabel: string; onClose: () => void }) {
  const toast = useToast();
  // Made once per opening: the preview shows the lines of the file, and the next file gets new codes
  const [files] = useState(() => ({ summary: summaryFile(everyone), masked: maskedFile(everyone), full: fullFile(filtered) }));
  const [kind, setKind] = useState<ExportKind>("summary");
  const [busy, setBusy] = useState(false);
  const file = files[kind];

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      await logHrExport(month, file.people, kind);
      downloadCsv(`hr-attendance-${kind}-${month}`, file.headers, file.rows);
      onClose();
    } catch (err) {
      toast(false, eserviceErrorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={`ส่งออก CSV เดือน${monthLabel}`} wide onClose={onClose}>
      <fieldset>
        <legend className="mb-2 text-[15px]">เลือกแบบไฟล์</legend>
        <div className="space-y-2">
          {KINDS.map((k) => (
            <label key={k.kind} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-[#6258AE]/35 ${kind === k.kind ? "border-[#6258AE] bg-[#F6F5FC]" : "border-[#D5DBEA] hover:bg-[#F8F9FC]"}`}>
              <input type="radio" name="export-kind" value={k.kind} checked={kind === k.kind} onChange={() => setKind(k.kind)} className="mt-1.5 accent-[#6258AE]" />
              <span className="min-w-0">
                <span className="block font-kanit">{k.title}</span>
                <span className="block text-[13.5px] text-[#5F6A80]">{k.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {WARNING[kind] && (
        <p className="mt-3 flex gap-2 rounded-xl bg-[#FBF1CF] px-3 py-2 text-[13.5px] text-[#6B4E05]">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {WARNING[kind]}
        </p>
      )}

      {file ? (
        <>
          <p className="mt-4 text-[13.5px] text-[#5F6A80]">
            {kind === "full" ? `${filterLabel} · ${file.people} คน` : `ทุกแผนก · ${file.people} คน · แผนกที่มีไม่ถึง ${MIN_GROUP} คนจะถูกรวมกัน`}
            {file.rows.length > 3 && ` · ตัวอย่าง 3 จาก ${file.rows.length} แถว`}
          </p>
          <div className="mt-1.5 overflow-x-auto rounded-xl border border-[#E8ECF4]" tabIndex={0} role="region" aria-label="ตัวอย่างไฟล์">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#F1F3F8]">
                <tr>
                  {file.headers.map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 font-kanit font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {file.rows.slice(0, 3).map((row, i) => (
                  <tr key={i} className="border-t border-[#EEF0F6]">
                    {row.map((value, j) => (
                      <td key={j} className="whitespace-nowrap px-3 py-2">{show(value)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-[#F1F3F8] px-3 py-3 text-[14px]" role="status">
          ส่งออกแบบนี้ไม่ได้ เพราะมีพนักงานไม่ถึง {MIN_GROUP} คน ตัวเลขจะบอกได้ว่าเป็นใคร
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto w-full text-[13px] text-[#5F6A80] sm:w-auto">การส่งออกทุกครั้งถูกบันทึกใน Audit Log</p>
        <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>
          ปิด
        </button>
        <button type="button" className={BTN_ACCENT} onClick={save} disabled={busy || !file}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />} ดาวน์โหลด
        </button>
      </div>
    </Modal>
  );
}
