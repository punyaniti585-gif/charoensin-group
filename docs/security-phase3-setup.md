# เฟส 3 — ฟอร์มสาธารณะผ่าน Edge Function + Turnstile, อีเมลแจ้งเตือน, ลบใบสมัครเก่า

เอกสารนี้คือลำดับขั้นตอนเปิดใช้งานของเฟส 3 (ผลตรวจความปลอดภัย 18 ธ.ค. 2026)
โค้ดทั้งหมดอยู่ใน repo แล้ว แต่ **ยังไม่มีอะไรทำงานจนกว่าจะทำตามขั้นตอนด้านล่าง**
ระหว่างทางฟอร์มบนเว็บใช้งานได้ตามปกติทุกขั้น ยกเว้นทำผิดลำดับในขั้นที่ 6

## ภาพรวม

| ส่วน | ไฟล์ | ทำอะไร |
|---|---|---|
| Edge Function `submit` | `supabase/functions/submit/index.ts` | ประตูเดียวของฟอร์มติดต่อ ร้องเรียน และสมัครงาน: ตรวจ origin, จำกัดจำนวนต่อ IP, ตรวจ Turnstile, ตรวจไฟล์เรซูเม่จากเนื้อไฟล์จริง (PDF/JPG/PNG) |
| Edge Function `purge-retention` | `supabase/functions/purge-retention/index.ts` | ลบใบสมัครและไฟล์เรซูเม่ที่เก่ากว่า 1 ปี |
| Edge Function `notify-submission` | `supabase/functions/notify-submission/index.ts` | อีเมลผู้รับย้ายไปเป็น secret (ไม่มีอีเมลในโค้ดแล้ว) |
| Migration 017 | `supabase/migrations/017_submit_gateway_and_retention.sql` | เพิ่มตารางและฟังก์ชันที่ function ใช้ **ไม่ปิดและไม่ลบอะไร** |
| Migration 018 | `supabase/migrations/018_close_direct_submissions.sql` | ปิดทางตรงจากเบราว์เซอร์ **รันเป็นขั้นสุดท้ายเท่านั้น** |
| หน้าเว็บ | `web/src/lib/turnstile.ts`, `submissions.ts`, `careers.ts` | ถ้า build พร้อม `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ฟอร์มจะส่งผ่าน function ถ้าไม่มี ใช้ทางเดิม |

การตัดสินใจที่ใช้ในโค้ด: เก็บใบสมัคร 1 ปี, ข้อความติดต่อและเรื่องร้องเรียนไม่ลบอัตโนมัติ,
รับเรซูเม่เฉพาะ PDF/JPG/PNG, อีเมลผู้รับเป็น secret

## ขั้นที่ 1 — รัน migration 016 และ 017

Supabase Dashboard › SQL Editor รันทีละไฟล์ทั้งไฟล์ ตามลำดับ 016 แล้ว 017
หลังขั้นนี้ผู้ใช้เว็บยังไม่เห็นความเปลี่ยนแปลง

## ขั้นที่ 2 — สร้าง Turnstile widget

Cloudflare Dashboard › Turnstile › Add widget
- Hostname: โดเมนของเว็บ (เช่น `charoensin-group.vercel.app` และโดเมนจริงของบริษัท)
- Widget mode: Managed
- จะได้ **Site key** (ใส่ใน Vercel ขั้นที่ 5) และ **Secret key** (ใส่ใน Supabase ขั้นที่ 3)

## ขั้นที่ 3 — ตั้ง secret ใน Supabase

Dashboard › Edge Functions › Secrets (หรือ `supabase secrets set NAME=value`)

| ชื่อ | ค่า | ใช้โดย |
|---|---|---|
| `TURNSTILE_SECRET_KEY` | Secret key จากขั้นที่ 2 | `submit` |
| `ALLOWED_ORIGINS` | ที่อยู่เว็บ คั่นด้วยจุลภาค เช่น `https://charoensin-group.vercel.app,https://www.charoensingroup.com` | `submit` |
| `RATE_LIMIT_SALT` | ข้อความสุ่มยาว ๆ (เช่น 40 ตัวอักษรขึ้นไป) | `submit` |
| `CRON_SECRET` | ข้อความสุ่มยาว ๆ อีกชุดหนึ่ง | `purge-retention` |
| `CONTACT_TO` | อีเมลผู้รับแจ้งเตือนข้อความติดต่อ คั่นด้วยจุลภาคได้ | `notify-submission` |
| `COMPLAINT_TO` | อีเมลผู้รับแจ้งเตือนเรื่องร้องเรียน | `notify-submission` |

