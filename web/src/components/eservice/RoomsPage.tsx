"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { bookRoom, cancelBooking, fetchBookingsBetween, fetchRooms, serviceErrorText, type Booking, type Room } from "@/lib/eservice/services";
import { longDate } from "@/lib/eservice/calendar";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { addDays, BookingMonth, clockNow, listRange, Pager, type MonthEntry } from "./BookingMonth";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import { ConfirmDialog, Modal, Panel } from "./overlay";

/* /eservice/services/rooms — month view of every booking, the booking form, and
   the filterable list. Layout and colours follow the design "service จองห้อง". */

/** 08:00 … 19:00 in half hours */
const SLOTS = Array.from({ length: 23 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const PAGE_SIZE = 10;

const hm = (time: string) => time.slice(0, 5);
const span = (b: Booking) => `${hm(b.start_time)} - ${hm(b.end_time)}`;
const roomName = (b: Booking) => b.room?.name ?? "ห้องประชุม";
export default function RoomsPage() {
  const { employee } = useEservice();
  const [view, setView] = useState<"calendar" | "list">("calendar");
  /** The day the booking form opens on; null = closed */
  const [booking, setBooking] = useState<string | null>(null);
  const [detail, setDetail] = useState<Booking | null>(null);
  /** Changes after booking or cancelling, so both views read again */
  const [version, setVersion] = useState(0);
  const rooms = useLoad(useCallback(() => fetchRooms(), []));
  const off = !rooms.loading && !rooms.error && rooms.data === null;
  const today = bangkokToday();
  const canBook = Boolean(employee) && !off && Boolean(rooms.data?.some((r) => r.is_active));

  const load = useCallback(async (from: string, to: string): Promise<MonthEntry[] | null> => {
    const rows = await fetchBookingsBetween(from, to);
    return rows && rows.filter((b) => b.status === "confirmed").map((b) => ({
      id: b.id,
      from: b.booking_date,
      to: b.booking_date,
      time: hm(b.start_time),
      tag: roomName(b),
      title: b.title,
      detail: `${formatDate(b.booking_date)} · ${span(b)} · ${roomName(b)}`,
      open: () => setDetail(b),
    }));
  }, []);
  const changed = () => setVersion((v) => v + 1);
  const closeDetail = useCallback(() => setDetail(null), []);
  const bookButton = employee && (
    <button type="button" className={BTN_ACCENT} disabled={!canBook} onClick={() => setBooking(today)}>
      <Plus className="h-4 w-4" aria-hidden /> จองห้อง
    </button>
  );

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">{view === "list" ? "รายการจองห้องประชุม" : "จองห้องประชุม"}</h1>
        {view === "list" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={() => setView("calendar")}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> ปฏิทิน
            </button>
            {bookButton}
          </div>
        )}
      </header>

      {off && <p className="mb-3 rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">ระบบจองห้องประชุมยังไม่เปิดใช้งาน — ยังจองไม่ได้ (รอติดตั้งฐานข้อมูล)</p>}
      {rooms.error && <div className="mb-3"><ErrorNote message={rooms.error} onRetry={rooms.reload} /></div>}

      {view === "calendar" ? (
        <BookingMonth load={load} version={version} noun="ห้อง" onList={() => setView("list")} action={bookButton} onBook={canBook ? setBooking : null} />
      ) : (
        <BookingList version={version} rooms={rooms.data ?? []} onOpen={setDetail} />
      )}

      {booking && employee && <BookingForm date={booking} rooms={(rooms.data ?? []).filter((r) => r.is_active)} onClose={() => setBooking(null)} onBooked={changed} />}
      {detail && <Detail booking={detail} onClose={closeDetail} onChanged={changed} />}
    </>
  );
}

/* ---------------- Booking form ---------------- */

