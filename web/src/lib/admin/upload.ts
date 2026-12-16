import { ASSET_BUCKET } from "@/lib/live";
import { sanitizeText } from "@/lib/submissions";
import { errorText, getSupabase } from "./supabase";
import type { MediaFileRow } from "./types";

/* ==========================================================================
   Back office — uploads to the PUBLIC "site-assets" bucket (migration 006)
   --------------------------------------------------------------------------
   Before anything is sent, the file is checked three ways:
     1. the type the browser reports is on the allow-list (no SVG, no HTML);
     2. the first bytes of the file really are that format — a renamed file
        is rejected;
     3. the size limit for its kind.
   The stored name is random and its extension comes from the detected
   format, never from the name the user's file had. That also keeps Thai
   file names out of Storage (it refuses non-ASCII object names): the real
   name is kept in the media_files table instead (migration 010), where the
   media library shows and searches it.
   The bucket repeats the type / size limits and the storage policy only
   lets staff write, so skipping these checks gains nothing.
   ========================================================================== */

export type AssetKind = "image" | "video" | "pdf";

const TYPES: Record<string, { ext: string; kind: AssetKind }> = {
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/png": { ext: "png", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/avif": { ext: "avif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
  "application/pdf": { ext: "pdf", kind: "pdf" },
};

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
/** 45 MB — under the "site-assets" bucket's own 50 MB limit (migration 006).
    The browser uploads straight to Supabase Storage (static export: no API
    route in between), so no hosting request-size limit applies. */
export const PDF_MAX_BYTES = 45 * 1024 * 1024;

const LIMIT: Record<AssetKind, { bytes: number; message: string }> = {
  image: { bytes: IMAGE_MAX_BYTES, message: "รูปใหญ่เกิน 5 MB" },
  video: { bytes: VIDEO_MAX_BYTES, message: "วิดีโอใหญ่เกิน 50 MB" },
  pdf: { bytes: PDF_MAX_BYTES, message: "ไฟล์ PDF ใหญ่เกิน 45 MB" },
};

export const acceptFor = (kinds: AssetKind[]) =>
  Object.entries(TYPES)
    .filter(([, t]) => kinds.includes(t.kind))
    .map(([mime]) => mime)
    .join(",");

export const hintFor = (kinds: AssetKind[]) =>
  [kinds.includes("image") ? "รูป JPG, PNG, WebP, AVIF ไม่เกิน 5 MB" : "", kinds.includes("video") ? "วิดีโอ MP4, WebM ไม่เกิน 50 MB" : "", kinds.includes("pdf") ? "ไฟล์ PDF ไม่เกิน 45 MB" : ""].filter(Boolean).join(" · ");

export const isVideoType = (mime: string | null | undefined) => TYPES[mime ?? ""]?.kind === "video";
export const isPdfType = (mime: string | null | undefined) => mime === "application/pdf";

/** "4.2 MB" / "380 KB" — the size shown next to a document on /downloads */
export const formatBytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));

/** The format the file's first bytes say it is, or null */
async function sniff(file: File): Promise<string | null> {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (b.length < 12) return null;
  if (ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
    // HEIF family that is not AVIF (iPhone photos) — not accepted
    if (["heic", "heix", "hevc", "hevx", "msf1"].includes(brand)) return null;
    if (brand === "mif1") return file.type === "image/avif" ? "image/avif" : null;
    return "video/mp4";
  }
  return null;
}

export type AssetCheck = { ok: true; mime: string; ext: string; kind: AssetKind } | { ok: false; message: string };

export async function checkAsset(file: File, kinds: AssetKind[]): Promise<AssetCheck> {
  const declared = TYPES[file.type];
  if (!declared || !kinds.includes(declared.kind)) return { ok: false, message: `ไฟล์ชนิดนี้ใช้ไม่ได้ — ${hintFor(kinds)}` };
  if (file.size === 0) return { ok: false, message: "ไฟล์ว่างเปล่า" };
  const limit = LIMIT[declared.kind];
  if (file.size > limit.bytes) return { ok: false, message: limit.message };
  const actual = await sniff(file).catch(() => null);
  if (actual !== file.type) return { ok: false, message: "เนื้อหาของไฟล์ไม่ตรงกับชนิดไฟล์ กรุณาเลือกไฟล์ที่ถูกต้อง" };
  return { ok: true, mime: file.type, ext: declared.ext, kind: declared.kind };
}

/** "docs" holds PDF only, and a PDF goes nowhere else (migration 008). "library" = pictures uploaded on /admin/media (010). */
export type AssetFolder = "news" | "home" | "businesses" | "ventures" | "about" | "foundation" | "global" | "library" | "docs";

export interface UploadedAsset {
  path: string;
  url: string;
  mime: string;
  /** The file's row in the media library; null when it could not be listed (e.g. migration 010 not run yet) */
  listed: MediaFileRow | null;
  /** Why it could not be listed (the database's own words), else null */
  listError: string | null;
}

/** The name shown in the media library: the user's own file name as plain text (Thai is fine) */
export const displayName = (name: string) => sanitizeText(name.normalize("NFC")).slice(0, 200) || "file";

/** Lists an uploaded file in the media library. Never throws: the upload itself has already succeeded. */
async function listInLibrary(path: string, file: File, mime: string): Promise<{ row: MediaFileRow | null; error: string | null }> {
  const { data, error } = await getSupabase()
    .from("media_files")
    .insert({ path, original_name: displayName(file.name), mime_type: mime, size_bytes: file.size })
    .select()
    .single();
  // errorText logs the raw error and keeps what the database said, for the caller's toast
  return error ? { row: null, error: errorText(error) } : { row: data as MediaFileRow, error: null };
}

/** Checks the file again, then uploads it under a random name. Throws an Error with a Thai message. */
export async function uploadAsset(file: File, folder: AssetFolder, kinds: AssetKind[]): Promise<UploadedAsset> {
  const check = await checkAsset(file, kinds);
  if (!check.ok) throw new Error(check.message);
  if ((check.kind === "pdf") !== (folder === "docs")) throw new Error("ไฟล์ชนิดนี้ใช้กับช่องนี้ไม่ได้");
  const bucket = getSupabase().storage.from(ASSET_BUCKET);
  const path = `${folder}/${crypto.randomUUID()}.${check.ext}`;
  const { error } = await bucket.upload(path, file, { contentType: check.mime, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`อัปโหลดไฟล์ไม่สำเร็จ: ${error.message}`);
  const listed = await listInLibrary(path, file, check.mime);
  return { path, url: bucket.getPublicUrl(path).data.publicUrl, mime: check.mime, listed: listed.row, listError: listed.error };
}
