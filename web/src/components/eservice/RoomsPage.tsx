"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Plus, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { bookRoom, cancelBooking, fetchBookingsBetween, fetchRooms, serviceErrorText, type Booking, type Room } from "@/lib/eservice/services";
import { isoDay, longDate } from "@/lib/eservice/calendar";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, PILL } from "./fields";
import { ConfirmDialog, Modal, Panel, TiltCard } from "./overlay";

/* /eservice/services/rooms — month view of every booking, the booking form, and
   the filterable list. Layout and colours follow the design "service จองห้อง". */

const WEEKDAYS = [["อา", "อาทิตย์"], ["จ", "จันทร์"], ["อ", "อังคาร"], ["พ", "พุธ"], ["พฤ", "พฤหัสบดี"], ["ศ", "ศุกร์"], ["ส", "เสาร์"]];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("th-TH", { month: "long" }));
/** 08:00 … 19:00 in half hours */
const SLOTS = Array.from({ length: 23 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const PAGE_SIZE = 10;

const hm = (time: string) => time.slice(0, 5);
const span = (b: Booking) => `${hm(b.start_time)} - ${hm(b.end_time)}`;
const roomName = (b: Booking) => b.room?.name ?? "ห้องประชุม";
/** The time in Bangkok, "HH:MM" */
const clockNow = () => new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const lastOfMonth = (y: number, m: number) => isoDay(y, m, new Date(y, m + 1, 0).getDate());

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
        <Month version={version} onList={() => setView("list")} bookButton={bookButton} onOpen={setDetail} onBook={canBook ? setBooking : null} />
      ) : (
        <BookingList version={version} rooms={rooms.data ?? []} onOpen={setDetail} />
      )}

      {booking && employee && <BookingForm date={booking} rooms={(rooms.data ?? []).filter((r) => r.is_active)} onClose={() => setBooking(null)} onBooked={changed} />}
      {detail && <Detail booking={detail} onClose={closeDetail} onChanged={changed} />}
    </>
  );
}

/* ---------------- Calendar ---------------- */

