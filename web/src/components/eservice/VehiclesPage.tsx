"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ArrowLeft, Car, Plus, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { bookVehicle, cancelVehicleBooking, fetchVehicleBookings, fetchVehicles, serviceErrorText, type Vehicle, type VehicleBooking } from "@/lib/eservice/services";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { addDays, BookingMonth, clockNow, listRange, Pager, type MonthEntry } from "./BookingMonth";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import { ConfirmDialog, Modal, Panel } from "./overlay";

/* /eservice/services/vehicles — the same three views as room booking, following
   the design "service จองรถ". A booking runs from the pick-up day and time to
   the return day and time. */

/** 06:00 … 22:00 in half hours */
const SLOTS = Array.from({ length: 33 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const MAX_DAYS = 14;
const PAGE_SIZE = 10;
const TERMS = [
  "หากผู้ขับขี่ขับรถผิดกฎหมายจราจร และได้รับใบสั่งไม่ว่าจะรูปแบบใดก็ตาม ผู้ขับขี่จะต้องเป็นผู้รับผิดชอบค่าปรับจราจรทั้งหมด",
  "หากมีการจองรถส่วนกลางไปสถานที่เดียวกันในวันเดียวกัน และเวลาใกล้เคียงกัน (เช่น ไปโรงงานกลุ่มบริษัทเจริญสิน จ.ชลบุรี) ทางฝ่ายบุคคลจะเป็นผู้พิจารณา ขอความร่วมมือในการเดินทางร่วมกัน",
  "ทุกครั้งที่ใช้รถส่วนกลางกรุณาดูแล และรักษาความสะอาดและตรวจเช็คสิ่งของก่อนออกจากรถทุกครั้ง",
  "หากผู้ขอใช้รถไม่ปฏิบัติตามกฎระเบียบที่กำหนดทางฝ่ายบุคคลจะพิจารณาไม่ให้ยืมรถส่วนกลางในครั้งถัดไป",
];

const day = (at: string) => at.slice(0, 10);
const time = (at: string) => at.slice(11, 16);
const when = (at: string) => `${formatDate(day(at))}, ${time(at)}`;
const model = (b: VehicleBooking) => [b.vehicle?.model ?? "รถยนต์", b.vehicle?.color ? `สี${b.vehicle.color}` : ""].filter(Boolean).join(" ");
const plate = (b: VehicleBooking) => b.vehicle?.plate ?? "";
/** "2026-12-23T09:00", comparable with pickup_at */
const nowLocal = () => `${bangkokToday()}T${clockNow()}`;

export default function VehiclesPage() {
  const { employee } = useEservice();
  const [view, setView] = useState<"calendar" | "list">("calendar");
  /** The pick-up day the form opens on; null = closed */
  const [booking, setBooking] = useState<string | null>(null);
  const [detail, setDetail] = useState<VehicleBooking | null>(null);
  const [version, setVersion] = useState(0);
  const cars = useLoad(useCallback(() => fetchVehicles(), []));
  const off = !cars.loading && !cars.error && cars.data === null;
  const canBook = Boolean(employee) && !off && Boolean(cars.data?.some((c) => c.is_active));

  const load = useCallback(async (from: string, to: string): Promise<MonthEntry[] | null> => {
    const rows = await fetchVehicleBookings(from, to);
    return rows && rows.filter((b) => b.status === "confirmed").map((b) => ({
      id: b.id,
      from: day(b.pickup_at),
      to: day(b.return_at),
      time: time(b.pickup_at),
      tag: plate(b),
      title: model(b),
      detail: `${when(b.pickup_at)} – ${when(b.return_at)} · ${plate(b)}`,
      open: () => setDetail(b),
    }));
  }, []);
  const changed = () => setVersion((v) => v + 1);
  const closeDetail = useCallback(() => setDetail(null), []);
  const bookButton = employee && (
    <button type="button" className={BTN_ACCENT} disabled={!canBook} onClick={() => setBooking(bangkokToday())}>
      <Plus className="h-4 w-4" aria-hidden /> จองรถ
    </button>
  );

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">{view === "list" ? "รายการจองรถยนต์" : "จองรถยนต์"}</h1>
        {view === "list" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={() => setView("calendar")}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> ปฏิทิน
            </button>
            {bookButton}
          </div>
        )}
      </header>

      {off && <p className="mb-3 rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">ระบบจองรถยนต์ยังไม่เปิดใช้งาน — ยังจองไม่ได้ (รอติดตั้งฐานข้อมูล)</p>}
      {cars.error && <div className="mb-3"><ErrorNote message={cars.error} onRetry={cars.reload} /></div>}

      {view === "calendar" ? (
        <BookingMonth load={load} version={version} noun="รถ" onList={() => setView("list")} action={bookButton} onBook={canBook ? setBooking : null} />
      ) : (
        <BookingList version={version} cars={cars.data ?? []} onOpen={setDetail} />
      )}

      {booking && employee && <BookingForm date={booking} cars={(cars.data ?? []).filter((c) => c.is_active)} onClose={() => setBooking(null)} onBooked={changed} />}
      {detail && <Detail booking={detail} onClose={closeDetail} onChanged={changed} />}
    </>
  );
}

