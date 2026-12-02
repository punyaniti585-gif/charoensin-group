// ==========================================================================
// notify-submission — emails the team when a form is submitted
// --------------------------------------------------------------------------
// EXAMPLE: review and test before using in production.
//
// Trigger: Supabase Dashboard → Database → Webhooks, two hooks (INSERT on
// public.contact_submissions and INSERT on public.complaint_submissions),
// both calling this function with the HTTP header
//   x-webhook-secret: <the value of WEBHOOK_SECRET>
//
// Secrets (supabase secrets set NAME=value) — never in the website's env:
//   WEBHOOK_SECRET   shared secret checked on every call
//   RESEND_API_KEY   API key of the mail provider (this example uses Resend;
//                    swap sendMail() for the company's SMTP relay if preferred)
//   MAIL_FROM        verified sender, e.g. "Charoensin Group <no-reply@charoensingroup.com>"
//   ADMIN_URL        optional — back-office URL to link to
//
// Recipients
//   contact_submissions   → contact@charoensingroup.com
//   complaint_submissions → abuse@charoensingroup.com, kaweewan.su@charoensingroup.com
//
// Privacy: a complaint email carries ONLY the ticket number, the type and the
// time. The details and the reporter's identity stay in the database, where
// only authorised people can read them — mailboxes get forwarded and shared.
//
// Deploy with JWT verification off (the webhook has no user JWT; the shared
// secret is the authentication):
//   supabase functions deploy notify-submission --no-verify-jwt
// ==========================================================================

// TEST MODE — every notification goes to one test inbox for now.
// Before go-live: delete TEST_TO and restore the two production lists below.
const TEST_TO = ["punya.niti585@gmail.com"];
const CONTACT_TO = TEST_TO;
const COMPLAINT_TO = TEST_TO;
// const CONTACT_TO = ["contact@charoensingroup.com"];
// const COMPLAINT_TO = ["abuse@charoensingroup.com", "kaweewan.su@charoensingroup.com"];

const SUBJECT_LABELS: Record<string, string> = {
  business_info: "ขอข้อมูลธุรกิจในเครือ",
  sales: "ติดต่อฝ่ายขาย",
  investor: "นักลงทุนสัมพันธ์",
  office: "ติดต่อสำนักงาน",
};

const COMPLAINT_LABELS: Record<string, string> = {
  corruption: "ทุจริต / คอร์รัปชัน",
  ethics: "ผิดจรรยาบรรณธุรกิจ",
  harassment: "การล่วงละเมิดหรือเลือกปฏิบัติ",
  safety: "ความปลอดภัยและสิ่งแวดล้อม",
  privacy: "ข้อมูลส่วนบุคคล",
  other: "อื่นๆ",
};

interface WebhookPayload {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  schema: string;
  record: Record<string, unknown> | null;
}

const env = (name: string) => Deno.env.get(name) ?? "";

/** Constant-time comparison, so the secret cannot be guessed by timing */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** One line, no control characters — safe for a mail subject */
const oneLine = (v: unknown) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim();

const bangkokTime = (iso: unknown) =>
  new Date(String(iso ?? Date.now())).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });

/** Plain-text mail only: nothing a visitor typed is ever rendered as HTML */
async function sendMail(to: string[], subject: string, text: string, replyTo?: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("MAIL_FROM"), to, subject, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) throw new Error(`mail provider responded ${res.status}`);
}

function contactMail(r: Record<string, unknown>) {
  const ticket = oneLine(r.ticket_no);
  const subject = `[ติดต่อ] ${ticket} — ${SUBJECT_LABELS[String(r.subject)] ?? oneLine(r.subject)}`;
  const adminUrl = env("ADMIN_URL");
  const text = [
    `มีข้อความใหม่จากแบบฟอร์มติดต่อบนเว็บไซต์`,
    ``,
    `เลขอ้างอิง: ${ticket}`,
    `เวลา: ${bangkokTime(r.created_at)}`,
    `หัวข้อ: ${SUBJECT_LABELS[String(r.subject)] ?? oneLine(r.subject)}`,
    `ชื่อ: ${oneLine(r.full_name)}`,
    `บริษัท: ${oneLine(r.company) || "-"}`,
    `อีเมล: ${oneLine(r.email)}`,
    `โทร: ${oneLine(r.phone)}`,
    ``,
    `รายละเอียด:`,
    String(r.message ?? ""),
    ``,
    adminUrl ? `เปิดในระบบหลังบ้าน: ${adminUrl}` : ``,
  ].join("\n");
  const email = oneLine(r.email);
  return { to: CONTACT_TO, subject, text, replyTo: /^[^\s@]+@[^\s@]+$/.test(email) ? email : undefined };
}

function complaintMail(r: Record<string, unknown>) {
  const ticket = oneLine(r.ticket_no);
  const type = COMPLAINT_LABELS[String(r.complaint_type)] ?? "อื่นๆ";
  const adminUrl = env("ADMIN_URL");
  const text = [
    `มีเรื่องร้องเรียนใหม่เข้ามาในระบบ`,
    ``,
    `Ticket ID: ${ticket}`,
    `เวลา: ${bangkokTime(r.created_at)}`,
    `ประเภท: ${type}`,
    `ผู้แจ้ง: ${r.is_anonymous ? "ไม่ระบุตัวตน" : "ระบุตัวตน (ดูในระบบ)"}`,
    ``,
    `เพื่อรักษาความลับ อีเมลนี้ไม่มีรายละเอียดของเรื่องและข้อมูลผู้แจ้ง`,
    `กรุณาเข้าสู่ระบบหลังบ้านเพื่ออ่านรายละเอียด${adminUrl ? `: ${adminUrl}` : ""}`,
  ].join("\n");
  return { to: COMPLAINT_TO, subject: `[ร้องเรียน] ${ticket} — ${type}`, text, replyTo: undefined };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = env("WEBHOOK_SECRET");
  if (!secret || !safeEqual(req.headers.get("x-webhook-secret") ?? "", secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: WebhookPayload;
  try {
    payload = (await req.json()) as WebhookPayload;
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  if (payload.type !== "INSERT" || payload.schema !== "public" || !payload.record) {
    return Response.json({ skipped: true });
  }

  const mail =
    payload.table === "contact_submissions"
      ? contactMail(payload.record)
      : payload.table === "complaint_submissions"
        ? complaintMail(payload.record)
        : null;
  if (!mail) return Response.json({ skipped: true });

  try {
    await sendMail(mail.to, mail.subject, mail.text, mail.replyTo);
    return Response.json({ sent: true });
  } catch (error) {
    // Log the failure, never the submission itself
    console.error("notify-submission failed:", error instanceof Error ? error.message : "unknown error");
    return new Response("Mail failed", { status: 502 });
  }
});
