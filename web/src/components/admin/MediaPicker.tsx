"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileText, ImagePlus, Images, RotateCcw } from "lucide-react";
import { assetUrl } from "@/lib/live";
import { acceptFor, checkAsset, hintFor, type AssetKind } from "@/lib/admin/upload";
import { MediaLibraryModal } from "./MediaLibrary";
import { btnGhost } from "./ui";

export interface MediaValue {
  /** Shown now: a saved picture / clip, or the one built into the website */
  url: string | null;
  video: boolean;
  /** Chosen but not saved yet — uploaded when the form is saved */
  file: File | null;
  /** Chosen from the media library but not saved yet — already in storage, so nothing is uploaded */
  picked?: { path: string; mime: string; size: number; name: string } | null;
}

/**
 * Picture / clip chooser. The file is checked (type, real content, size) the
 * moment it is chosen and only held in memory; the form uploads it on save.
 * `onReset` (optional) goes back to the picture built into the website.
 */
export default function MediaPicker({
  label,
  kinds,
  value,
  onChange,
  onReset,
  note,
  wide = false,
  resetLabel = "ใช้ค่าเดิมของเว็บไซต์",
}: {
  label: string;
  kinds: AssetKind[];
  value: MediaValue;
  onChange: (next: MediaValue) => void;
  onReset?: () => void;
  note?: string;
  wide?: boolean;
  /** Label of the reset button ("ใช้ค่าเดิมของเว็บไซต์" by default) */
  resetLabel?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  /** The library holds pictures and PDF files (no clips) */
  const libraryKinds = kinds.filter((k) => k !== "video");

  // Object URL for the pending file; released when it changes or the picker goes away
  useEffect(() => {
    if (!value.file) return;
    const url = URL.createObjectURL(value.file);
    const show = window.setTimeout(() => setPreview(url), 0);
    return () => {
      window.clearTimeout(show);
      URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [value.file]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const check = await checkAsset(file, kinds);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    setError(null);
    onChange({ url: value.url, video: check.kind === "video", file, picked: null });
  };

  const src = value.file ? preview : value.url;
  const document = kinds.length === 1 && kinds[0] === "pdf";

  return (
    <div>
      <span id={id} className="mb-1 block text-sm font-semibold text-[#0F172A]/80">
        {label}
      </span>
      <div className="flex flex-wrap items-start gap-3">
        <div className={`relative shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/30 bg-[#F4F1EA] ${wide ? "h-28 w-48" : "h-24 w-24"}`}>
          {document ? (
            <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#0F172A]/55">
              <FileText className="h-7 w-7" aria-hidden />
              {src ? (
                <a href={src} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-[#0F172A] underline underline-offset-2">
                  เปิดไฟล์ PDF
                </a>
              ) : (
                <span className="text-[13px]">ยังไม่มีไฟล์</span>
              )}
            </span>
          ) : src ? (
            value.video ? (
              <video src={src} muted playsInline controls preload="metadata" className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- admin preview of a blob: / storage URL
              <img src={src} alt="" className="h-full w-full object-contain" />
            )
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[#0F172A]/30">
              <ImagePlus className="h-6 w-6" aria-hidden />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => input.current?.click()} aria-describedby={id}>
              <ImagePlus className="h-4 w-4" aria-hidden /> เลือกไฟล์
            </button>
            {libraryKinds.length > 0 && (
              <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setLibraryOpen(true)} aria-describedby={id}>
                <Images className="h-4 w-4" aria-hidden /> เลือกจากคลังสื่อ
              </button>
            )}
            {onReset && (
              <button
                type="button"
                className={`${btnGhost} px-3 py-1.5 text-sm`}
                onClick={() => {
                  setError(null);
                  onReset();
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> {resetLabel}
              </button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept={acceptFor(kinds)}
            className="sr-only"
            tabIndex={-1}
            aria-labelledby={id}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {value.file && <p className="break-all text-[13px] text-[#0F172A]/70">เลือกแล้ว: {value.file.name} — จะอัปโหลดเมื่อกดบันทึก</p>}
          {!value.file && value.picked && <p className="break-all text-[13px] text-[#0F172A]/70">เลือกจากคลังสื่อ: {value.picked.name} — จะใช้เมื่อกดบันทึก</p>}
          {error ? <p className="text-[13px] text-[#A3271B]">{error}</p> : <p className="text-[13px] text-[#0F172A]/50">{note ?? hintFor(kinds)}</p>}
        </div>
      </div>
      {libraryOpen && (
        <MediaLibraryModal
          kinds={libraryKinds}
          onClose={() => setLibraryOpen(false)}
          onPick={(row) => {
            setError(null);
            setLibraryOpen(false);
            onChange({ url: assetUrl(row.path), video: false, file: null, picked: { path: row.path, mime: row.mime_type, size: row.size_bytes, name: row.original_name } });
          }}
        />
      )}
    </div>
  );
}