/* ---------------- Booking form ---------------- */

function BookingForm({ date, cars, onClose, onBooked }: { date: string; cars: Vehicle[]; onClose: () => void; onBooked: () => void }) {
  const toast = useToast();
  const today = bangkokToday();
  const [vehicleId, setVehicleId] = useState("");
  const [destination, setDestination] = useState("");
  const [from, setFrom] = useState(date < today ? today : date);
  const [to, setTo] = useState(date < today ? today : date);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [purpose, setPurpose] = useState("");
  const [assignedBy, setAssignedBy] = useState("");
  const [companions, setCompanions] = useState("");
  const [ticked, setTicked] = useState(() => TERMS.map(() => false));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const range = `${from}/${to}`;
  const taken = useLoad(useCallback(async () => ({ range: `${from}/${to}`, rows: (await fetchVehicleBookings(from, to)) ?? [] }), [from, to]));

  const starts = SLOTS.filter((t) => from !== today || t > clockNow());
  const ends = SLOTS.filter((t) => to !== from || t > (start || SLOTS[0]));
  const pickup = start ? `${from}T${start}` : "";
  const ret = end ? `${to}T${end}` : "";
  const others = (taken.data?.range === range ? taken.data.rows : []).filter((b) => b.status === "confirmed");
  const clash = pickup && ret ? others.find((b) => b.vehicle_id === vehicleId && pickup < b.return_at.slice(0, 16) && ret > b.pickup_at.slice(0, 16)) : undefined;
  const accepted = ticked.every(Boolean);
  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: "", form: "" }));

  const submit = async () => {
    const found: Record<string, string> = {};
    if (!vehicleId) found.vehicle = "กรุณาเลือกรถยนต์";
    if (!destination.trim()) found.destination = "กรุณาระบุปลายทาง";
    if (from < today || from > addDays(today, 180)) found.from = "เลือกได้ตั้งแต่วันนี้ ล่วงหน้าไม่เกิน 180 วัน";
    if (to < from) found.to = "วันคืนต้องไม่ก่อนวันรับ";
    if (!start || !starts.includes(start)) found.start = "กรุณาเลือกเวลาเริ่ม";
    if (!end || (ret && pickup && ret <= pickup)) found.end = "เวลาสิ้นสุดต้องหลังเวลาเริ่ม";
    else if (pickup && Date.parse(ret) - Date.parse(pickup) > MAX_DAYS * 86_400_000) found.to = `จองได้ครั้งละไม่เกิน ${MAX_DAYS} วัน`;
    if (!purpose.trim()) found.purpose = "กรุณาระบุจุดประสงค์";
    if (clash) found.form = `เวลาซ้อนกับการจอง ${when(clash.pickup_at)} – ${when(clash.return_at)}`;
    setErrors(found);
    if (!accepted || Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      await bookVehicle({ vehicleId, pickup: `${pickup}:00`, ret: `${ret}:00`, destination: destination.trim(), purpose: purpose.trim(), assignedBy: assignedBy.trim(), companions: companions.trim(), accepted });
      toast(true, "จองรถยนต์เรียบร้อยแล้ว");
      onBooked();
      onClose();
    } catch (err) {
      // Someone else may have taken the car while the form was open
      setErrors({ form: serviceErrorText(err) });
      taken.reload();
      setBusy(false);
    }
  };

  return (
    <Modal title="จองรถยนต์" wide onClose={busy ? () => {} : onClose}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-x-4">
          <Field id="cb-car" label="รถยนต์" required error={errors.vehicle}>
            <select id="cb-car" className={PILL} value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); clear("vehicle"); }}>
              <option value="">เลือกรถยนต์</option>
              {cars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.model} [{c.plate}]
                </option>
              ))}
            </select>
          </Field>
          <Field id="cb-dest" label="ปลายทาง" required error={errors.destination}>
            <input id="cb-dest" className={PILL} maxLength={200} placeholder="ระบุปลายทางที่จะไป" value={destination} onChange={(e) => { setDestination(e.target.value); clear("destination"); }} />
          </Field>
          <Field id="cb-from" label="วันที่รับรถ" required error={errors.from}>
            <DateField id="cb-from" label="วันที่รับรถ" value={from} min={today} max={addDays(today, 180)} onChange={(v) => { if (!v) return; setFrom(v); if (to < v) setTo(v); clear("from"); }} />
          </Field>
          <Field id="cb-to" label="วันที่คืนรถ" required error={errors.to}>
            <DateField id="cb-to" label="วันที่คืนรถ" value={to} min={from} max={addDays(from, MAX_DAYS)} onChange={(v) => { if (!v) return; setTo(v); clear("to"); }} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="cb-start" label="เวลาที่เริ่ม" required error={errors.start}>
              <select id="cb-start" className={PILL} value={start} onChange={(e) => { setStart(e.target.value); clear("start"); }}>
                <option value="">--:--</option>
                {starts.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field id="cb-end" label="เวลาที่สิ้นสุด" required error={errors.end}>
              <select id="cb-end" className={PILL} value={end} onChange={(e) => { setEnd(e.target.value); clear("end"); }}>
                <option value="">--:--</option>
                {ends.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field id="cb-purpose" label="จุดประสงค์" required error={errors.purpose}>
            <input id="cb-purpose" className={PILL} maxLength={300} placeholder="เช่น ทำงานนอกสถานที่" value={purpose} onChange={(e) => { setPurpose(e.target.value); clear("purpose"); }} />
          </Field>
          <Field id="cb-assigned" label="ผู้มอบหมาย">
            <input id="cb-assigned" className={PILL} maxLength={160} placeholder="หากมี" value={assignedBy} onChange={(e) => setAssignedBy(e.target.value)} />
          </Field>
          <Field id="cb-with" label="ผู้ร่วมเดินทาง">
            <input id="cb-with" className={PILL} maxLength={300} placeholder="หากมี" value={companions} onChange={(e) => setCompanions(e.target.value)} />
          </Field>
        </div>

        {others.length > 0 && (
          <div className={`mt-3 rounded-xl px-3 py-2 text-[13px] ${clash ? "bg-[#FCEBEB] text-[#8A1F1F]" : "bg-[#F1F3F8] text-[#4B5466]"}`}>
            <p className="font-semibold">มีการจองรถในช่วงวันที่เลือก (ไปที่เดียวกันอาจเดินทางร่วมกันได้)</p>
            <ul className="max-h-24 overflow-y-auto">
              {others.map((b) => (
                <li key={b.id} className="break-words">
                  {plate(b)} → {b.destination} · {when(b.pickup_at)} – {when(b.return_at)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">เงื่อนไขและข้อตกลง ต้องยอมรับทุกข้อ</legend>
          {TERMS.map((text, i) => (
            <label key={i} className={`flex cursor-pointer items-start gap-2 text-[13.5px] leading-snug ${i === 0 ? "text-[#B3261E]" : ""}`}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#6258AE]" checked={ticked[i]} onChange={(e) => setTicked((t) => t.map((v, j) => (j === i ? e.target.checked : v)))} />
              <span>{text}</span>
            </label>
          ))}
        </fieldset>

        {errors.form && <p className="mt-3 text-[14px] text-[#A3271B]" role="alert">{errors.form}</p>}
        <p className="mt-3 text-[12.5px] text-[#5F6A80]">ชื่อ เบอร์โทร ปลายทาง และจุดประสงค์ของการจองจะแสดงให้พนักงานเห็น{!accepted && " · ติ๊กยอมรับครบทั้ง 4 ข้อจึงจะยืนยันได้"}</p>
        <div className="mt-3 flex justify-center gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-[#E5807A] px-6 py-2 font-kanit text-[#B3261E] hover:bg-[#FCEFEC] focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
            ยกเลิก
          </button>
          <button type="submit" disabled={busy || !accepted} className={BTN_ACCENT}>
            {busy ? "กำลังจอง…" : "ยืนยันการจอง"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- One booking ---------------- */

function Detail({ booking: b, onClose, onChanged }: { booking: VehicleBooking; onClose: () => void; onChanged: () => void }) {
  const { employee, hr } = useEservice();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  // As the database has it: HR any time, the booker only before the pick-up
  const own = b.booked_by === employee?.id;
  const cancellable = b.status === "confirmed" && (hr || (own && b.pickup_at.slice(0, 16) > nowLocal()));

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelVehicleBooking(b.id);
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
    ["ทะเบียน", plate(b)],
    ["รับรถ", when(b.pickup_at)],
    ["คืนรถ", when(b.return_at)],
    ["ปลายทาง", b.destination],
    ["จุดประสงค์", b.purpose],
    ["ผู้จอง", b.booker_name],
    ["เบอร์ติดต่อ", b.booker_phone ? <a className="text-[#514898] underline" href={`tel:${b.booker_phone}`}>{b.booker_phone}</a> : "–"],
    ["ผู้มอบหมาย", b.assigned_by || "–"],
    ["ผู้ร่วมเดินทาง", b.companions || "–"],
    ["สถานะ", b.status === "confirmed" ? "ยืนยันแล้ว" : "ยกเลิกแล้ว"],
  ];
  return (
    <>
      <Panel title={model(b)} onClose={confirming ? () => {} : onClose}>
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
        {!cancellable && own && b.status === "confirmed" && <p className="mt-5 text-[13px] text-[#5F6A80]">ถึงเวลารับรถแล้ว หากต้องการยกเลิกกรุณาติดต่อฝ่ายบุคคล</p>}
      </Panel>
      {confirming && <ConfirmDialog title="ยกเลิกการจองนี้?" text={`${plate(b)} ${when(b.pickup_at)}`} confirmLabel="ยกเลิกการจอง" busy={busy} onConfirm={cancel} onCancel={() => setConfirming(false)} />}
    </>
  );
}

/* ---------------- List ---------------- */

function BookingList({ version, cars, onOpen }: { version: number; cars: Vehicle[]; onOpen: (b: VehicleBooking) => void }) {
  const today = bangkokToday();
  const [from, setFrom] = useState(() => listRange(today)[0]);
  const [to, setTo] = useState(() => listRange(today)[1]);
  const [vehicleId, setVehicleId] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(useCallback(async () => ({ version, rows: (await fetchVehicleBookings(from, to)) ?? [] }), [from, to, version]));

  const text = query.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter(
    (b) =>
      (!vehicleId || b.vehicle_id === vehicleId) &&
      (!status || b.status === status) &&
      (!text || [model(b), plate(b), b.booker_name, b.companions ?? "", b.destination, b.purpose].some((v) => v.toLowerCase().includes(text))),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const first = () => setPage(1);

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-[150px]"><DateField id="cl-from" label="ตั้งแต่วันที่" value={from} onChange={(v) => { if (!v) return; setFrom(v); if (to < v) setTo(v); first(); }} /></div>
          <span aria-hidden>-</span>
          <div className="min-w-0 flex-1 sm:w-[150px]"><DateField id="cl-to" label="ถึงวันที่" value={to} min={from} onChange={(v) => { if (!v) return; setTo(v); first(); }} /></div>
        </div>
        <select aria-label="รถยนต์" className={`${PILL} !w-auto max-w-full flex-1 sm:flex-none`} value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); first(); }}>
          <option value="">ทั้งหมด</option>
          {cars.map((c) => (
            <option key={c.id} value={c.id}>
              {c.model} [{c.plate}]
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
            <table className="w-full min-w-[960px] text-left text-[14px]">
              <thead>
                <tr className="bg-[#6258AE] text-white">
                  {["รูป", "รถยนต์", "ผู้จอง", "ผู้ร่วมเดินทาง", "วันที่-เวลา รับรถ", "วันที่-เวลา คืนรถ", "ปลายทาง"].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-kanit font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((b) => {
                  const photo = cars.find((c) => c.id === b.vehicle_id)?.photo_url;
                  return (
                    <tr key={b.id} onClick={() => onOpen(b)} className="cursor-pointer border-b border-[#EEF0F6] hover:bg-[#F6F5FD]">
                      <td className="px-3 py-2">
                        <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-lg bg-[#E9EBF1] text-[#8F98AB]">
                          {/* A short-lived signed link: the image optimiser of next/image cannot serve it */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <Car className="h-5 w-5" aria-hidden />}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <button type="button" className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
                          {model(b)}
                          <span className="block whitespace-nowrap text-[13px] text-[#5F6A80]">[{plate(b)}]</span>
                        </button>
                        {b.status === "cancelled" && <span className="ml-2 whitespace-nowrap rounded-full bg-[#EEF0F4] px-2 text-[12px] text-[#4B5466]">ยกเลิกแล้ว</span>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{b.booker_name}</td>
                      <td className="max-w-[180px] break-words px-3 py-2">{b.companions || "–"}</td>
                      <td className="whitespace-nowrap px-3 py-2">{when(b.pickup_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{when(b.return_at)}</td>
                      <td className="max-w-[200px] break-words px-3 py-2">{b.destination}</td>
                    </tr>
                  );
                })}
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