function BookingForm({ date, rooms, onClose, onBooked }: { date: string; rooms: Room[]; onClose: () => void; onBooked: () => void }) {
  const toast = useToast();
  const today = bangkokToday();
  const [title, setTitle] = useState("");
  const [roomId, setRoomId] = useState("");
  const [day, setDay] = useState(date < today ? today : date);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [attendees, setAttendees] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const taken = useLoad(useCallback(async () => ({ day, rows: (await fetchBookingsBetween(day, day)) ?? [] }), [day]));

  const room = rooms.find((r) => r.id === roomId);
  const ofRoom = (taken.data?.day === day ? taken.data.rows : []).filter((b) => b.room_id === roomId && b.status === "confirmed");
  const starts = SLOTS.slice(0, -1).filter((t) => day !== today || t > clockNow());
  const clash = start && end ? ofRoom.find((b) => start < hm(b.end_time) && end > hm(b.start_time)) : undefined;
  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: "", form: "" }));

  const submit = async () => {
    const people = attendees ? Number(attendees) : null;
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = "กรุณากรอกหัวข้อการประชุม";
    if (!room) found.room = "กรุณาเลือกห้องประชุม";
    if (!day || day < today || day > addDays(today, 180)) found.day = "เลือกได้ตั้งแต่วันนี้ ล่วงหน้าไม่เกิน 180 วัน";
    if (!start || !starts.includes(start)) found.start = "กรุณาเลือกเวลาเริ่ม";
    if (!end || end <= start) found.end = "เวลาสิ้นสุดต้องหลังเวลาเริ่ม";
    if (people !== null && (!Number.isInteger(people) || people < 1)) found.attendees = "กรอกเป็นจำนวนคน";
    else if (room && people !== null && people > room.capacity) found.attendees = `${room.name} รับได้ ${room.capacity} คน`;
    if (clash) found.form = `เวลาซ้อนกับการจอง ${span(clash)} · ${clash.title}`;
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      await bookRoom({ roomId, date: day, start, end, title: title.trim(), attendees: people, note: note.trim() });
      toast(true, "จองห้องประชุมเรียบร้อยแล้ว");
      onBooked();
      onClose();
    } catch (err) {
      // Someone else may have taken the time while the form was open
      setErrors({ form: serviceErrorText(err) });
      taken.reload();
      setBusy(false);
    }
  };

  return (
    <Modal title="จองห้องประชุม" onClose={busy ? () => {} : onClose}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-3">
        <Field id="bk-title" label="หัวข้อการประชุม" required error={errors.title}>
          <input id="bk-title" className={PILL} maxLength={120} placeholder="เช่น ประชุมทีมการตลาด" value={title} onChange={(e) => { setTitle(e.target.value); clear("title"); }} />
        </Field>
        <Field id="bk-room" label="ห้องประชุม" required error={errors.room}>
          <select id="bk-room" className={PILL} value={roomId} onChange={(e) => { setRoomId(e.target.value); clear("room"); }}>
            <option value="">เลือกห้องประชุม</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (รับได้ {r.capacity} คน)
              </option>
            ))}
          </select>
        </Field>
        <Field id="bk-date" label="วันที่" required error={errors.day}>
          <DateField id="bk-date" label="วันที่" value={day} min={today} max={addDays(today, 180)} onChange={(v) => { setDay(v); clear("day"); }} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="bk-start" label="เวลาที่เริ่ม" required error={errors.start}>
            <select id="bk-start" className={PILL} value={start} onChange={(e) => { setStart(e.target.value); if (end && end <= e.target.value) setEnd(""); clear("start"); }}>
              <option value="">--:--</option>
              {starts.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field id="bk-end" label="เวลาที่สิ้นสุด" required error={errors.end}>
            <select id="bk-end" className={PILL} value={end} onChange={(e) => { setEnd(e.target.value); clear("end"); }}>
              <option value="">--:--</option>
              {SLOTS.filter((t) => t > (start || SLOTS[0])).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        {roomId && ofRoom.length > 0 && <p className={`rounded-xl px-3 py-2 text-[13px] ${clash ? "bg-[#FCEBEB] text-[#8A1F1F]" : "bg-[#F1F3F8] text-[#4B5466]"}`}>จองแล้ว: {ofRoom.map(span).join(", ")}</p>}
        <Field id="bk-people" label="จำนวนผู้เข้าร่วม" error={errors.attendees}>
          <input id="bk-people" type="number" min={1} max={room?.capacity ?? 1000} inputMode="numeric" className={PILL} placeholder="จำนวนผู้เข้าร่วมการประชุม" value={attendees} onChange={(e) => { setAttendees(e.target.value); clear("attendees"); }} />
        </Field>
        <Field id="bk-note" label="หมายเหตุ">
          <input id="bk-note" className={PILL} maxLength={500} placeholder="เช่น อุปกรณ์ที่ต้องใช้" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {errors.form && <p className="text-[14px] text-[#A3271B]" role="alert">{errors.form}</p>}
        <p className="text-[12.5px] text-[#5F6A80]">ชื่อและเบอร์โทรในโปรไฟล์ของคุณจะแสดงให้พนักงานเห็น เพื่อติดต่อขอสลับห้อง</p>
        <div className="flex justify-center gap-3 pt-1">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-[#E5807A] px-6 py-2 font-kanit text-[#B3261E] hover:bg-[#FCEFEC] focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
            ยกเลิก
          </button>
          <button type="submit" disabled={busy} className={BTN_ACCENT}>
            {busy ? "กำลังจอง…" : "ยืนยันการจอง"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- One booking ---------------- */

function Detail({ booking: b, onClose, onChanged }: { booking: Booking; onClose: () => void; onChanged: () => void }) {
  const { employee, hr } = useEservice();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancellable = b.status === "confirmed" && b.booking_date >= bangkokToday() && (hr || b.booked_by === employee?.id);

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelBooking(b.id);
      toast(true, "ยกเลิกการจองแล้ว");
      onChanged();
      onClose();
    } catch (err) {
      toast(false, serviceErrorText(err));
      setBusy(false);
      setConfirming(false);
    }
  };

  const lines: [string, ReactNode][] = [
    ["ห้อง", roomName(b)],
    ["วันที่", longDate(b.booking_date)],
    ["เวลา", span(b)],
    ["ผู้จอง", b.booker_name],
    ["เบอร์ติดต่อ", b.booker_phone ? <a className="text-[#514898] underline" href={`tel:${b.booker_phone}`}>{b.booker_phone}</a> : "–"],
    ["ผู้เข้าร่วม", b.attendees ? `${b.attendees} คน` : "–"],
    ["หมายเหตุ", b.note || "–"],
    ["สถานะ", b.status === "confirmed" ? "ยืนยันแล้ว" : "ยกเลิกแล้ว"],
  ];
  return (
    <>
      <Panel title={b.title} onClose={confirming ? () => {} : onClose}>
        <dl className="space-y-2.5 text-[15px]">
          {lines.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="shrink-0 font-semibold">{label}</dt>
              <dd className="min-w-0 break-words text-right text-[#172033]/75">{value}</dd>
            </div>
          ))}
        </dl>
        {cancellable && (
          <button type="button" onClick={() => setConfirming(true)} className="mt-5 w-full rounded-full border border-[#E5807A] px-4 py-2 font-kanit text-[#B3261E] hover:bg-[#FCEFEC]">
            ยกเลิกการจอง
          </button>
        )}
      </Panel>
      {confirming && <ConfirmDialog title="ยกเลิกการจองนี้?" text={`${roomName(b)} ${formatDate(b.booking_date)} ${span(b)}`} confirmLabel="ยกเลิกการจอง" busy={busy} onConfirm={cancel} onCancel={() => setConfirming(false)} />}
    </>
  );
}

