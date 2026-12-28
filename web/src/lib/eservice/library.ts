import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText } from "./api";

/* ==========================================================================
   E-Service "คลังนโยบายและคู่มือ" (migration 027).
   Row level security gives an employee the current version of the documents in
   use, and HR / admin everything. Every change is a function call.
   ========================================================================== */

export const LIBRARY_CATEGORY = {
  work_rules: "ระเบียบการทำงาน",
  leave_benefits: "การลาและสวัสดิการ",
  safety: "ความปลอดภัย",
  it_privacy: "IT และข้อมูลส่วนบุคคล",
  handbook: "คู่มือการใช้งาน",
} as const;
export type LibraryCategory = keyof typeof LIBRARY_CATEGORY;
export const LIBRARY_CATEGORIES = Object.keys(LIBRARY_CATEGORY) as LibraryCategory[];

export interface LibraryVersion {
  id: string;
  label: string;
  effective_date: string;
  file_path: string;
  file_name: string;
  status: "draft" | "current" | "replaced";
  published_at: string | null;
  created_at: string;
}

export interface LibraryDocument {
  id: string;
  title: string;
  category: LibraryCategory;
  summary: string | null;
  keywords: string | null;
  retired_at: string | null;
  versions: LibraryVersion[];
}

export interface DocumentTexts {
  title: string;
  category: LibraryCategory;
  summary: string;
  keywords: string;
}

export interface NewVersion {
  label: string;
  effectiveDate: string;
  file: File;
}

const BUCKET = "library-files";
export const LIBRARY_MAX_BYTES = 20 * 1024 * 1024;

export const versionOf = (doc: LibraryDocument, status: "draft" | "current") => doc.versions.find((v) => v.status === status);

export function libraryErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const known: [string, string][] = [
    ["CSG_LIB_TITLE", "กรุณากรอกชื่อเอกสาร (ไม่เกิน 160 ตัวอักษร)"],
    ["CSG_LIB_CATEGORY", "กรุณาเลือกหมวด"],
    ["CSG_LIB_LABEL", "กรุณากรอกเลขฉบับ (ไม่เกิน 20 ตัวอักษร)"],
    ["CSG_LIB_DATE", "กรุณาเลือกวันที่มีผล"],
    ["CSG_LIB_FILE", "ไฟล์ไม่ถูกต้อง กรุณาเลือกไฟล์ PDF ใหม่"],
    ["CSG_LIB_HAS_DRAFT", "เอกสารนี้มีฉบับร่างอยู่แล้ว เผยแพร่หรือลบฉบับร่างก่อน"],
    ["CSG_LIB_SAME_LABEL", "เลขฉบับนี้ใช้ไปแล้ว กรุณาใช้เลขอื่น"],
    ["CSG_LIB_NOT_FOUND", "ไม่พบเอกสารนี้"],
    ["CSG_LIB_NO_DRAFT", "ไม่พบฉบับร่าง อาจถูกเผยแพร่หรือลบไปแล้ว"],
    ["CSG_LIB_RETIRED", "เอกสารนี้เลิกใช้แล้ว นำกลับมาใช้ก่อนจึงเผยแพร่ได้"],
    ["CSG_LIB_TOO_EARLY", "ยังไม่ถึงวันที่มีผล ฉบับเดิมยังใช้อยู่ กรุณาเผยแพร่ในวันที่มีผล"],
  ];
  return known.find(([code]) => msg.includes(code))?.[1] ?? eserviceErrorText(error);
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(name, args);
  if (error) throw error;
  return data as T;
}

/** Null = the tables of migration 027 are not there yet */
export async function fetchLibrary(): Promise<LibraryDocument[] | null> {
  const { data, error } = await getSupabase().from("library_documents").select("*, versions:library_versions(*)").order("title").limit(1000);
  if (error) {
    if (["PGRST205", "PGRST200", "42P01"].includes(error.code)) return null;
    throw error;
  }
  return data as LibraryDocument[];
}

/** "" = fine. Looks at the first bytes too: a renamed file is not a PDF. */
export async function pdfProblem(file: File): Promise<string> {
  if (file.size > LIBRARY_MAX_BYTES) return "ไฟล์ใหญ่เกิน 20 MB";
  const start = await file.slice(0, 5).text().catch(() => "");
  return file.type === "application/pdf" && start === "%PDF-" ? "" : "รองรับเฉพาะไฟล์ PDF";
}

/** Uploads the file, then stores the row. The file goes again when the row is refused. */
async function withFile<T>(file: File, store: (path: string) => Promise<T>): Promise<T> {
  const bucket = getSupabase().storage.from(BUCKET);
  const path = `${crypto.randomUUID()}.pdf`;
  const { error } = await bucket.upload(path, file, { contentType: "application/pdf", upsert: false });
  if (error) throw error;
  try {
    return await store(path);
  } catch (err) {
    await bucket.remove([path]).catch(() => undefined);
    throw err;
  }
}

const texts = (t: DocumentTexts) => ({ p_title: t.title, p_category: t.category, p_summary: t.summary, p_keywords: t.keywords });
const version = (v: NewVersion, path: string) => ({ p_label: v.label, p_effective: v.effectiveDate, p_path: path, p_file_name: v.file.name.slice(-200) });

export const addDocument = (t: DocumentTexts, v: NewVersion) => withFile(v.file, (path) => call<string>("eservice_library_add", { ...texts(t), ...version(v, path) }));
export const addVersion = (documentId: string, v: NewVersion) => withFile(v.file, (path) => call<null>("eservice_library_add_version", { p_document: documentId, ...version(v, path) }));
export const editDocument = (documentId: string, t: DocumentTexts) => call<null>("eservice_library_edit", { p_document: documentId, ...texts(t) });
export const publishDraft = (documentId: string) => call<null>("eservice_library_publish", { p_document: documentId });
export const retireDocument = (documentId: string, retired: boolean) => call<null>("eservice_library_retire", { p_document: documentId, p_retired: retired });

export async function deleteDraft(documentId: string): Promise<void> {
  const path = await call<string>("eservice_library_delete_draft", { p_document: documentId });
  // The row is gone already: a file left behind is out of everyone's sight
  await getSupabase().storage.from(BUCKET).remove([path]).catch(() => undefined);
}

/** A link that works for five minutes (the bucket is private; a long PDF is read in parts) */
export async function libraryFileUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}
