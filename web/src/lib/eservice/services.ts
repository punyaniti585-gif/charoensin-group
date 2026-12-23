import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText, ATTACHMENT_ACCEPT } from "./api";

/* ==========================================================================
   E-Service "บริการ": helpdesk and meeting rooms (022), company cars (023).
   Reading goes through row level security; every change is a function call.
   Until the migration has been run, the fetch functions answer null = "not open yet".
   ========================================================================== */

export type TicketCategory = "it_repair" | "software" | "access" | "other";
export type TicketStatus = "new" | "in_progress" | "resolved" | "cancelled";
export const CATEGORY_LABEL: Record<TicketCategory, string> = { it_repair: "แจ้งซ่อมอุปกรณ์ IT", software: "ปัญหาระบบ/ซอฟต์แวร์", access: "ขอสิทธิ์ใช้งาน", other: "อื่นๆ" };
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = { new: "รอรับเรื่อง", in_progress: "กำลังดำเนินการ", resolved: "เสร็จสิ้น", cancelled: "ยกเลิก" };

export interface Ticket {
  id: string;
  ticket_no: string;
  requester_id: string;
  on_behalf_of: string | null;
  category: TicketCategory;
  details: string;
  attachment_path: string | null;
  status: TicketStatus;
  response_note: string | null;
  created_at: string;
  requester?: { full_name_th: string; employee_code: string } | null;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  location: string | null;
  capacity: number;
  is_active: boolean;
}

export interface Booking {
  id: string;
  room_id: string;
  booked_by: string;
  booker_name: string;
  booker_phone: string | null;
  title: string;
  booking_date: string;
  /** "HH:MM:SS" */
  start_time: string;
  end_time: string;
  attendees: number | null;
  note: string | null;
  status: "confirmed" | "cancelled";
  room?: { name: string } | null;
}

const BUCKET = "helpdesk-attachments";

/** The table or function is not there: the migration has not been run */
const notThere = (error: unknown) => ["PGRST205", "PGRST202", "42P01", "42883"].includes((error as { code?: string } | null)?.code ?? "");

function listOrOff<T>(res: { data: unknown; error: unknown }): T[] | null {
  if (res.error) {
    if (notThere(res.error)) return null;
    throw res.error;
  }
  return res.data as T[];
}

function done(res: { error: unknown }) {
  if (res.error) throw res.error;
}

export function serviceErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const known: [string, string][] = [
    ["CSG_BAD_CATEGORY", "กรุณาเลือกหัวข้อบริการ"],
    ["CSG_BAD_DETAILS", "กรุณากรอกรายละเอียด (ไม่เกิน 2,000 ตัวอักษร)"],
    ["CSG_TOO_MANY", "คุณมีคำขอที่ยังไม่ปิดครบ 20 รายการแล้ว"],
    ["CSG_BAD_ROOM", "ไม่พบห้องนี้ หรือปิดให้จองแล้ว"],
    ["CSG_BAD_TIME", "วันหรือเวลาไม่ถูกต้อง — จองย้อนหลังไม่ได้ และจองล่วงหน้าได้ไม่เกิน 180 วัน"],
    ["CSG_BAD_TITLE", "กรุณากรอกหัวข้อการประชุม (ไม่เกิน 120 ตัวอักษร)"],
    ["CSG_OVER_CAPACITY", "จำนวนผู้เข้าร่วมเกินความจุของห้อง"],
    ["CSG_TERMS", "กรุณายอมรับเงื่อนไขให้ครบทั้ง 4 ข้อ"],
    ["CSG_BAD_VEHICLE", "ไม่พบรถคันนี้ หรือปิดให้จองแล้ว"],
    ["CSG_BAD_DESTINATION", "กรุณาระบุปลายทาง (ไม่เกิน 200 ตัวอักษร)"],
    ["CSG_BAD_PURPOSE", "กรุณาระบุจุดประสงค์ (ไม่เกิน 300 ตัวอักษร)"],
    ["CSG_VEHICLE_TAKEN", "รถคันนี้ถูกจองในช่วงเวลานี้แล้ว กรุณาเลือกเวลาหรือรถคันอื่น"],
    ["CSG_ROOM_TAKEN", "ช่วงเวลานี้มีคนจองห้องนี้แล้ว กรุณาเลือกเวลาหรือห้องอื่น"],
  ];
  const hit = known.find(([code]) => msg.includes(code));
  return hit ? hit[1] : eserviceErrorText(error);
}

/* ---------------- Helpdesk ---------------- */

export async function fetchMyTickets(employeeId: string): Promise<Ticket[] | null> {
  return listOrOff(await getSupabase().from("helpdesk_tickets").select("*").eq("requester_id", employeeId).order("created_at", { ascending: false }).limit(100));
}

/** Everyone's requests: row level security gives these to admin only */
export async function fetchAllTickets(): Promise<Ticket[] | null> {
  return listOrOff(await getSupabase().from("helpdesk_tickets").select("*, requester:employees(full_name_th, employee_code)").order("created_at", { ascending: false }).limit(300));
}

