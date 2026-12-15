import { ASSET_BUCKET } from "@/lib/live";
import { getSupabase } from "./supabase";
import type { MediaFileRow } from "./types";
import { checkAsset, uploadAsset, type AssetKind } from "./upload";

/* ==========================================================================
   Media library (/admin/media) — helpers
   --------------------------------------------------------------------------
   Files live in the public "site-assets" bucket; the list the back office
   works with is the media_files table (migration 010). Pictures go to the
   "library" folder and PDF files to "docs". Who may read, add or remove is
   decided by row level security and the storage policies, not here.
   ========================================================================== */

export const LIBRARY_KINDS: AssetKind[] = ["image", "pdf"];
/** A photo straight from a camera may be larger than the 5 MB limit — it is shrunk before the check */
export const RAW_IMAGE_MAX_BYTES = 25 * 1024 * 1024;

const COMPRESSIBLE = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 2560;
const QUALITY = 0.82;

export const isImage = (mime: string) => mime.startsWith("image/");

/**
 * Shrinks a photo in the browser: longest side 2560 px, re-encoded as WebP.
 * Returns the original file when that would not make it at least 10% smaller
 * (or the browser cannot decode / encode it). Transparency is kept.
 */
export async function compressImage(file: File): Promise<File> {
  if (!COMPRESSIBLE.includes(file.type) || file.size < 200 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", QUALITY));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size * 0.9) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

export interface LibraryUpload {
  row: MediaFileRow;
  /** Bytes before / after shrinking (equal when the file was sent as it is) */
  before: number;
  after: number;
}

/** Checks, optionally shrinks, uploads and lists one file. Throws an Error with a Thai message. */
export async function uploadToLibrary(original: File, compress: boolean): Promise<LibraryUpload> {
  if (original.type.startsWith("image/") && original.size > RAW_IMAGE_MAX_BYTES) throw new Error("รูปใหญ่เกิน 25 MB");
  const file = compress ? await compressImage(original) : original;
  const check = await checkAsset(file, LIBRARY_KINDS);
  if (!check.ok) throw new Error(check.message);
  const up = await uploadAsset(file, check.kind === "pdf" ? "docs" : "library", LIBRARY_KINDS);
  if (!up.listed) {
    // Uploaded but not listed: take the file back out so nothing is left behind unseen (best effort)
    await getSupabase().storage.from(ASSET_BUCKET).remove([up.path]);
    throw new Error(`บันทึกลงคลังสื่อไม่สำเร็จ — ${up.listError ?? "บัญชีนี้อาจไม่มีสิทธิ์ หรือยังไม่ได้รัน migration 010_media_library.sql"}`);
  }
  return { row: up.listed, before: original.size, after: file.size };
}

/**
 * Removes a file from the library: the row first (the database refuses it
 * while a page or a news story still uses the file), then the object itself.
 * Returns a warning when the row is gone but the object could not be removed.
 */
export async function removeFromLibrary(row: MediaFileRow): Promise<{ warning: string | null }> {
  const supabase = getSupabase();
  // `.select()` returns the deleted rows — none back means row level security refused it
  const { data, error } = await supabase.from("media_files").delete().eq("id", row.id).select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("NO_RIGHT");
  const { error: storageError } = await supabase.storage.from(ASSET_BUCKET).remove([row.path]);
  if (storageError) console.warn("[admin] media library: object not removed", storageError);
  return { warning: storageError ? "นำออกจากคลังแล้ว แต่ลบตัวไฟล์ใน Storage ไม่สำเร็จ" : null };
}
