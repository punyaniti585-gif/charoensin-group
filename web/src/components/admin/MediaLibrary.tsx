"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Copy, ExternalLink, FileText, Film, Loader2, Search, Trash2, UploadCloud, X, XCircle } from "lucide-react";
import { assetUrl } from "@/lib/live";
import { LIBRARY_KINDS, removeFromLibrary, uploadToLibrary } from "@/lib/admin/media";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { formatDateTime, type MediaFileRow } from "@/lib/admin/types";
import { acceptFor, formatBytes, isPdfType, isVideoType, type AssetKind } from "@/lib/admin/upload";
import { useAdmin } from "./AdminShell";
import { Card, ConfirmDialog, EmptyState, ErrorNote, PageHeader, Skeleton, btnDanger, btnGhost, inputCls, useLoad, useToast } from "./ui";

/* /admin/media — the media library: every picture and document uploaded to
   the public "site-assets" bucket, listed from the media_files table
   (migration 010). The same list opens as a chooser ("เลือกจากคลังสื่อ") next
   to the upload fields of the site content and news forms.
   A file is stored under a random ASCII name; the name the user sees and
   searches (Thai included) is the original file name kept in the table. */

type Kind = "all" | "image" | "pdf";
const FILTERS: { value: Kind; label: string }[] = [
  { value: "all", label: "ทั้งหมด" },
  { value: "image", label: "รูปภาพ" },
  { value: "pdf", label: "เอกสาร PDF" },
];
const LIST_LIMIT = 1000;

const kindOf = (row: MediaFileRow): AssetKind => (isPdfType(row.mime_type) ? "pdf" : isVideoType(row.mime_type) ? "video" : "image");

function useMediaFiles() {
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("media_files").select("*").order("created_at", { ascending: false }).limit(LIST_LIMIT);
    if (error) throw error;
    return (data ?? []) as MediaFileRow[];
  }, []);
  return useLoad(load);
}

function useFiltered(data: MediaFileRow[] | null, kinds: AssetKind[]) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((r) => {
      const k = kindOf(r);
      return kinds.includes(k) && (kind === "all" || k === kind) && (!q || r.original_name.toLowerCase().includes(q));
    });
  }, [data, kinds, kind, query]);
  return { rows, query, setQuery, kind, setKind };
}