export async function uploadHelpdeskFile(employeeId: string, file: File): Promise<string> {
  if (!ATTACHMENT_ACCEPT.split(",").includes(file.type)) throw new Error("CSG_BAD_ATTACHMENT");
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const path = `${employeeId}/${crypto.randomUUID()}.${ext}`;
  done(await getSupabase().storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false }));
  return path;
}

/** A link to the file that works for one minute (the bucket is private) */
export async function helpdeskFileUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function openTicket(form: { category: TicketCategory; details: string; onBehalfOf: string; attachmentPath: string | null }): Promise<string> {
  const res = await getSupabase().rpc("eservice_open_ticket", {
    p_category: form.category,
    p_details: form.details,
    p_on_behalf_of: form.onBehalfOf || null,
    p_attachment_path: form.attachmentPath,
  });
  done(res);
  return (res.data as { ticket_no: string }).ticket_no;
}

export async function updateTicket(id: string, status: TicketStatus, note: string): Promise<void> {
  done(await getSupabase().rpc("eservice_update_ticket", { p_id: id, p_status: status, p_note: note || null }));
}

/* ---------------- Meeting rooms ---------------- */

export async function fetchRooms(): Promise<Room[] | null> {
  return listOrOff(await getSupabase().from("meeting_rooms").select("*").order("code"));
}

export async function fetchBookingsBetween(from: string, to: string): Promise<Booking[] | null> {
  return listOrOff(
    await getSupabase()
      .from("room_bookings")
      .select("*, room:meeting_rooms(name)")
      .gte("booking_date", from)
      .lte("booking_date", to)
      .order("booking_date")
      .order("start_time")
      .limit(1000),
  );
}

export async function bookRoom(form: { roomId: string; date: string; start: string; end: string; title: string; attendees: number | null; note: string }): Promise<void> {
  done(
    await getSupabase().rpc("eservice_book_room", {
      p_room_id: form.roomId,
      p_date: form.date,
      p_start: form.start,
      p_end: form.end,
      p_title: form.title,
      p_attendees: form.attendees,
      p_note: form.note || null,
    }),
  );
}

export async function cancelBooking(id: string): Promise<void> {
  done(await getSupabase().rpc("eservice_cancel_booking", { p_id: id }));
}

/* ---------------- Company cars (migration 023) ---------------- */

export interface Vehicle {
  id: string;
  code: string;
  model: string;
  plate: string;
  color: string | null;
  seats: number | null;
  photo_path: string | null;
  is_active: boolean;
  /** A link to the photo that works for an hour (the bucket is private) */
  photo_url?: string;
}

export interface VehicleBooking {
  id: string;
  vehicle_id: string;
  booked_by: string;
  booker_name: string;
  booker_phone: string | null;
  destination: string;
  purpose: string;
  assigned_by: string | null;
  companions: string | null;
  /** "YYYY-MM-DDTHH:MM:SS", Thailand local time */
  pickup_at: string;
  return_at: string;
  status: "confirmed" | "cancelled";
  vehicle?: { model: string; plate: string; color: string | null } | null;
}

export async function fetchVehicles(): Promise<Vehicle[] | null> {
  const cars = listOrOff<Vehicle>(await getSupabase().from("vehicles").select("*").order("code"));
  if (!cars) return null;
  const paths = cars.flatMap((c) => (c.photo_path ? [c.photo_path] : []));
  if (paths.length === 0) return cars;
  // A missing photo leaves the placeholder; it must not stop the page
  const { data } = await getSupabase().storage.from("vehicle-photos").createSignedUrls(paths, 3600);
  const urls = new Map((data ?? []).map((x) => [x.path, x.signedUrl]));
  return cars.map((c) => ({ ...c, photo_url: (c.photo_path && urls.get(c.photo_path)) || undefined }));
}

/** Every booking that touches the range, however long it is */
export async function fetchVehicleBookings(from: string, to: string): Promise<VehicleBooking[] | null> {
  return listOrOff(
    await getSupabase()
      .from("vehicle_bookings")
      .select("*, vehicle:vehicles(model, plate, color)")
      .lte("pickup_at", `${to}T23:59:59`)
      .gte("return_at", `${from}T00:00:00`)
      .order("pickup_at")
      .limit(1000),
  );
}

export async function bookVehicle(form: { vehicleId: string; pickup: string; ret: string; destination: string; purpose: string; assignedBy: string; companions: string; accepted: boolean }): Promise<void> {
  done(
    await getSupabase().rpc("eservice_book_vehicle", {
      p_vehicle_id: form.vehicleId,
      p_pickup: form.pickup,
      p_return: form.ret,
      p_destination: form.destination,
      p_purpose: form.purpose,
      p_accept_terms: form.accepted,
      p_assigned_by: form.assignedBy || null,
      p_companions: form.companions || null,
    }),
  );
}

export async function cancelVehicleBooking(id: string): Promise<void> {
  done(await getSupabase().rpc("eservice_cancel_vehicle_booking", { p_id: id }));
}