function Month({ version, onList, bookButton, onOpen, onBook }: { version: number; onList: () => void; bookButton: ReactNode; onOpen: (b: Booking) => void; onBook: ((date: string) => void) | null }) {
  const today = bangkokToday();
  const thisYear = Number(today.slice(0, 4));
  const years = [thisYear - 1, thisYear, thisYear + 1];
  const [shown, setShown] = useState(() => ({ y: thisYear, m: Number(today.slice(5, 7)) - 1, turn: "" }));
  const [day, setDay] = useState<string | null>(null);
  const { y, m } = shown;
  const { data, error, reload } = useLoad(
    useCallback(async () => ({ key: `${y}-${m}`, rows: (await fetchBookingsBetween(isoDay(y, m, 1), lastOfMonth(y, m))) ?? [], version }), [y, m, version]),
  );
  const bookings = data?.key === `${y}-${m}` ? data.rows.filter((b) => b.status === "confirmed") : [];
  const of = (date: string) => bookings.filter((b) => b.booking_date === date);

  const offset = new Date(y, m, 1).getDay();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
    const date = isoDay(y, m, i + 1);
    return { n: i + 1, date, list: of(date), weekend: (offset + i) % 7 === 0 || (offset + i) % 7 === 6 };
  });
  const index = (y - years[0]) * 12 + m;
  const go = (next: number) => {
    const i = Math.min(Math.max(next, 0), years.length * 12 - 1);
    if (i !== index) setShown({ y: years[0] + Math.floor(i / 12), m: i % 12, turn: i > index ? "es-turn-next" : "es-turn-prev" });
  };
  const closeDay = useCallback(() => setDay(null), []);
  const plain = "cursor-pointer rounded-lg bg-transparent py-1 font-kanit text-[17px] font-medium hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
  const arrow = "grid h-9 w-9 place-items-center rounded-full border border-[#D5DBEA] bg-white hover:bg-[#F1F3F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35";

  return (
    <>
      {error && <div className="mb-3"><ErrorNote message={error} onRetry={reload} /></div>}
      <p aria-live="polite" className="sr-only">{`${MONTHS[m]} ${y + 543}`}</p>
      <TiltCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button type="button" className={arrow} aria-label="เดือนก่อน" disabled={index === 0} onClick={() => go(index - 1)}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <select aria-label="เดือน" className={plain} value={m} onChange={(e) => go((y - years[0]) * 12 + Number(e.target.value))}>
              {MONTHS.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="ปี พ.ศ." className={plain} value={y} onChange={(e) => go((Number(e.target.value) - years[0]) * 12 + m)}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year + 543}
                </option>
              ))}
            </select>
            <button type="button" className={arrow} aria-label="เดือนถัดไป" disabled={index === years.length * 12 - 1} onClick={() => go(index + 1)}>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={onList}>
              รายการจอง
            </button>
            {bookButton}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 px-1 md:gap-2 md:px-2.5" aria-hidden>
          {WEEKDAYS.map(([short, full]) => (
            <span key={short} className="rounded-xl bg-gradient-to-b from-[#62E6D7] to-[#35CFC0] py-1.5 text-center font-kanit text-[13px] font-medium text-[#0B2F4A] shadow-[0_6px_12px_-7px_rgba(20,140,128,0.8),inset_0_1px_0_rgba(255,255,255,0.55)] md:text-[15px]">
              <span className="md:hidden">{short}</span>
              <span className="hidden md:inline">{full}</span>
            </span>
          ))}
        </div>
        <div className="mt-2 rounded-2xl bg-[#F3F4F8] p-1 md:p-2.5">
          <div key={`${y}-${m}`} className={`grid grid-cols-7 gap-1 md:gap-2 ${shown.turn}`}>
            {Array.from({ length: offset }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {days.map(({ n, date, list, weekend }) => (
              <div key={date} className={`es-cell relative h-12 min-w-0 rounded-xl p-1 shadow-[0_1px_2px_rgba(23,41,94,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(23,41,94,0.45)] md:h-[108px] md:p-1.5 ${date === today ? "bg-[#DFF7F4] ring-2 ring-[#2BBFB0]" : "bg-white"}`}>
                <button type="button" onClick={() => setDay(date)} aria-current={date === today ? "date" : undefined} aria-label={`${longDate(date)} การจอง ${list.length} รายการ`} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[#C8A96A]" />
                <span aria-hidden className={`pointer-events-none relative block text-center text-[14px] md:text-left md:text-[16px] ${date === today ? "font-semibold text-[#0B6F66]" : weekend ? "text-[#8A93A8]" : ""}`}>{n}</span>
                <span aria-hidden className="pointer-events-none relative mt-0.5 flex justify-center gap-[3px] md:hidden">
                  {list.slice(0, 4).map((b) => (
                    <span key={b.id} className="h-[6px] w-[6px] rounded-full bg-[#1FA99B]" />
                  ))}
                </span>
                <span className="relative mt-0.5 hidden min-w-0 space-y-0.5 md:block">
                  {list.slice(0, list.length > 2 ? 1 : 2).map((b) => (
                    <button key={b.id} type="button" onClick={() => onOpen(b)} title={`${span(b)} ${roomName(b)} · ${b.title}`} className="block w-full rounded-md bg-[#43DCCD] px-1.5 py-0.5 text-left text-[11px] leading-[15px] text-[#08263F] hover:bg-[#2FCBBC] focus-visible:outline-2 focus-visible:outline-[#17295E]">
                      <span className="flex items-center justify-between gap-1">
                        <span className="flex shrink-0 items-center gap-0.5">
                          <Clock className="h-2.5 w-2.5" aria-hidden /> {hm(b.start_time)}
                        </span>
                        <span className="min-w-0 truncate">{roomName(b)}</span>
                      </span>
                      <span className="block truncate font-semibold">{b.title}</span>
                    </button>
                  ))}
                  {list.length > 2 && <span aria-hidden className="pointer-events-none block text-[11px] text-[#5F6A80]">+{list.length - 1} รายการ</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </TiltCard>

      {/* Phones: the grid shows dots only, so the bookings are listed underneath */}
      <section aria-label="การจองของเดือนนี้" className="mt-4 space-y-2 md:hidden">
        {bookings.length === 0 && <p className="text-[14px] text-[#5F6A80]">เดือนนี้ยังไม่มีการจอง</p>}
        {bookings.map((b) => (
          <BookingRow key={b.id} booking={b} withDate onOpen={onOpen} />
        ))}
      </section>

      {day && (
        <Panel title={longDate(day)} onClose={closeDay}>
          {of(day).length === 0 ? <p className="text-[#5F6A80]">ยังไม่มีการจอง</p> : (
            <div className="space-y-2">
              {of(day).map((b) => (
                <BookingRow key={b.id} booking={b} onOpen={(x) => { setDay(null); onOpen(x); }} />
              ))}
            </div>
          )}
          {onBook && day >= today && day <= addDays(today, 180) && (
            <button type="button" className={`${BTN_ACCENT} mt-5 w-full`} onClick={() => { setDay(null); onBook(day); }}>
              <Plus className="h-4 w-4" aria-hidden /> จองห้องในวันนี้
            </button>
          )}
        </Panel>
      )}
    </>
  );
}

function BookingRow({ booking, withDate, onOpen }: { booking: Booking; withDate?: boolean; onOpen: (b: Booking) => void }) {
  return (
    <button type="button" onClick={() => onOpen(booking)} className="block w-full rounded-xl border-l-4 border-[#2BBFB0] bg-white px-3 py-2 text-left shadow-sm hover:bg-[#F3FCFB]">
      <span className="block text-[13px] text-[#5F6A80]">
        {withDate && `${formatDate(booking.booking_date)} · `}
        {span(booking)} · {roomName(booking)}
      </span>
      <span className="block break-words font-kanit text-[15px]">{booking.title}</span>
    </button>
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

function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-[15px]">
        {label}
        {required && <span className="text-[#C73333]"> *</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[13px] text-[#A3271B]" role="alert">{error}</p>}
    </div>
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

/** 1 … 4 5 6 … 12 */
function pageNumbers(current: number, total: number): (number | "…")[] {
  const keep = [...new Set([1, current - 1, current, current + 1, total])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  return keep.flatMap((n, i) => (i > 0 && n - keep[i - 1] > 1 ? (["…", n] as (number | "…")[]) : [n]));
}

function BookingList({ version, rooms, onOpen }: { version: number; rooms: Room[]; onOpen: (b: Booking) => void }) {
  const today = bangkokToday();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  /** To the end of next month, so what has been booked ahead shows */
  const [to, setTo] = useState(() => {
    const month = Number(today.slice(5, 7));
    return lastOfMonth(Number(today.slice(0, 4)) + (month === 12 ? 1 : 0), month % 12);
  });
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
  const step = "grid h-9 min-w-9 place-items-center rounded-lg px-2 text-[14px] hover:bg-[#F1F3F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35";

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
          {pages > 1 && (
            <nav aria-label="หน้าของรายการ" className="mt-4 flex flex-wrap items-center justify-center gap-1">
              <button type="button" className={step} aria-label="หน้าก่อน" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
              {pageNumbers(current, pages).map((n, i) =>
                n === "…" ? <span key={`gap-${i}`} className="px-1">…</span> : (
                  <button key={n} type="button" aria-current={n === current ? "page" : undefined} className={`${step} ${n === current ? "bg-[#E7E5F6] font-semibold" : ""}`} onClick={() => setPage(n)}>{n}</button>
                ),
              )}
              <button type="button" className={step} aria-label="หน้าถัดไป" disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
