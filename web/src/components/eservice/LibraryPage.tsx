"use client";

import { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad } from "@/components/admin/ui";
import { fetchLibrary, LIBRARY_CATEGORIES, LIBRARY_CATEGORY, versionOf, type LibraryCategory, type LibraryDocument } from "@/lib/eservice/library";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, CARD, PILL } from "./fields";
import LibraryManage from "./LibraryManage";
import { useOpenFile } from "./useOpenFile";

/* /eservice/services/library — policies and handbooks. Everyone reads the
   version in force; HR and admin also get "จัดการเอกสาร". */

export default function LibraryPage() {
  const { hr } = useEservice();
  const [managing, setManaging] = useState(false);
  const library = useLoad(fetchLibrary);
  const off = !library.loading && !library.error && library.data === null;

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">คลังนโยบายและคู่มือ</h1>
          <p className="text-[15px] text-[#5F6A80]">นโยบาย ระเบียบ และคู่มือฉบับที่ใช้อยู่</p>
        </div>
        {hr && (
          <div className="flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-sm">
            {([[false, "อ่านเอกสาร"], [true, "จัดการเอกสาร"]] as const).map(([value, label]) => (
              <button key={label} type="button" aria-pressed={managing === value} onClick={() => setManaging(value)} className={`rounded-full px-4 py-1.5 font-kanit text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${managing === value ? "bg-[#17295E] text-white" : "text-[#17295E] hover:bg-[#F1F3F8]"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </header>
      {off ? (
        <p className="rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">คลังนโยบายและคู่มือยังไม่เปิดใช้งาน (รอติดตั้งฐานข้อมูล)</p>
      ) : library.error ? (
        <ErrorNote message={library.error} onRetry={library.reload} />
      ) : !library.data ? (
        <Spinner />
      ) : hr && managing ? (
        <LibraryManage documents={library.data} onChanged={library.reload} />
      ) : (
        <Reader documents={library.data.filter((d) => !d.retired_at && versionOf(d, "current"))} />
      )}
    </>
  );
}

function Reader({ documents }: { documents: LibraryDocument[] }) {
  const open = useOpenFile();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LibraryCategory | "all">("all");
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = documents.filter((d) => {
    const text = `${d.title} ${d.summary ?? ""} ${d.keywords ?? ""} ${LIBRARY_CATEGORY[d.category]}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const rows = found.filter((d) => category === "all" || d.category === category);
  const today = bangkokToday();

  if (documents.length === 0) return <p className={`${CARD} text-[#5F6A80]`}>ยังไม่มีเอกสารที่เผยแพร่</p>;
  return (
    <>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F98AB]" aria-hidden />
        <input type="search" aria-label="ค้นหาเอกสาร" className={`${PILL} !py-2.5 !pl-10`} placeholder="ค้นหาชื่อเรื่อง สรุป หรือคำค้น เช่น ลาพักร้อน" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="หมวดเอกสาร">
        {(["all", ...LIBRARY_CATEGORIES] as const).map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`rounded-full border px-3.5 py-1 text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${category === c ? "border-[#17295E] bg-[#17295E] text-white" : "border-[#D5DBEA] bg-white hover:bg-[#F1F3F8]"}`}>
            {c === "all" ? "ทั้งหมด" : LIBRARY_CATEGORY[c]} ({c === "all" ? found.length : found.filter((d) => d.category === c).length})
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">พบ {rows.length} เรื่อง</p>
      {rows.length === 0 && <p className={`${CARD} mt-4 text-[#5F6A80]`}>ไม่พบเอกสารที่ตรงกับการค้นหา ลองใช้คำอื่นหรือเลือกหมวด “ทั้งหมด”</p>}
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {rows.map((d) => {
          const v = versionOf(d, "current")!;
          return (
            <li key={d.id} className={`${CARD} flex flex-col`}>
              <p className="text-[13px] text-[#514898]">{LIBRARY_CATEGORY[d.category]}</p>
              <h2 className="break-words font-kanit text-[17px] font-medium">{d.title}</h2>
              {d.summary && <p className="mt-1 whitespace-pre-line break-words text-[15px] text-[#172033]/80">{d.summary}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                <p className="text-[13px] text-[#5F6A80]">
                  ฉบับ {v.label} · {v.effective_date > today ? "จะมีผล" : "มีผล"} {formatDate(v.effective_date)}
                </p>
                <button type="button" className={BTN_ACCENT} aria-label={`เปิดอ่าน ${d.title}`} onClick={() => open(v.file_path)}>
                  <BookOpen className="h-4 w-4" aria-hidden /> เปิดอ่าน
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