function Toolbar({ query, onQuery, kind, onKind, filters, shown, total }: { query: string; onQuery: (v: string) => void; kind: Kind; onKind: (k: Kind) => void; filters: typeof FILTERS; shown: number; total: number }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="relative block min-w-[220px] flex-1 sm:max-w-[380px]">
        <span className="sr-only">ค้นหาชื่อไฟล์</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F172A]/40" aria-hidden />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="ค้นหาชื่อไฟล์" maxLength={100} className={`${inputCls} pl-9`} />
      </label>
      {filters.length > 1 && (
        <div role="group" aria-label="กรองตามประเภทไฟล์" className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={kind === f.value}
              onClick={() => onKind(f.value)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                kind === f.value ? "border-[#0F172A] bg-[#0F172A] text-white" : "border-[#D4AF37]/35 bg-white text-[#0F172A]/75 hover:border-[#D4AF37] hover:bg-[#FBF6E6]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      <span className="ml-auto text-sm text-[#0F172A]/50">
        แสดง {shown.toLocaleString()} จาก {total.toLocaleString()} ไฟล์
      </span>
    </div>
  );
}

/** Square preview: the picture itself, or an icon for a document / clip */
function Thumb({ row }: { row: MediaFileRow }) {
  const kind = kindOf(row);
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[#F4F1EA] bg-[linear-gradient(45deg,#ece7da_25%,transparent_25%,transparent_75%,#ece7da_75%),linear-gradient(45deg,#ece7da_25%,transparent_25%,transparent_75%,#ece7da_75%)] bg-[length:16px_16px] bg-[position:0_0,8px_8px]">
      {kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the storage bucket
        <img src={assetUrl(row.path)} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F4F1EA] text-[#0F172A]/45">
          {kind === "pdf" ? <FileText className="h-9 w-9 text-[#A3271B]/70" aria-hidden /> : <Film className="h-9 w-9" aria-hidden />}
          <span className="font-kanit text-[13px] tracking-wide">{kind === "pdf" ? "PDF" : "วิดีโอ"}</span>
        </span>
      )}
    </span>
  );
}

const GRID = "grid gap-4 grid-cols-[repeat(auto-fill,minmax(210px,1fr))]";

function GridSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลดข้อมูล" className={GRID}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-white">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- The page ---------------- */

interface QueueItem {
  id: number;
  name: string;
  state: "working" | "done" | "failed";
  note: string;
}

export default function MediaAdmin() {
  const toast = useToast();
  const { readOnly } = useAdmin();
  const { data, error, loading, reload, setData } = useMediaFiles();
  const { rows, query, setQuery, kind, setKind } = useFiltered(data, ["image", "pdf", "video"]);
  const [compress, setCompress] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);
  const [removing, setRemoving] = useState<MediaFileRow | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const nextId = useRef(0);

  /** One file at a time, so a slow connection is not asked to carry ten uploads at once */
  const upload = async (list: File[]) => {
    if (list.length === 0 || uploading) return;
    const items = list.slice(0, 20).map((f) => ({ id: ++nextId.current, name: f.name, state: "working" as const, note: "รออัปโหลด…" }));
    setQueue((q) => [...items, ...q].slice(0, 40));
    setUploading(true);
    let added = 0;
    for (const [i, file] of list.slice(0, 20).entries()) {
      const mark = (patch: Partial<QueueItem>) => setQueue((q) => q.map((it) => (it.id === items[i].id ? { ...it, ...patch } : it)));
      mark({ note: "กำลังอัปโหลด…" });
      try {
        const done = await uploadToLibrary(file, compress);
        added++;
        setData((rows) => [done.row, ...rows]);
        mark({ state: "done", note: done.after < done.before ? `บีบอัดจาก ${formatBytes(done.before)} เหลือ ${formatBytes(done.after)}` : formatBytes(done.after) });
      } catch (e) {
        mark({ state: "failed", note: e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ" });
      }
    }
    setUploading(false);
    if (list.length > 20) toast(false, "อัปโหลดได้ครั้งละไม่เกิน 20 ไฟล์ — ไฟล์ที่เหลือยังไม่ได้อัปโหลด");
    else if (added > 0) toast(true, `อัปโหลดแล้ว ${added} ไฟล์`);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void upload([...e.dataTransfer.files]);
  };

  const copy = async (row: MediaFileRow) => {
    try {
      await navigator.clipboard.writeText(assetUrl(row.path));
      toast(true, "คัดลอกลิงก์แล้ว");
    } catch {
      toast(false, "คัดลอกไม่สำเร็จ — เบราว์เซอร์ไม่อนุญาต ให้กด “ดูไฟล์เต็ม” แล้วคัดลอกจากแถบที่อยู่แทน");
    }
  };

  const remove = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    const target = removing;
    try {
      const { warning } = await removeFromLibrary(target);
      setData((list) => list.filter((r) => r.id !== target.id));
      toast(!warning, warning ?? `ลบไฟล์ “${target.original_name}” แล้ว`);
    } catch (e) {
      toast(false, e instanceof Error && e.message === "NO_RIGHT" ? "ลบไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์ลบ หรือไฟล์ถูกลบไปแล้ว" : errorText(e));
    }
    setRemoveBusy(false);
    setRemoving(null);
  };

  return (
    <>
      <PageHeader title="คลังสื่อและเอกสาร" description="รูปภาพและเอกสาร PDF ทั้งหมดที่อัปโหลดขึ้นเว็บไซต์ — อัปโหลดที่นี่ครั้งเดียว แล้วเลือกใช้ได้จากหน้าจัดการหน้าเว็บไซต์และข่าวประชาสัมพันธ์" />

      {/* The viewer role (015) only looks: no upload area, no delete button */}
      {!readOnly && (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`mb-4 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${over ? "border-[#D4AF37] bg-[#FBF6E6]" : "border-[#D4AF37]/40 bg-white"}`}
      >
        <UploadCloud className={`mx-auto h-10 w-10 ${over ? "text-[#B08D1E]" : "text-[#D4AF37]"}`} aria-hidden />
        <p className="mt-2 font-kanit text-lg text-[#0F172A]">ลากไฟล์มาวางที่นี่</p>
        <p className="mt-0.5 text-sm text-[#0F172A]/55">รูป JPG, PNG, WebP (หลังบีบอัดไม่เกิน 5 MB) และเอกสาร PDF ไม่เกิน 45 MB — ครั้งละไม่เกิน 20 ไฟล์ ชื่อไฟล์ภาษาไทยใช้ได้</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <button type="button" className={btnGhost} onClick={() => input.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UploadCloud className="h-4 w-4" aria-hidden />}
            เลือกไฟล์จากเครื่อง
          </button>
          <label className="flex items-center gap-2 text-[15px] text-[#0F172A]/80">
            <input type="checkbox" checked={compress} onChange={(e) => setCompress(e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            บีบอัดรูปก่อนอัปโหลด (ด้านยาวไม่เกิน 2,560 px แปลงเป็น WebP)
          </label>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept={acceptFor(LIBRARY_KINDS)}
          className="sr-only"
          tabIndex={-1}
          aria-label="เลือกไฟล์จากเครื่อง"
          onChange={(e) => {
            void upload([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>
      )}

      {queue.length > 0 && (
        <Card className="mb-4">
          <div className="flex items-center justify-between border-b border-[#D4AF37]/25 px-5 py-3">
            <h2 className="font-kanit text-[16px] font-semibold">ผลการอัปโหลด</h2>
            <button type="button" className="rounded-lg p-1.5 text-[#0F172A]/55 hover:bg-[#F6F1E4] disabled:opacity-40" aria-label="ล้างรายการ" onClick={() => setQueue([])} disabled={uploading}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <ul className="max-h-56 divide-y divide-[#F1E9D6] overflow-y-auto" aria-live="polite">
            {queue.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-5 py-2.5 text-[15px]">
                {it.state === "working" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#B08D1E]" aria-hidden />
                ) : it.state === "done" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F7A4D]" aria-hidden />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-[#A3271B]" aria-hidden />
                )}
                <span className="min-w-0 flex-1 truncate">{it.name}</span>
                <span className={`shrink-0 text-sm ${it.state === "failed" ? "text-[#A3271B]" : "text-[#0F172A]/55"}`}>{it.note}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-4 p-4">
        <Toolbar query={query} onQuery={setQuery} kind={kind} onKind={setKind} filters={FILTERS} shown={rows.length} total={data?.length ?? 0} />
      </Card>

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      {loading ? (
        <GridSkeleton />
      ) : !data ? null : rows.length === 0 ? (
        <Card>
          <EmptyState title={data.length === 0 ? "ยังไม่มีไฟล์ในคลังสื่อ" : "ไม่พบไฟล์ตามเงื่อนไขที่เลือก"} hint={data.length === 0 ? "ลากไฟล์มาวางด้านบนเพื่อเริ่มอัปโหลด" : "ลองเปลี่ยนคำค้นหาหรือประเภทไฟล์"} />
        </Card>
      ) : (
        <ul className={GRID}>
          {rows.map((r) => (
            <li key={r.id} className="group flex flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/70 hover:shadow-lg">
              <Thumb row={r} />
              <div className="flex flex-1 flex-col p-3">
                <p className="line-clamp-2 break-all text-[15px] leading-snug text-[#0F172A]" title={r.original_name}>
                  {r.original_name}
                </p>
                <p className="mt-1 text-[13px] text-[#0F172A]/55">
                  {formatBytes(r.size_bytes)} · {formatDateTime(r.created_at)}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 pt-1">
                  <button type="button" className={`${btnGhost} flex-1 px-2.5 py-1.5 text-[13px]`} onClick={() => copy(r)}>
                    <Copy className="h-3.5 w-3.5" aria-hidden /> คัดลอกลิงก์
                  </button>
                  <a href={assetUrl(r.path)} target="_blank" rel="noopener noreferrer" className={`${btnGhost} px-2.5 py-1.5 text-[13px]`} aria-label={`ดูไฟล์เต็ม ${r.original_name}`} title="ดูไฟล์เต็ม">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden /> ดูไฟล์เต็ม
                  </a>
                  {!readOnly && (
                    <button type="button" className={`${btnDanger} px-2.5 py-1.5 text-[13px]`} onClick={() => setRemoving(r)} aria-label={`ลบไฟล์ ${r.original_name}`} title="ลบไฟล์">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> ลบไฟล์
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && data.length >= LIST_LIMIT && <p className="mt-3 text-sm text-[#0F172A]/50">แสดง {LIST_LIMIT.toLocaleString()} ไฟล์ล่าสุด</p>}

      {removing && (
        <ConfirmDialog title="ลบไฟล์นี้ถาวร?" busy={removeBusy} onConfirm={remove} onCancel={() => setRemoving(null)}>
          “{removing.original_name}” จะถูกลบออกจากคลังสื่อและจาก Storage กู้คืนไม่ได้ ลิงก์ที่คัดลอกไปใช้ที่อื่นจะเปิดไม่ได้อีก ไฟล์ที่ยังถูกใช้บนหน้าเว็บไซต์หรือในข่าวระบบจะไม่ยอมให้ลบ
        </ConfirmDialog>
      )}
    </>
  );
}

/* ---------------- The chooser ("เลือกจากคลังสื่อ") ---------------- */

/** Modal with the library's files of the wanted kinds; a click picks one. Esc or the backdrop closes it. */
export function MediaLibraryModal({ kinds, onPick, onClose }: { kinds: AssetKind[]; onPick: (row: MediaFileRow) => void; onClose: () => void }) {
  const { data, error, loading, reload } = useMediaFiles();
  const { rows, query, setQuery, kind, setKind } = useFiltered(data, kinds);
  // one kind only (pictures for a cover, say): no type filter to choose from
  const filters = kinds.filter((k) => k !== "video").length > 1 ? FILTERS : [];
  const total = useMemo(() => (data ?? []).filter((r) => kinds.includes(kindOf(r))).length, [data, kinds]);
  const search = useRef<HTMLDivElement>(null);

  useEffect(() => {
    search.current?.querySelector("input")?.focus();
    // capture: handle Esc here before the form drawer underneath closes too
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  // On <body>: the form drawer it opens from is transformed, which would trap a fixed box inside it
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-3 py-6">
      <button type="button" aria-label="ปิด" className="admin-fade absolute inset-0 cursor-default bg-[#0F172A]/55" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label="เลือกจากคลังสื่อ" className="admin-pop relative flex max-h-full w-full max-w-[980px] flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#FDFCFA] shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/25 px-5 py-4">
          <div>
            <h2 className="font-kanit text-xl font-semibold text-[#0F172A]">เลือกจากคลังสื่อ</h2>
            <p className="text-sm text-[#0F172A]/55">กดที่ไฟล์เพื่อเลือก — ไฟล์จะถูกใช้เมื่อกดบันทึกแบบฟอร์ม</p>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="rounded-lg p-2 text-[#0F172A]/60 hover:bg-[#F6F1E4] hover:text-[#0F172A]">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        <div ref={search} className="border-b border-[#D4AF37]/25 bg-white px-5 py-3">
          <Toolbar query={query} onQuery={setQuery} kind={kind} onKind={setKind} filters={filters} shown={rows.length} total={total} />
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {error ? (
            <ErrorNote message={error} onRetry={reload} />
          ) : loading ? (
            <GridSkeleton />
          ) : rows.length === 0 ? (
            <EmptyState title={total === 0 ? "ยังไม่มีไฟล์ประเภทนี้ในคลังสื่อ" : "ไม่พบไฟล์ตามเงื่อนไขที่เลือก"} hint={total === 0 ? "อัปโหลดได้ที่เมนู “คลังสื่อและเอกสาร” หรือกด “เลือกไฟล์” เพื่ออัปโหลดจากเครื่อง" : undefined} />
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
              {rows.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onPick(r)}
                    className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-white text-left transition hover:border-[#D4AF37] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                  >
                    <Thumb row={r} />
                    <span className="block p-2.5">
                      <span className="line-clamp-2 break-all text-sm leading-snug text-[#0F172A]">{r.original_name}</span>
                      <span className="mt-0.5 block text-[12px] text-[#0F172A]/50">{formatBytes(r.size_bytes)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