/* ---------------- List ---------------- */

function BookingList({ version, rooms, onOpen }: { version: number; rooms: Room[]; onOpen: (b: Booking) => void }) {
  const today = bangkokToday();
  const [from, setFrom] = useState(() => listRange(today)[0]);
  const [to, setTo] = useState(() => listRange(today)[1]);
  const [roomId, setRoomId] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(useCallback(async () => ({ version, rows: (await fetchBookingsBetween(from, to)) ?? [] }), [from, to, version]));

  const text = query.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter(
    (b) => (!roomId || b.room_id === roomId) && (!status || b.status === status) && (!text || [b.title, b.booker_name, b.booker_phone ?? "", roomName(b)].some((v) => v.toLowerCase().includes(text))),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const first = () => setPage(1);

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-[150px]"><DateField id="ls-from" label="ตั้งแต่วันที่" value={from} onChange={(v) => { if (!v) return; setFrom(v); if (to < v) setTo(v); first(); }} /></div>
          <span aria-hidden>-</span>
          <div className="min-w-0 flex-1 sm:w-[150px]"><DateField id="ls-to" label="ถึงวันที่" value={to} min={from} onChange={(v) => { if (!v) return; setTo(v); first(); }} /></div>
        </div>
        <select aria-label="ห้องประชุม" className={`${PILL} !w-auto flex-1 sm:flex-none`} value={roomId} onChange={(e) => { setRoomId(e.target.value); first(); }}>
          <option value="">ทุกห้อง</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <select aria-label="สถานะ" className={`${PILL} !w-auto flex-1 sm:flex-none`} value={status} onChange={(e) => { setStatus(e.target.value); first(); }}>
          <option value="">ทุกสถานะ</option>
          <option value="confirmed">ยืนยันแล้ว</option>
          <option value="cancelled">ยกเลิกแล้ว</option>
        </select>
        <label className="relative w-full sm:ml-auto sm:w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F98AB]" aria-hidden />
          <input aria-label="ค้นหาการจอง" className={`${PILL} !pl-9`} placeholder="ค้นหาการจอง" value={query} onChange={(e) => { setQuery(e.target.value); first(); }} />
        </label>
      </div>

      {error ? <div className="mt-3"><ErrorNote message={error} onRetry={reload} /></div> : loading ? <Spinner /> : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[14px]">
              <thead>
                <tr className="bg-[#6258AE] text-white">
                  {["หัวข้อ", "ห้อง", "ผู้จอง", "เบอร์ติดต่อ", "วันที่", "เวลา", "ผู้เข้าร่วม"].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-kanit font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((b) => (
                  <tr key={b.id} onClick={() => onOpen(b)} className="cursor-pointer border-b border-[#EEF0F6] hover:bg-[#F6F5FD]">
                    <td className="px-3 py-3">
                      <button type="button" className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]">{b.title}</button>
                      {b.status === "cancelled" && <span className="ml-2 whitespace-nowrap rounded-full bg-[#EEF0F4] px-2 text-[12px] text-[#4B5466]">ยกเลิกแล้ว</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{roomName(b)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{b.booker_name}</td>
                    <td className="whitespace-nowrap px-3 py-3">{b.booker_phone || "–"}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatDate(b.booking_date)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{span(b)}</td>
                    <td className="px-3 py-3 text-center">{b.attendees ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && <p className="py-8 text-center text-[#5F6A80]">ไม่พบการจองตามตัวกรอง</p>}
          <Pager current={current} pages={pages} onPage={setPage} />
        </>
      )}
    </section>
  );
}