`WEBHOOK_SECRET`, `RESEND_API_KEY`, `MAIL_FROM` ของ `notify-submission` ใช้ค่าเดิม
ถ้าไม่ตั้ง `CONTACT_TO` / `COMPLAINT_TO` อีเมลประเภทนั้นจะ **ไม่ถูกส่ง** (ไม่มีการส่งไปที่อื่นแทน)

## ขั้นที่ 4 — deploy function ทั้งสาม

```
supabase functions deploy submit --no-verify-jwt
supabase functions deploy purge-retention --no-verify-jwt
supabase functions deploy notify-submission --no-verify-jwt
```

ตรวจเร็ว ๆ ว่า `submit` ขึ้นแล้ว: เปิด `https://<project>.supabase.co/functions/v1/submit` ในเบราว์เซอร์
ต้องได้ "Method not allowed" (ไม่ใช่ 404)

## ขั้นที่ 5 — ใส่ site key ใน Vercel แล้ว deploy เว็บ

Vercel › Project › Settings › Environment Variables
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = Site key จากขั้นที่ 2

แล้ว Redeploy จากนั้นทดสอบบนเว็บจริงให้ครบ 3 ฟอร์ม:
1. `/contact` ส่งข้อความ 1 ฉบับ
2. `/whistleblowing` ส่งเรื่อง 1 เรื่อง
3. `/careers` สมัคร 1 ตำแหน่ง **พร้อมแนบไฟล์ PDF**

ทั้งสามต้องได้เลขอ้างอิง และเห็นรายการใน `/admin` (เปิดไฟล์เรซูเม่ได้)
ผู้ใช้ส่วนใหญ่จะไม่เห็นกล่อง Turnstile ถ้า Cloudflare ต้องการให้กดยืนยัน กล่องจะขึ้นที่ขอบล่างของจอ

ถ้าฟอร์มขึ้น "ส่งไม่สำเร็จ": ดู Dashboard › Edge Functions › submit › Logs
รหัสที่พบบ่อย: `origin` (ลืมใส่โดเมนใน `ALLOWED_ORIGINS`), `captcha` (Secret key ไม่ตรงกับ Site key),
`not_configured` (ยังตั้ง secret ไม่ครบ)

## ขั้นที่ 6 — รัน migration 018 (ปิดทางตรง)

**ทำเมื่อขั้นที่ 5 ผ่านครบ 3 ฟอร์มแล้วเท่านั้น** ถ้ารันก่อน ฟอร์มทั้งหมดจะใช้ไม่ได้
หลังรัน ให้ส่งข้อความจาก `/contact` อีก 1 ฉบับเพื่อยืนยัน วิธีย้อนกลับอยู่ท้ายไฟล์ 018

## ขั้นที่ 7 — ตั้งเวลาลบใบสมัครเก่า

ดูก่อนว่าจะมีกี่รายการถูกลบ (SQL Editor, อ่านอย่างเดียว):

```sql
select count(*) from public.job_applications
 where created_at < now() - public.retention_limit();
```

จากนั้น Dashboard › Integrations › Cron › Create job
- Schedule: วันละครั้ง เช่น `0 20 * * *` (03:00 น. เวลาไทย)
- Type: Supabase Edge Function › `purge-retention`, Method `POST`
- HTTP Header: `x-cron-secret` = ค่า `CRON_SECRET`

แต่ละรอบลบไม่เกิน 200 ใบสมัคร และเขียน 1 บรรทัดใน `/admin/audit-logs` (บอกจำนวนเท่านั้น)
**การลบย้อนกลับไม่ได้** ถ้าต้องการสำรองข้อมูลก่อน ให้ส่งออก CSV จาก `/admin/careers` ก่อนตั้งเวลา

## สิ่งที่ต้องรู้

- ข้อความ FAQ ในหน้า `/careers` ที่พูดถึงไฟล์ Word: ค่าในโค้ดแก้แล้ว แต่ถ้าเคยแก้ข้อความนี้ใน
  `/admin/site-content` ต้องแก้ที่นั่นเองด้วย
- ไฟล์เรซูเม่ Word ที่มีอยู่เดิมยังเปิดได้ตามปกติ มีผลเฉพาะไฟล์ใหม่
- จำนวนต่อ IP ต่อชั่วโมง: ติดต่อ 5, ร้องเรียน 5, สมัครงาน 10 แก้ได้ที่ `FORMS` ใน `submit/index.ts`
- เรื่องร้องเรียนยังไม่เก็บ IP: ระบบเก็บเฉพาะ hash ที่ผูกกับ secret ไว้ 1 วันในตารางแยก
  ไม่เชื่อมกับเรื่องที่ส่ง
- Function ทั้งสองทดสอบในเครื่องด้วยคำขอจำลองแล้ว (ไม่ได้ทดสอบบน Supabase จริง) ขั้นที่ 5 คือการทดสอบจริง
