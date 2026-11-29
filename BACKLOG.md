# BACKLOG

> ของที่ "ควรทำ" แต่**อยู่นอก scope ของ WO ปัจจุบัน** — ตามกติกาข้อ 3 ใน `AGENT-EXECUTION.md`
> เห็นแล้วจดที่นี่ **ไม่ทำเลย** จนกว่าจะมี WO รองรับ

---

## จาก WO-1.1 (Scaffold)

### 🔴 ความปลอดภัย — ต้องปิดก่อน production

- [x] ~~**`npm audit`: 3 high severity ใน transitive deps ของ `next@15.5.23`**~~ — ✅ **WO-5.A / ADR-008**
      (ตอนปิดจริงเป็น **4 high**: `nanoid` เพิ่มมาอีกตัว) · แก้ด้วยการ **ขึ้น `next@16.3.1`**
      หลังวัดต้นทุนจริงใน worktree แยกก่อน (พังจุดเดียว: `<Link as={NextLink}>` บนหน้าแรก)
      ⇒ `npm audit` = 0 vulnerabilities โดยไม่ต้องใช้ `overrides`

  <details><summary>บริบทเดิม</summary>
  - `postcss <=8.5.22` — XSS ผ่าน unescaped `</style>`, path traversal ผ่าน `sourceMappingURL` (4 CVE)
  - `sharp <0.35.0` — libvips CVE-2026-33327 / 33328 / 35590 / 35591
  - `npm audit fix --force` จะดัน **next@16.3.0** = breaking + ขัด baseline ("Next.js 15") ⇒ **ต้องผ่าน ADR**
  - ⚠️ `sharp` คือตัวที่ `next/image` ใช้ประมวลผลรูป — โปรเจกต์นี้จะมี **avatar + สลิปโอนเงินที่ user อัปโหลด**
    ⇒ ประเมินความเสี่ยงจริงตอน Phase 3 (avatars) และ **บังคับปิดใน Phase 5 Security Checklist**
  - ทางเลือกที่ไม่ต้องขึ้น major: รอ Next 15.5.x patch, หรือ `overrides` ใน package.json บังคับ postcss/sharp เวอร์ชันใหม่
  </details>

### CI / Tooling (baseline §Verification + §CI Gates — ยังไม่มี WO รองรับ)

- [x] ~~**lint rule ตรวจ `domain/` ไม่ import next/react/supabase**~~ — ✅ WO-2.1
      `@typescript-eslint/no-restricted-imports` + ห้ามพึ่งชั้นนอกด้วย
      พิสูจน์ด้วย `tests/domain/layer-boundary.test.ts` ที่รัน eslint จริง (ถอด rule = เทสต์พัง)
- [x] ~~**vitest setup**~~ — ✅ เสร็จใน WO-1.3 (`npm test`)
- [ ] **Playwright setup** — E2E ผ่านเบราว์เซอร์จริง (Phase 5)
      ⚠️ `tests/e2e/mvp0-full-path.test.ts` เดินเส้นเต็มตาม baseline แล้วผ่าน **DB + domain จริง**
      ซึ่งเป็นชั้นที่ correctness อยู่ แต่ **ไม่ครอบการ render / กดปุ่ม / อัปโหลดไฟล์จริง**
      ⇒ ยังต้องมี Playwright ตามที่ baseline กำหนด ห้ามถือว่าเทสต์นั้นแทนกันได้
- [x] ~~**GitHub Actions workflow (PR gate)**~~ — ✅ WO-2.1 · `.github/workflows/ci.yml`
      typecheck → lint → vitest (Supabase จริง ไม่ใช่ Postgres เปล่า) → build
      ยังไม่มี: job แยกสำหรับ main+nightly และ Playwright smoke (รอ WO ที่มี E2E)
- [ ] **actions ที่ใช้ยัง target Node 20** — GitHub เตือน deprecation (บังคับรันบน Node 24 ให้แล้ว)
      ไม่กระทบตอนนี้ แต่ควรอัป `actions/checkout` / `setup-node` / `supabase/setup-cli` เมื่อมีเวอร์ชันใหม่
- [ ] **Prettier / formatting config** — ยังไม่มี; ตกลงสไตล์ก่อนโค้ดเยอะ

### Config ที่ค้างไว้

- [ ] **`next.config.ts` ยังว่าง** — ต้องเพิ่ม security headers + CSP (Phase 5 Security Checklist)
- [x] ~~**`.env.example`**~~ — ✅ เสร็จใน WO-1.5 (ยังไม่มี key สำหรับ AES fallback — เพิ่มตอน Phase 4 LINE)
- [ ] **`app/page.tsx` เป็น foundation smoke check ไม่ใช่หน้าจริง** — Phase 2 (MVP-0) ต้องแทนที่
- [ ] **`public/` ยังเป็นไฟล์ boilerplate ของ create-next-app** (svg ต่างๆ) — ลบตอนทำ UI จริง
- [ ] **README (ไทย)** — baseline กำหนดไว้ Phase 5: setup Supabase, env vars, Vault, cron, deploy Vercel

### สังเกตจาก Astryx

- [ ] **`@astryxdesign/lab` + `@astryxdesign/charts` ยังเป็น `0.0.0-bootstrap.0`** (placeholder ยังไม่ปล่อยจริง)
      — CLI list ไว้เป็น peer dependency แต่ไม่ได้ติดตั้ง ⇒ ถ้า Phase 3 ต้องทำกราฟรายงาน ต้องเช็คว่า `charts` ปล่อยจริงหรือยัง
      ไม่งั้นต้องหาทางอื่นที่ไม่ขัดกติกา "ห้าม import ไลบรารี UI อื่น"
- [ ] **Astryx 0.3.0 เป็น Beta** — ก่อนอัปเวอร์ชันต้องรัน `npm run astryx -- upgrade` (codemod) และอัปทั้งชุด core/theme/cli พร้อมกัน

---

## จาก WO-1.2 (Schema migrations)

### 🔴 Environment — กระทบ WO-1.3 โดยตรง

- [ ] **`supabase start` (local) ใช้ไม่ได้บนเครื่องนี้** — image `supabase/postgres:17.6.1.158`
      ต้องการพื้นที่ว่างราว 20 GB (มี nix store พ่วง) เครื่องมี 228 GB แต่ใช้ไป ~197 GB
      ⇒ WO-1.2 verify ผ่าน **Supabase cloud** (`db push` + Management API) แทน
- [ ] **WO-1.3 concurrency tests ต้องการ local** — baseline §Verification บังคับให้รันผ่าน
      **pooled port (transaction pooling)** และยิง request พร้อมกัน; ทำบน cloud free tier
      ได้แต่ช้าและกิน quota ⇒ ต้องเคลียร์ดิสก์ก่อนเริ่ม WO-1.3 หรือหาเครื่องอื่น
      (`config.toml` เปิด `[db.pooler]` ไว้ให้แล้ว — local pooler port คือ **54329** ไม่ใช่ 6543
      ที่ baseline อ้าง ซึ่งเป็นพอร์ตของ cloud)
- [ ] **Docker Desktop ล่มระหว่างทำ WO-1.2** (containerd meta.db I/O error ตอนดิสก์เต็ม)
      กระทบ container ของโปรเจกต์อื่น (`qr-marco-postgres`, `qr-marco-redis`) — ต้องเคลียร์ดิสก์ถึงจะ boot กลับ

### Tooling

- [ ] **supabase CLI 2.112.0 `link` พัง** — API ส่ง `inserted_at` รูปแบบที่ schema validator
      ของ CLI ไม่รับ (`LegacyLinkApiKeysNetworkError`) แต่เขียน `linked-project.json` สำเร็จ
      **workaround**: เขียน `supabase/.temp/project-ref` เองแล้ว `db push --linked` ทำงานปกติ
      ⇒ เช็คตอนอัป CLI ครั้งหน้าว่าแก้แล้วหรือยัง แล้วลบ workaround
- [ ] **ไม่มี `psql` ในเครื่อง** — audit ใช้ Supabase Management API
      (`POST /v1/projects/{ref}/database/query`) แทน; ถ้าจะทำ RLS/concurrency tests จริงจัง
      ควรลง `libpq` หรือใช้ client ผ่าน `pg` ใน vitest

### ตัดสินใจไว้ รอทบทวนเมื่อมีข้อมูลจริง

- [ ] **40 index บนคอลัมน์ audit** (`created_by`/`updated_by`/`deleted_by`) เพิ่มใน migration `0007`
      เพื่อทำตาม baseline "ทุก FK มี index" ตามตัวอักษร — index เหล่านี้แทบไม่มี query ใช้จริง
      ⇒ ถ้าวัดแล้วพบว่ากระทบ write throughput ให้ลบออก (migration เดียว) ไม่ต้องผ่าน ADR
      เพราะไม่ใช่การเปลี่ยนสถาปัตยกรรม

---

## จาก WO-1.3 (DB functions + triggers)

### ช่องโหว่ที่เปิดค้างไว้ — ✅ ปิดแล้วใน WO-1.4 (ยกเว้นข้อ transition_payment)

- [x] ~~**`transition_payment()` ยังไม่มี**~~ — ✅ WO-2.9
      baseline สั่งให้ติด GUC trigger บน `payments` ด้วย "pattern เดียวกัน" (§State Machines v3.2)
      แต่ลิสต์ 6 ฟังก์ชันของ Phase 1 ไม่มีตัวที่ set GUC ให้ payments
      ✅ **ปิดแล้วใน WO-2.9** (migration 0022) — เขียน `transition_payment()` ตามที่
      baseline สั่ง ไม่ได้ถอด trigger ออก
- [x] ~~**GUC guard คุมเฉพาะ UPDATE ไม่คุม INSERT**~~ — ✅ ปิดแล้ว [D-14]
      policy `sessions_insert_admin_draft_only` บังคับ `status = 'draft'` ตอน INSERT
      (fixture ของเทสต์ยังใช้ช่องนี้ได้เพราะรันเป็น `postgres` ซึ่ง bypass RLS — ตั้งใจ)
- [x] ~~**EXECUTE grant ของ DB functions ยังเป็น default**~~ — ✅ ปิดแล้วใน 0010 ส่วนที่ 5
      revoke จาก public/anon/authenticated ครบทุกตัว เหลือ grant ให้ `service_role` เท่านั้น
      ⇒ **ทุก DB function ต้องเรียกผ่าน server action ห้ามเรียกจาก browser**
- [x] ~~**`waitlist → confirmed` ยังบังคับได้แค่ตามกติกา**~~ — ✅ ปิดแล้ว [D-13]
      `session_registrations` มี policy เฉพาะ SELECT และ grant เฉพาะ `select`
      ⇒ ไม่มีใครนอกจาก definer functions เขียนได้ แม้แต่แอดมินก๊วน

### Phase 2 — ของที่ WO-1.3 จงใจไม่ทำ

- [x] ~~**`guest_access_token_hash` ยังไม่ถูก generate**~~ — ✅ WO-2.5 (`register_guest()`)
- [ ] **สวิตช์ปิด waitlist ต่อนัด** — `SESSION_FULL` ใน `docs/errors.md` ต้องมีสวิตช์นี้ถึงจะ
      raise ได้จริง ตอนนี้คนมาช้าเข้า waitlist เสมอ ⇒ ถ้าก๊วนอยากปิด ต้องเพิ่มคอลัมน์/flag
- [x] ~~**penalty เป็นตัวเงิน**~~ — ✅ WO-2.8 (`SessionBilling` อ่าน `cancelled_at` + snapshot)
- [ ] **`cancellation_policy` schema ยังไม่นิ่ง** — WO-1.3 ใช้แค่ `cutoff_hours` +
      `allow_cancel_after_cutoff` ส่วนคีย์ penalty (`penalty_type` / `penalty_value`)
      ยังไม่ได้ตกลง ⇒ สรุปให้จบตอนทำ SessionBilling แล้วเขียนลง baseline/ADR
- [x] ~~**`claim_notifications()` ยังไม่มีตัวส่งจริง**~~ — ✅ WO-2.10 (`/api/cron/notification-dispatch`)
- [ ] **`rate_limits` ยังไม่มีใครเรียก** — ตาราง + `check_rate_limit()` + cron กวาด ✅ พร้อมแล้ว
      แต่ route handler ของ guest/public ที่ต้องเรียกยังไม่มี (Phase 2)

### Environment / tooling

- [ ] **`supabase start` เต็มชุดไม่ขึ้น — analytics stack (logflare + vector) กับ studio เท่านั้น**
      ต้องรันแบบตัดบริการ: `npm run supabase -- start -x studio,logflare,vector,edge-runtime,mailpit`
      ได้ `db`/`pooler`/`kong`/`rest`/`auth`/`storage`/`realtime`/`pg_meta` ครบ healthy
      ⇒ ไม่กระทบ WO-1.4 (storage ใช้ได้) แต่ยังไม่มี Studio UI กับ log drain ให้ดู
      **ไม่ใช่ปัญหา RAM** — วัดแล้วใช้ ~1.2 GB จาก 3.8 GB (เคยสรุปผิดไว้ตอนแรก)
      ยังไม่ได้หาสาเหตุจริงของ logflare/vector — ถ้าอยากได้ Studio ต้องไล่ต่อ
- [ ] **vitest ยังไม่ได้ต่อเข้า CI** — มี `npm test` แล้วแต่ GitHub Actions workflow ยังไม่มี
      (อยู่ในลิสต์ CI/Tooling ด้านบน) เทสต์ชุดนี้ต้องมี Postgres จริงใน CI ถึงจะรันได้

---

## จาก WO-1.4 (RLS + storage)

### 🔴 กับดักที่ต้องรู้ก่อนเพิ่มตารางใหม่

- [ ] **ตารางใหม่ทุกตารางต้อง `enable RLS` + `revoke` + `grant` + `create policy`**
      🔴 **default ACL ของ local กับ cloud ไม่เหมือนกัน** — local ให้ anon/authenticated แค่
      `Dxtm` แต่ cloud ให้ `arwdDxtm` ⇒ ตอน push 0010 ขึ้น cloud พบว่า `anon` มี SELECT
      บนตาราง server-only (ข้อมูลไม่รั่วเพราะ RLS กันอยู่ แต่เหลือกำแพงชั้นเดียว
      และพฤติกรรมต่างกันสองที่ = เทสต์บนเครื่องพิสูจน์อะไรเกี่ยวกับ production ไม่ได้)
      migration `0013` แก้ด้วยการ revoke ทั้งหมดแล้ว grant กลับตามรายการที่ประกาศ
      ⇒ **ห้ามพึ่ง "ไม่ได้ grant = แตะไม่ได้" อีก ต้อง revoke ให้ชัดเสมอ**
      `tests/rls/grant-matrix.test.ts` คุมไว้แล้ว — ตารางใหม่ที่ไม่ประกาศสิทธิ์จะทำให้เทสต์แดง
- [ ] **`storage.objects` ตรวจสิทธิ์จาก path เท่านั้น** [D-15] — ไม่มีคอลัมน์ `gang_id`
      ข้อตกลง: `payment-slips/<gang_id>/<payment_id>/<file>` · `avatars/<user_id>/<file>` ·
      `gang-assets/<gang_id>/<file>` · `announcement-images/<gang_id>/<file>`
      ⇒ **server action ต้องประกอบ path เอง ห้ามรับ path จาก client** ไม่งั้นสิทธิ์ผิดทันที
      ยังไม่มีโค้ดฝั่ง TS ที่บังคับข้อนี้ (Phase 2) — ควรทำเป็น helper ตัวเดียวใน `lib/`
- [ ] **`avatars` / `gang-assets` เป็น bucket public** — ใครมี URL เปิดดูได้โดยไม่ผ่าน RLS
      ⇒ ห้ามเอาของที่เป็นความลับไปวาง (สลิปต้องอยู่ `payment-slips` เท่านั้น)

### ตัดสินใจไว้ รอทบทวน

- [ ] **[D-12] `profiles` อ่านได้เฉพาะตัวเอง + คนในก๊วนเดียวกัน** — baseline ไม่ได้ระบุ
      ถ้า Phase 3 (discovery/หาคนเล่น) ต้องโชว์โปรไฟล์คนนอกก๊วน ต้องกลับมาทบทวนข้อนี้
- [ ] **`gang_line_configs` ปิดแม้แต่แอดมินก๊วน** — baseline เขียน "server-only" ตรงตัว
      ⇒ หน้าตั้งค่า LINE (Phase 4) ต้องอ่าน/เขียนผ่าน server action เท่านั้น ห้ามให้ client query ตรง
- [ ] **`event_logs` ที่ `gang_id` เป็น null ไม่มีใครอ่านได้** — policy บังคับ `gang_id is not null`
      event ระดับแพลตฟอร์ม (ถ้ามี) จะมองไม่เห็นจาก client ⇒ ตั้งใจ แต่ถ้า Phase 3 ต้องการ
      หน้า audit ระดับ platform ต้องเพิ่ม policy สำหรับ admin ของแพลตฟอร์ม (ซึ่งยังไม่มีแนวคิดนี้)

---

## จาก WO-1.5 (Cron + seed)

### 🔴 ต้องทำต่อทันที

- [ ] **แตก WO ของ Phase 2** — baseline สั่งให้แตกตอนจบ Phase 1 ซึ่ง**ถึงแล้ว**
      (อย่าแตกก่อนหน้านี้เพราะจะเจอ deviation จาก Phase 1 ที่เปลี่ยนรายละเอียด — ตอนนี้รู้ครบแล้ว)
      deviation ที่ต้องเอาเข้าไปคิดด้วย: D-7 ถึง D-16 โดยเฉพาะ
      **D-13/EXECUTE grant** ที่ทำให้ client เรียก DB function ตรงไม่ได้อีกแล้ว
- [x] ~~**push migration ขึ้น cloud**~~ — ✅ เสร็จ 12 ส.ค. 2026 (13/13 · ไม่ได้ push seed)

### Phase 2

- [ ] **worker ส่ง notification จริง** — ดูหัวข้อ WO-1.3 ด้านบน
- [x] ~~**`lib/` helper ประกอบ path ของ storage**~~ — ✅ WO-2.1 · `lib/storage/paths.ts`
      sanitize ชื่อไฟล์ + บังคับ id เป็น UUID · **ยังต้องบังคับใช้จริงตอนทำ upload ใน WO-2.9**
- [ ] **seed มี guard กัน production หรือยัง** — ตอนนี้ยังไม่มี ถ้าเผลอชี้ `db reset` ไป cloud
      จะยัดข้อมูลปลอมลงฐานจริง ⇒ ควรเช็ค env/ชื่อ database ก่อนรัน
- [ ] **`server-only` ถูก stub ตอนรันเทสต์** — `tests/helpers/server-only-stub.ts` + alias ใน
      `vitest.config.ts` (ไม่ลดการป้องกันของ build จริง แต่ต้องรู้ว่ามีอยู่)

### บันทึกการตัดสินใจ

- [ ] **pg_cron กับ Vercel Cron ตั้งเวลาซ้อนกันโดยตั้งใจ** — [D-16] pg_cron เป็นตัวหลัก
      (ไม่พึ่งแอป) Vercel Cron เป็นเส้นสำรองที่พกพาได้ ตั้งเวลาเหลื่อมกันไว้
      ปลอดภัยเพราะทั้งสามงาน idempotent — ถ้าวันหนึ่งเพิ่มงานที่ **ไม่** idempotent
      ต้องเลือกอย่างใดอย่างหนึ่ง ห้ามตั้งทั้งคู่
- [ ] **pg_cron ใช้เวลา UTC ล้วน** — ไม่สนใจ `gangs.timezone` งานกวาดปัจจุบันไม่ผูกกับ
      เวลาท้องถิ่นจึงไม่มีปัญหา แต่ job ที่ต้องรันตามเวลาไทย (เช่นสรุปยอดสิ้นวัน) ต้องแปลงเอง
- [ ] **rollup `member_statistics` / `daily_metrics` ยังไม่ได้ตั้ง cron** — เป็น logic ของ
      Phase 3 ไม่ใช่ infrastructure ⇒ ตั้ง job ตอนเขียน rollup จริง

---

## จาก WO-2.2 (Auth + โปรไฟล์)

- [ ] **Astryx `TextInput` ไม่มี prop `autoComplete`** และไม่มีช่องส่ง HTML attribute ดิบ
      ⇒ ฟอร์ม auth ใช้ `htmlName` ให้เบราว์เซอร์เดาแทน ซึ่งอ่อนกว่า `autocomplete` จริง
      (password manager บางตัวไม่เติมรหัสให้อัตโนมัติ / ไม่เสนอบันทึกรหัสใหม่)
      ทางเลือก: `npm run astryx -- swizzle TextInput` แล้วเพิ่ม prop เอง — แต่จะกลายเป็น
      component ที่เราดูแลเองและหลุดจาก upgrade path ⇒ **ยังไม่ทำ** รอดูว่า Astryx
      เวอร์ชันหน้าเพิ่มให้ไหม (ตอนนี้ pin 0.3.0 ซึ่งเป็น Beta)
- [ ] **ยังไม่ได้ทำ avatar upload** — WO-2.2 ระบุว่าทำได้ถ้า helper พร้อม ซึ่งพร้อมแล้ว
      (`lib/storage/paths.ts` มี `avatarPath()`) แต่กันขอบเขตไว้ให้ WO ที่ทำ storage จริง
- [ ] **ยังไม่มี mapping `ErrorCode` → ข้อความไทยรวมศูนย์** — ตอนนี้หน้าจอโชว์ `message`
      ที่ server ส่งมาตรงๆ CLAUDE.md §4 บอกว่า frontend ต้องแปลจาก code
      ⇒ ทำตอนที่มีหน้าจอมากพอจะเห็นรูปแบบซ้ำ (Phase 2 กลางๆ)
- [ ] **ทุกหน้าที่อ่าน session ต้องมี `export const dynamic = 'force-dynamic'`**
      เจอตอน build: `/profile` ถูกพยายาม prerender แล้วพัง ถ้าบังเอิญ build ผ่าน
      จะแย่กว่านั้นมาก (หน้าโปรไฟล์ของคนหนึ่งถูก cache เสิร์ฟให้ทุกคน)
      ⇒ ควรหาวิธีบังคับด้วย lint/CI แทนที่จะพึ่งความจำ

---

## จาก WO-2.3 (ก๊วน/สมาชิก/pricing)

- [ ] **เชิญคนที่ยังไม่มีบัญชีเข้าก๊วนไม่ได้** [D-18] — `add_gang_member_by_email()` หาได้เฉพาะ
      คนที่สมัครแล้ว เพราะ `gang_members.user_id` เป็น NOT NULL
      ⇒ ตอนนี้ต้องบอกให้เขาสมัครเองก่อน แล้วแอดมินค่อยเพิ่ม
      ลิงก์เชิญเข้าก๊วน (แบบเดียวกับ `session_invite_tokens`) เป็นงาน Phase 3 พร้อม discovery
- [ ] **`penalty_type` แบบ `fixed` / `percent` ยังไม่ implement** (ADR-002)
      UI เตือนไว้แล้วว่าเลือกได้แต่ระบบยังคิดให้ไม่ได้ ⇒ `domain/billing` (WO-2.8)
      ต้อง raise ถ้าเจอ **ห้ามคิดเป็น 0 เงียบๆ** (`isImplemented()` มีให้เรียกแล้ว)
- [ ] **pricing โมเดล `court_plus_shuttle` / `monthly` ยังไม่ implement** (ADR-002)
      `upsertPricingPlan()` ปฏิเสธไว้ตั้งแต่ต้นทาง — เปิดใน Phase 2.5
      ⚠️ Game Console (WO-2.7) ยังต้องทำหน้านับลูกตาม baseline แต่ตัวเลขยังไม่เข้าสูตร
      คิดเงินใน MVP-0 จนกว่าจะเปิด `court_plus_shuttle`
- [x] ~~**ยังไม่มีหน้าจัดการ skill levels / pricing plan**~~ — ✅ WO-2.4 (`PricingAndSkills`)
- [ ] **เปลี่ยน role ตัวเองเป็น member ได้ถ้ามี owner คนอื่นอยู่** — ตั้งใจ (ก๊วนอาจมีหลาย owner)
      แต่ UI ยังไม่เตือนว่ากำลังลดสิทธิ์ตัวเอง ⇒ กดพลาดแล้วต้องให้ owner อีกคนกู้ให้

---

## จาก WO-2.4 (สร้างนัด + snapshot)

- [ ] **Astryx ไม่มี date-time input** — `CreateSessionForm` ใช้ `<input type="datetime-local">`
      ดิบห่อด้วย label เอง ตาม fallback rule §1 (Tailwind เสริมเมื่อ Astryx ไม่มี prop)
      ⇒ หน้าตาไม่เข้าชุดกับ TextInput ตัวอื่น และไม่มี validation UI ของ Astryx
      ทางเลือก: เขียน custom ใน `components/ui/` ที่ใช้ Astryx token · หรือรอ Astryx เพิ่ม
- [ ] **แก้นัดแล้ว snapshot ไม่เปลี่ยนตาม (ตั้งใจ)** — `updateSession()` ไม่แตะ snapshot
      ⇒ ถ้าแอดมินแก้ราคาแล้วอยากให้นัดที่สร้างไว้ใช้ราคาใหม่ **ต้องลบแล้วสร้างใหม่**
      ยังไม่มี UI อธิบายเรื่องนี้ให้แอดมินเข้าใจ
- [ ] **ยังไม่มีหน้า "นัดของฉัน" ฝั่งสมาชิก** — ตอนนี้ดูนัดได้จากหน้าก๊วนเท่านั้น
      สมาชิกที่อยู่หลายก๊วนต้องไล่เปิดทีละก๊วน (Phase 2 ปลายๆ)
- [x] ~~**`in_play → cancelled` ยังไม่ผ่าน close_session_with_charges**~~ — ✅ WO-2.8

---

## จาก WO-2.5 (ลงชื่อ + guest + waitlist + realtime)

### 🔴 ข้อจำกัดด้านความปลอดภัยที่ยอมรับไว้ใน MVP-0

- [x] ~~**guest token อยู่ใน query string**~~ — ✅ **WO-2.5-F**
      เปิดลิงก์ครั้งแรก → `/guest/<id>/claim` ตรวจ token → ตั้ง cookie httpOnly
      (path ผูกกับ registration นั้นคนเดียว) → redirect ไป URL ที่ไม่มี token
      · `cancelAsGuest()` อ่านจาก cookie ไม่รับ token จาก client อีกต่อไป
- [ ] **ยังไม่มีวิธีขอลิงก์ guest ใหม่ถ้าทำหาย** — token แสดงครั้งเดียว ระบบเก็บแค่ hash
      ถ้า guest ปิดหน้าไปโดยไม่เก็บลิงก์ ต้องให้แอดมินยกเลิกให้แทน
      ⇒ ควรมีปุ่ม "ออกลิงก์ใหม่" ฝั่งแอดมิน (เขียน hash ใหม่ทับของเดิม)

### UI ที่ยังไม่ได้ทำ (server action พร้อมแล้ว)

- [ ] **แอดมินลงชื่อแทนสมาชิก** — `registerMember()` เขียนแล้วแต่ยังไม่มีปุ่มในหน้านัด
- [ ] **แอดมินยกเลิกแทนสมาชิก** — `cancelRegistration()` รองรับแล้ว (ตรวจ
      `registration.cancel.other`) แต่หน้ารายชื่อยังไม่มีปุ่ม
- [ ] **ยังไม่เตือนก่อนยกเลิกหลัง cutoff** — DB คิด penalty ให้ถูกต้องแล้ว
      (`is_late_cancel` ใน event) แต่ผู้ใช้กดยกเลิกโดยไม่รู้ว่าจะโดนคิดเงิน
      ⇒ ต้องอ่าน `cutoff_hours` จาก snapshot มาเตือนก่อนกด

### realtime

- [ ] **realtime เปิดเฉพาะ `session_registrations`** (migration 0018)
      ถ้า Phase ถัดไปอยากให้ `games` sync สดด้วย ต้องเพิ่มเข้า publication เอง
      ⚠️ ทุกตารางใน publication กิน quota ของ free tier — เพิ่มเท่าที่จำเป็น
- [ ] **ยังไม่ได้ทดสอบ fallback ในเบราว์เซอร์จริง** — ตรรกะมี unit test คุมครบ
      (`lib/sync/fallback.ts`) แต่การต่อ/หลุดจริงยังไม่ได้ลองปิด realtime แล้วดูหน้าจอ
      ⇒ ทำตอน E2E (Playwright) ใน Phase 5

---

## จาก WO-2.6 (Matching Engine)

- [ ] **`avoidRepeat` ใช้วิธีสลับแบบ greedy** — ลองสลับทีละคู่จนกว่าจะแก้การซ้ำได้
      พอสำหรับคอร์ท 2-4 คอร์ทที่ก๊วนจริงใช้ แต่ไม่ได้ค้นหาแผนที่ดีที่สุดทั่วโลก
      ⇒ ถ้าวันหนึ่งมีก๊วนคอร์ทเยอะมากแล้วผลจับคู่ดูแปลก ให้กลับมาดูตรงนี้
      (อย่าเพิ่งแก้จนกว่าจะเจอปัญหาจริง — baseline §ADR "ไม่รับ" เตือนเรื่อง over-engineer)
- [ ] **ยังไม่มี Constraint stage** (คู่ห้ามเจอกัน / tag) — baseline §ADR "ไม่รับ" ระบุว่า
      ต้นทุนจริงคือ data model ของ constraint ไม่ใช่ engine ⇒ รอจนมีก๊วนต้องการจริง
      pipeline เสียบ stage เพิ่มได้อยู่แล้วโดยไม่ต้องรื้อของเดิม
- [x] ~~**`waitingSince` ยังไม่มีใครคำนวณให้**~~ — ✅ WO-2.7 (`session_console_queue()`)
- [x] ~~**ผลจัดคู่ยังไม่ถูกบันทึกลง `games`**~~ — ✅ WO-2.7 (`generateGames()` เขียนตามลำดับ engine เป๊ะ)
- [ ] **`games` ยังไม่มีคอลัมน์ทีม/ผลแพ้ชนะ** — ความหมายทีมอยู่ที่ลำดับคอลัมน์ (ADR-003)
      ถ้าอนาคตต้องเก็บสกอร์รายทีม ค่อยเพิ่มคอลัมน์แบบ expand → migrate → contract

---

## จาก WO-2.7 (Game Console)

- [ ] **[D-19] "ลากสลับ" ทำเป็นแตะเลือกแล้วแตะสลับ ไม่ใช่ drag & drop**
      baseline เขียนว่า "ลากสลับ" แต่แอปเป็น mobile-first และหน้านี้ใช้ตอนยืนอยู่
      ข้างคอร์ทจริง — drag & drop บนมือถือพลาดง่ายและ accessible ยาก
      ผลลัพธ์เท่ากันคือแอดมิน override ได้เสมอ ⇒ ถ้าอยากได้ drag จริงค่อยเพิ่มทีหลัง
- [x] ~~**ยังไม่มีปุ่มแก้จำนวนลูกย้อนหลัง**~~ — ✅ **WO-2.5-A** `update_game_shuttles()`
      แก้ได้เฉพาะตอนนัดยังไม่ปิดรอบ · หลัง `billing` raise `INVALID_TRANSITION` ·
      บันทึกค่าเดิม/ค่าใหม่ลง `event_logs`
- [x] ~~**`markNoShow` เขียน `session_registrations` ตรงผ่าน admin client**~~ — ✅ **WO-2.5-A**
      เป็น `mark_no_show()` แล้ว มี event log + state guard ระดับ DB
- [ ] **คอนโซลยังใช้ได้ทุกสถานะของนัด** — ไม่ได้บังคับว่าต้อง `in_play`
      ตั้งใจให้ยืดหยุ่นตอนทดสอบ แต่ควรพิจารณาจำกัดเมื่อ flow นิ่งแล้ว

---

## จาก WO-2.8 (SessionBilling)

### 🔴 ผลข้างเคียงของ ADR-002 ที่ต้องรู้

- [x] ~~**`flat_rate` ไม่มีการหาร ⇒ นโยบายปัดเศษยังไม่ถูกใช้จริงใน MVP-0**~~ — ✅ **WO-2.5-B**
      `court_plus_shuttle` ใช้ `splitEvenly()` จริงแล้ว · เทสต์ที่ 3/7/13 คน × 3 โหมด
      assert ว่า **surplus ≠ 0** ⇒ invariant มีเคสจริงพิสูจน์แล้ว (ADR-005)
- [x] ~~**สัดส่วนเก็บเงินตอนยกเลิกกลางคันไม่มีที่เก็บใน policy**~~ — ✅ **ADR-004**
      เพิ่ม `midway_cancel_ratio` เข้า schema · ก๊วนตั้งค่าตั้งต้นเองได้ในหน้าตั้งค่า ·
      แอดมินแก้ได้อีกทีตอนกดยกเลิกจริง · ค่าที่ใช้จริงบันทึกลง `breakdown`
- [ ] **`isMonthlyMember` อ่านตอนปิดรอบ ไม่ได้อยู่ใน snapshot**
      เป็นคุณสมบัติของคน ไม่ใช่ของราคา (คนสมัครรายเดือนกลางเดือนได้)
      ⇒ ถ้าเปลี่ยนสถานะรายเดือนหลังเล่นแต่ก่อนปิดรอบ ยอดจะเปลี่ยนตาม — ตั้งใจ
      แต่ต้องระวังเมื่อทำ MembershipBilling ใน Phase 2.5

### ยังไม่ได้ทำ

- [x] ~~**`confirmed` ที่ไม่เคยเช็คอินถูกคิดเหมือน no-show**~~ — ✅ **WO-2.5-A**
      ปุ่ม "เช็คอินทุกคน" (`check_in_all()`) + ด่าน `CONFIRMATION_REQUIRED` ตอนปิดรอบ
      ทั้งที่ไม่มีใครเช็คอินเลย (⚠️ พฤติกรรมการ**คิดเงิน**ยังเหมือนเดิม — เปลี่ยนแค่ว่า
      ต้องมีคนยืนยันก่อน ไม่ใช่เกิดขึ้นเงียบๆ)
- [x] ~~**ยังไม่มีหน้าสรุปยอดก่อนกดปิดรอบ**~~ — ✅ **WO-2.5-A**
      `/gangs/[gangId]/sessions/[sessionId]/close` + `previewSessionCharges()`
      (ใช้ `calculateSessionCharges()` ตัวเดียวกับตอนปิดจริง ⇒ ตัวเลขไม่มีทางเบี่ยง)

---

## จาก WO-2.9 (Payments)

- [x] ~~**payment ยังไม่ผูกกับ charge เป็นรายรายการ**~~ — ✅ **WO-2.5-D**
      `create_payment_for_charges()` เขียน `payment_allocations` แล้ว ⇒ 1 สลิปครอบหลายคนได้
      และ reconcile ระดับ charge ได้จริง (`charge_outstanding()`)
- [x] ~~**ออกใบจ่ายซ้ำได้**~~ — ✅ **WO-2.5-D** ถ้ามีใบที่ยังไม่ `verified`
      ครอบ charge **ชุดเดียวกันเป๊ะ** อยู่แล้ว จะคืนใบเดิมแทนการออกใหม่
      (ชุด charge ต่างกัน = คนละใบ ไม่เหมารวม)
- [x] ~~**ยังไม่มี `payment_adjustments` (refund/correction)**~~ — ✅ **WO-2.5-D**
      `add_payment_adjustment()` (refund/correction/credit) ระดับ charge · append-only ·
      มี trigger กัน UPDATE `session_charges.amount` ของหนี้ที่ verify แล้ว
- [ ] **ไม่ได้ตรวจว่ายอดในสลิปตรงกับยอดที่เรียกเก็บ** — แอดมินดูเอง
      (OCR สลิป/เชื่อม API ธนาคารไม่อยู่ใน baseline)

---

## จาก WO-2.10 (Notifications)

- [ ] **`in_app` ไม่มีปลายทางภายนอกให้ยิง** — แถวใน `notifications` คือตัวข้อความเอง
      worker จึงแค่บันทึกว่าถึงมือแล้ว ที่ยังให้เดินผ่านคิวเพราะ Phase 4 จะมี `line`
      ที่ต้องยิง API จริง ⇒ ให้ทั้งสอง channel เดินเส้นทางเดียวกันตั้งแต่แรก
      **ผลข้างเคียง**: กระดิ่งแสดงตั้งแต่ตอนเข้าคิว (ไม่รอ worker) — ตั้งใจ
- [ ] **ยังไม่มี notification ของ "ประกาศ"** — baseline §โมดูล ข้อ 6 ระบุไว้
      แต่หน้าประกาศเป็นงาน Phase 3 ⇒ เข้าคิวตอนโพสต์ประกาศได้เมื่อทำหน้านั้น
- [ ] **แจ้งเตือนเข้าคิวจาก server action ไม่ใช่จาก DB function**
      เพราะ `transition_session()` / `close_session_with_charges()` apply บน cloud แล้ว
      การ `CREATE OR REPLACE` ต้องคัดลอก body ทั้งก้อน เสี่ยงพิมพ์ตกในฟังก์ชันที่คุมเงิน
      ⇒ **เรียก `transition_session()` ตรงจาก SQL (เช่น seed) จะไม่มีแจ้งเตือน** — ยอมรับได้
      แต่ถ้าวันหนึ่งมี flow อื่นที่เปลี่ยนสถานะโดยไม่ผ่าน server action ต้องเติมเอง
- [ ] **ไม่มี realtime บนกระดิ่ง** — ต้อง refresh หน้าถึงจะเห็นของใหม่
      (`notifications` ไม่ได้อยู่ใน publication — เปิดเพิ่มได้ แต่กิน quota free tier)

---

## จาก baseline ที่ยังไม่มี WO (บันทึกกันลืม)

- [ ] Phase 2 ยังไม่แตก WO — baseline สั่งให้แตกตอนจบ Phase 1 (อย่าแตกล่วงหน้า)
- [ ] `STATE.md` handoff protocol ระหว่าง session — `AGENT-EXECUTION.md` บอกว่าจะเพิ่มเมื่อเจอปัญหา context จริง

---

## จาก WO-3.E (Discovery + join request)

### 🔴 ความปลอดภัย — `anon` อ่านคอลัมน์ลับของก๊วน public ได้

- [x] ~~**`gangs_select_public` (0010) เปิดทั้ง "แถว" ไม่ใช่แค่ metadata**~~ — ✅ **WO-3.G / ADR-007**
      เลือกทางเลือก (ข): ถอด policy + `revoke select from anon` (migration `0034`)
      คนนอกอ่านก๊วนผ่าน `search_public_gangs()` เท่านั้น · เทสต์ `tests/rls/public-gang-exposure.test.ts`
      ✅ **ปิดแล้วด้วย ADR-009** (17 ส.ค. 2026): เลือก **ไม่ย้าย** — ผู้รับข้อมูลคือสมาชิกที่ต้อง
      โอนเงินให้ก๊วนนั้นอยู่แล้ว · คนนอกถูกปิดไปแล้วโดย ADR-007
      🔴 ต้องกลับมาทบทวนถ้าวันหนึ่งเปิดให้คนนอกก๊วนอ่าน `sessions`/`snapshot` ได้
      <details><summary>ข้อมูลที่ใช้ตัดสิน</summary>
      `sessions.snapshot.promptpay_id` เก็บค่าเดียวกันไว้อยู่แล้ว (723 นัดบน local) และสมาชิกอ่าน
      snapshot ได้ ⇒ ย้ายคอลัมน์อย่างเดียวไม่ได้ทำให้สมาชิกมองไม่เห็นค่านี้
      ถ้าจะทำจริงต้องแตะ snapshot ซึ่งแช่แข็งราคาไว้ (CLAUDE.md §2.4)
      </details>

  <details><summary>บริบทเดิมของช่องโหว่</summary>
      RLS กรองได้แค่ระดับแถว ⇒ ใครก็ได้ที่มี anon key ยิง
      `GET /rest/v1/gangs?select=promptpay_id&is_public=eq.true` แล้วได้
      **PromptPay ID (เบอร์โทร) ของทุกก๊วนที่เปิดสาธารณะ** — ยืนยันของจริงบน local แล้ว
      (`settings` / `cancellation_policy` / `features` ก็หลุดชุดเดียวกัน)
      · discovery ทำให้ก๊วนเปิด `is_public` กันมากขึ้น ⇒ ความเสี่ยงโตตามฟีเจอร์นี้
      · **ไม่ได้แก้ใน WO-3.E** เพราะการตัดสินว่า "metadata สาธารณะ" คือคอลัมน์ไหน
        เป็นเรื่องสถาปัตยกรรม (baseline §RLS เขียนแค่ว่า "ก๊วน public เปิดอ่าน metadata")
      · ทางเลือกที่ประเมินไว้:
        (ก) column-level grant ให้ `anon` เหลือเฉพาะ `id,name,description,area,is_public,timezone`
            — ปิดเคสคนนอกที่ไม่ล็อกอิน แต่ **ผู้ใช้ที่ล็อกอินแล้วยังอ่านได้** เพราะ grant
              เป็นราย role ไม่ใช่รายแถว (สมาชิกก๊วนต้องใช้คอลัมน์เหล่านั้นจริง)
        (ข) ถอด `gangs_select_public` ทิ้ง แล้วให้ทุกการอ่านของคนนอกผ่าน
            `search_public_gangs()` (security definer ที่คืนเฉพาะคอลัมน์ปลอดภัย) —
            ปิดสนิททั้งสอง role แต่ขัดตัวอักษรของ baseline ⇒ ต้องมี **ADR**
        (ค) ย้าย `promptpay_id` ออกจาก `gangs` ไปตารางที่ server-only เหมือน `gang_line_configs`
      · **ควรปิดก่อนเปิด discovery ให้ผู้ใช้จริง**
  </details>

- [x] ~~**`event_logs` ยังเป็นระดับก๊วน**~~ — ✅ **WO-5.D** (`0039`) รัดที่ RLS แล้ว
      สมาชิกอ่าน event เรื่องเงิน (`payment.*` · `session.charges_committed` ·
      `membership.fees_generated` · `audit.*`) จาก API ตรงไม่ได้ · มีเทสต์เทียบกติกา SQL
      กับ `adminOnly` ของ `domain/reports/timeline.ts` ว่าตรงกันเป๊ะ

  <details><summary>บริบทเดิม</summary> — สมาชิกทั่วไปยิง PostgREST อ่าน `payload` ดิบได้
      (ไทม์ไลน์กรอง `adminOnly` ที่ชั้น `domain/` เท่านั้น — ตัดสินไว้ตั้งแต่ WO-3.C)
      ⇒ ถ้าจะปิดจริงต้องรัด RLS ของ `event_logs` ตาม event type ซึ่งกระทบทุกหน้าที่อ่าน timeline
  </details>
- [x] ~~**`coupons_select` ให้สมาชิกทุกคนเห็นคูปองทั้งก๊วน**~~ — ✅ **WO-5.D**: ตรวจแล้ว
      **ไม่ต้องแก้** เพราะคูปองเป็นของ **ก๊วน** ไม่ใช่รายคน (`gang_id` + `code` ไม่มีคอลัมน์เจ้าของ)
      ⚠️ ถ้าวันหนึ่งมีคูปองรายคน **ต้องกลับมารัด policy ก่อนเปิดใช้**
- [x] ~~**`payment_adjustments_select` เปิดเฉพาะแอดมิน**~~ — ✅ **WO-5.D** (`0039`)
      เจ้าของหนี้เห็นรายการคืนเงินของตัวเองได้แล้ว · คนอื่นในก๊วนยังไม่เห็น
- [ ] **walk-in ยังต้องให้แอดมินเปิดลิงก์เชิญเอง** — WO-3.E ใช้ลิงก์เชิญของ WO-2.5 ตามที่ scope กำหนด
      ยังไม่มีปุ่ม "รับ walk-in" ที่หน้างานที่ออกลิงก์/QR ให้ในคลิกเดียว

---

## จาก WO-5.E (Playwright + CI gates)

- [ ] **หาง smoke ยังไม่ครอบ: ลงชื่อ → เช็คอิน → ปิดรอบ → เห็นยอด**
      ปุ่ม "ลงชื่อเข้านัด" ในหน้ารายละเอียดนัดกดผ่าน Playwright แล้วปุ่ม "ยกเลิกการลงชื่อ"
      ไม่โผล่ (ยังไม่ได้หาสาเหตุ — อาจเป็น server action ที่ต้องรอ refresh หรือเงื่อนไขของ
      `RegistrationActions`) · เส้นนี้ครอบอยู่แล้วใน `tests/e2e/mvp0-full-path.test.ts`
      ระดับ DB function + domain ⇒ ไม่ใช่ช่องโหว่ของระบบ แต่เป็นช่องว่างของ **การพิสูจน์ผ่าน UI**
- [ ] **`lib/supabase/client.ts` โยน error แล้วพังทั้งหน้า** เมื่อ `NEXT_PUBLIC_*` ไม่ถูก inline
      ตอน build — ควรทำให้ฟีเจอร์ realtime degrade เป็น polling (ซึ่งมีอยู่แล้วใน `lib/sync/fallback.ts`)
      แทนที่จะทำให้ทั้งหน้าใช้ไม่ได้

---

## จาก Phase 6 planning (Redesign — ของที่ hi-fi มีแต่ไม่อยู่ใน Track A)

> รายละเอียด + ข้อขัดแย้งอยู่ที่ `docs/phase6-redesign-plan.md` §3 / §5 · ทุกข้อต้องมี ADR ก่อนทำ
> ⚠️ ADR ในโฟลเดอร์ design (`ADR-002…008`) **เลขชนกับ baseline** — ตอนรับเข้าให้ใช้เลข ADR-010 ขึ้นไป

- [ ] **B1 LINE Login เป็นทางเข้าหลัก** — เจ้าของงานเลือกแทน SMTP (26 ต.ค. 2026) · ต้องมี ADR · "ลืมรหัสผ่าน" ยังใช้ไม่ได้จนกว่าจะเสร็จ
- [ ] **B2 ออกจากก๊วน (#55) + โอน owner (#55b)** — ★ อันดับสอง · DB function ใหม่ 2 ตัว
- [ ] B3 PDPA consent + export + ลบบัญชี (#56, #56b) — ควรทำก่อนเปิด discovery ให้คนวงกว้าง
- [ ] B4 สรุปผลผ่านไลน์แบบคัดลอกข้อความ (#48)
- [ ] B5 เครดิต (#57, #52b, #34) — ✅ **เจ้าของงานเอา** (26 ต.ค.) · ร่าง ADR-010 ใน plan §9
- [ ] B6 `courts` เป็น entity + ตารางสนาม (#49, #47)
- [ ] B7 นโยบายหารค่าลูก 3 แบบ (#14b) — ต้องเข้ากับ ADR-005 เดิม
- [ ] B8 คิวของฉัน + ขอพัก 1 รอบ (#58)
- [ ] B9 สต็อกลูก (#60)
- [ ] B10 ผลเกม + Elo + ตั้งค่า ranking (#62, #39b, #50)
- [ ] B11 → **ไม่ทำ offer 15 นาที** · เจ้าของงานเลือก: สละสิทธิ์ไม่โดนปรับภายใน 3 ชม.หลังถูกเลื่อน + แอดมินเลื่อน/เปลี่ยนคนเอง (ร่าง ADR-011 ใน plan §9)
- [ ] B12 ช่วยเหลือ + feedback (#66)
- [ ] B13 Custom roles (#65) · B14 ความชอบในการจับคู่ (#64) · B15 Web push (#54) — **เจ้าของงานให้กลับเข้าแผน** (26 ต.ค. 2026) · ต้องมี ADR กลับคำ baseline ทุกข้อ
- [ ] ลาก-วางจริงใน #25 / #47 — คง D-19 (แตะเลือก-แตะสลับ) ไว้ก่อน
- [ ] เปลี่ยนชื่อแบรนด์ในแอปเป็น "BadGame" — เจ้าของงานให้คง "Gang Badminton" ไว้ก่อน (25 ต.ค. 2026)
- [ ] **(QA WO-6.0 · B)** `extends: neutralTheme` พาสี ProgressBar ค่าเดี่ยว (ไม่ใช่ light-dark) มาด้วย — override ใน `theme/src` ก่อนใช้ ProgressBar ครั้งแรก
- [ ] **(QA WO-6.0 · C)** หน้านัด: ช่อง "รับสูงสุด" ล้นการ์ด · datetime-local native ไม่เข้าชุด · primary 3 ปุ่มในจอเดียว → WO-6.6
- [ ] **Playwright 1.62 หา `chromium_headless_shell-1234` ไม่เจอบนเครื่องนี้** (มีแค่ 1223) — ตอนนี้รันด้วย `channel: 'chrome'` · ควร `npx playwright install chromium` (ต้องอนุมัติ)
- [ ] **(QA WO-6.1a · e)** org admin ที่ไม่ได้เป็นสมาชิกก๊วนไม่ได้ shell (layout ส่งแค่ role จาก `gang_members`) — `buildGangMenu` รองรับ `orgRole` แล้ว · ต้องตัดสินก่อนว่า org admin ควรใช้หน้าก๊วนได้ไหม
- [ ] **(QA WO-6.1a · b)** tap target < 44px ที่เหลือ: ปุ่ม size sm (members/settings) · Selector role · checkbox/radio — แก้ในใบที่ reskin หน้านั้น
- [ ] **(WO-6.1b)** `server/actions/auth.ts:72,96` ส่ง error ภาษาอังกฤษของ Supabase Auth ต่อเป็น `VALIDATION_ERROR` ⇒ หน้าจอตกไป fallback · ควรแปลเป็นไทยที่ server (@gb-backend)
- [ ] **(WO-6.1b)** ทบทวน 4 จุดที่ต่อ `(err as Error).message` เข้า response (`sessions.ts:88/225` · `finance.ts:77` · `membership.ts:155`) — อาจพาข้อความภายในไปถึงผู้ใช้
- [ ] **(WO-6.1b · ทางเลือก B)** เพิ่ม `fields` ใน API contract ให้ validation บอกรายช่องได้ — เปลี่ยน contract ต้องมี ADR
- [ ] **(WO-6.1b)** หน้า 404 ของ path ที่ไม่มีจริง (เช่น `/xyz`) เสิร์ฟ HTML ที่ prerender (`/_not-found`) แต่ proxy ใส่ CSP แบบ nonce เพราะ pathname ไม่ตรง `STATIC_ROUTES` ⇒ สคริปต์บนหน้า 404 ถูกบล็อก (ลิงก์ยังใช้ได้) · ทางแก้: ทำ not-found เป็น dynamic หรือให้ proxy รู้จัก 404 — ต้องแตะ `lib/security/csp.ts` (มีเทสต์คุม)
- [x] ~~**open redirect ที่ `/sign-in?next=`**~~ — เดิมส่ง `next` ดิบเข้า `router.replace` · ปิดใน WO-6.1b ด้วย `safeNext()` (เจอโดย @gb-frontend 27 ต.ค. 2026) — 🔴 **มีอยู่บน production ตั้งแต่ v1.0.0** จนกว่าจะ merge
- [ ] **(WO-B2 · ADR-012)** `changeMemberRole` / `removeMember` (`server/actions/members.ts`) ยังกัน "owner คนสุดท้าย" ด้วย count แล้วค่อย update ใน TS (check-then-act) และ RLS `gang_members_update_admin` ให้ admin UPDATE `role` ตรงได้ ⇒ สองคำสั่งพร้อมกัน/ยิงตรงผ่าน PostgREST ทำให้ก๊วนไม่มี owner ได้ · แก้โดยย้ายเข้า DB function (หรือ constraint trigger "owner ≥ 1") — ต้องมี WO + ADR
- [ ] **(WO-B2 · ADR-012)** `is_monthly_member` / `monthly_member_*` ไม่ถูกรีเซ็ตตอนออกจากก๊วน (ทั้ง `leave_gang()` และ `removeMember`) ⇒ คนที่กลับเข้ามาผ่าน `add_gang_member_by_email` / `decide_join_request` (กู้แถวเดิม) จะกลับมาเป็นสมาชิกรายเดือนทันทีและโดนออกบิลรายเดือน · ควรตัดสินว่ารีเซ็ตตอนกู้แถวหรือตอนออก
- [ ] **(WO-B2 · UI → Track A)** หน้าเก็บเงินของแอดมิน (`app/gangs/[gangId]/payments/page.tsx` ~บรรทัด 134) กรอง `gang_members.deleted_at is null` ตอนทำตัวเลือกผู้จ่าย ⇒ คนที่ออกแล้วแต่ยังมียอดค้างหายจากตัวเลือก · และหน้าออกจากก๊วนต้องแสดง `outstandingAmount` จาก `leaveGang()` (ผู้ออกอ่านรายการหนี้เองไม่ได้อีกหลังออก)
- [ ] **(WO-B2)** ผู้ออกที่ถือที่ confirmed เลย cutoff ในก๊วนที่ตั้ง `allow_cancel_after_cutoff = false` ออกไม่ได้ (`CANCEL_CUTOFF_PASSED`) — UI ต้องบอกให้ติดต่อแอดมิน/รอนัดผ่านไป · ถ้าเจ้าของงานอยากให้ออกได้เสมอ ต้องมี ADR ว่าจะข้าม policy นี้ได้อย่างไร
- [ ] **(พบระหว่าง WO-B2/B1.a)** `tests/security/rate-limit.test.ts:163` ล้มบน Windows — เทียบ path `server/security/rate-limit.ts` กับ `server\security\rate-limit.ts` (path separator) · ใช้ `path.posix`/normalize ในเทสต์
- [ ] **(WO-B1.a)** `startLineSignIn` ใช้ `resolveAppOrigin()` แล้ว แต่ magic link (`server/actions/auth.ts`) กับ `line.ts:515` ยังสร้าง origin คนละแบบ — รวมให้ใช้ตัวเดียว
- [ ] **(WO-B1.c)** หน้าโปรไฟล์: ผูก/ถอด LINE ระดับบัญชีด้วย `linkIdentity`/`unlinkIdentity` (spike S2) — รอเจ้าของงานตั้งค่า LINE Login ตาม `docs/ops/line-login-setup.md`
- [ ] **(QA B2)** `tests/seed/idempotency.test.ts` flaky เมื่อหลายบอทเขียน Supabase local ตัวเดียวกัน (นับแถวทั้งฐาน) — นับเฉพาะแถวของ seed หรือแยก DB ต่อเทสต์ · ทางแก้ rate-limit test บน Windows: `found.push(rel.split(sep).join('/'))` ใน `sourceFiles()`
- [ ] **(WO-6.2 · ทางเลือก ข)** server action `registerGuestByMember` — ให้สมาชิกลงชื่อ guest จากหน้านัดได้เอง (ตอนนี้ guest เกิดทางเดียวผ่านลิงก์ `/join/[token]`) + เตือนชื่อซ้ำฝั่ง server · ต้องตัดสินก่อนว่าสมาชิกทุกคนพา guest ได้ไหม / นับโควตาอย่างไร (แตะ registration state machine → @gb-backend)
- [ ] **(WO-6.2)** guest ที่ลงผ่านลิงก์ `/join/[token]` มี `registered_by = null` (`register_guest` ส่ง null) ⇒ แสดง "พามาโดยใคร" ไม่ได้ · ควรบันทึกคนสร้างลิงก์เชิญ (@gb-backend · แตะ registration)
- [ ] 🟠 **(QA B11)** `sendSessionReminders` (`server/notifications/reminders.ts:63`) select นัดที่ open ใน 14 วันโดยไม่แบ่งหน้า ⇒ PostgREST ตัดที่ `max_rows = 1000` ⇒ ถ้านัดเปิดเกิน 1000 จะไม่เตือนส่วนที่เกิน**แบบเงียบ** (เห็นแล้วใน local 1997 นัด: `tests/sessions/reminders.test.ts` ล้ม 5) · แก้: แบ่งหน้า `range()` หรือกรอง horizon ใน SQL ให้แคบ (@gb-integrations)
- [ ] **(QA)** Supabase local ใช้ร่วมกันทุกบอท ⇒ `db reset` กลางคันทำให้เทสต์ของคนอื่นล้ม (QA เจอ 53 ตัว) · กติกา: แจ้ง @gb-planner ก่อน reset · ระยะยาว: แยก DB ต่อ worktree
- [ ] **(QA B11.1)** `cancelPreview` server action ยังไม่มีเทสต์ระดับ TS (มีแค่ระดับ DB) — เพิ่มเทสต์ assertCan cancel.self/cancel.other + map ผล
- [ ] **(QA 6.2)** timeline หน้านัดยังโชว์ event ดิบ เช่น "เหตุการณ์: registration.waitlisted" — ต้องมี map ชื่อ event → ข้อความไทย (@gb-frontend)
- [ ] **(6.4a)** หัวกระดานคิวสด "ใช้ลูกไปรวม" ตาม hi-fi ยังไม่ทำ — query เกมที่จบ limit 50 ⇒ ต้องมี aggregate ฝั่ง server (sum shuttles ต่อนัด) ก่อน (@gb-backend, R+)
- [ ] **(6.4b · K28b)** "ยอดรวมไม่ลงตัว — ปิดรอบไม่ได้" ตาม hi-fi = กติกาเงินใหม่ (DB ไม่บล็อก · ตามสูตร surplus = เก็บรวม − ต้นทุน เสมอ) → ต้องให้เจ้าของงานตัดสินว่าต้องการด่านนี้ไหม (เช่น บล็อกเมื่อ surplus < 0)
- [ ] **(QA 6.4a)** หน้า scan: network error ระหว่างสแกน ยังไม่มีทางทดสอบ headless (ต้องใช้กล้อง) → ทดสอบมือบนมือถือจริงตอน UAT
- [x] (QA 6.4a) เปลี่ยนตัวข้ามคอร์ทได้ = ฟีเจอร์เดิมของ `substitute_game_player` (migration 0020) — planner ยอมรับ ไม่ใช่บั๊ก
- [ ] **(QA R2)** `sendPaymentReminders` ยังเป็น `.order(created_at desc).limit(500)` ครั้งเดียว ⇒ ยอดค้างเกิน 500 แถว ยอดเก่าสุดไม่ถูกเตือนแบบเงียบ — ใช้ keyset แบบ B13 (@gb-integrations)
- [ ] **(QA R2)** `tests/sessions/reminders.test.ts:445` flaky — claim_notifications(50)×20 หยิบจากทั้ง DB (pending สะสม >1000) ⇒ แถวของเทสต์หลุด · แก้ให้เทสต์ claim/ตรวจเฉพาะแถวของ gang ทดสอบ หรือเคลียร์ pending ของ fixture ก่อน (@gb-integrations)
- [ ] 🟡 **(R2.1 · รอเจ้าของงานตัดสินเมื่อข้อมูลโต)** `sendPaymentReminders` ไล่ charge ค้างทั้งตารางทุกรอบ cron (ถูกต้องเพราะ dedupe แต่ O(n)) · ทางเลือก: ตัดย้อนหลัง N วัน = ยอดค้างเก่ากว่า N จะไม่ถูกเตือนอีก (เปลี่ยนกติกา) — ยังไม่จำเป็นจนกว่าจะมีข้อมูลจริงหลายพันแถว
- [ ] **(6.3 · ตัดจาก hi-fi เพราะ schema ไม่รองรับ)** จ่ายเงินสดที่สนาม (ต้องมีสถานะ/action cash) · โน้ตถึงแอดมินตอนส่งสลิป (คอลัมน์ note) · ชื่อบัญชีผู้รับ PromptPay (คอลัมน์ใน gang settings) · progress % + ยกเลิกอัปโหลด (XHR/tus) · รับ HEIC/8MB (bucket ตอนนี้ 5MB jpeg/png/webp/pdf) · "QR หมดอายุ" ไม่ทำ (PromptPay QR สถิต)
- [ ] **(ADR-010 · B5b)** refund ของ charge ที่จ่ายด้วยเครดิต → คืนเข้าเครดิต · ยกเลิกนัดที่จ่ายแล้ว → เครดิต · leave_gang แสดง/คืนยอดเครดิตคู่ยอดค้าง · แอดมินเติม/จ่ายคืนเงินสด
- [ ] **(ADR-010 · ตรวจตอน B5a QA)** payment reminder ต้องไม่เตือนคนที่เครดิตหักจนยอดค้าง 0 (`shouldRemindPayment` ใช้ ledger ที่รวม allocation credit แล้ว — ให้ QA ยืนยัน)
- [ ] 🟡 **(QA ใบ 12)** `session_charges.breakdown` เก็บค่าที่ปัดแล้วต่อหมวด (court_fee 167.00 / shuttle_fee 45.00) แต่ h28 แสดงส่วนที่ควรจ่ายจริง (166.67 / 44.44 + ปัด 0.89) — รวมเท่ากัน · หน้าฝั่งสมาชิก (R3/6.3) ต้องใช้ชุดตัวเลขเดียวกับแอดมิน (ตัดสินใน R3)
- [ ] (QA ใบ 12) /close ของแอดมินก๊วนอื่นคืน HTTP 200 + หน้า notFound (stream) ไม่ใช่ 404 — ไม่รั่วข้อมูล · กระดานที่ 1920 ยังใช้พื้นที่ราวครึ่งจอ · ตัว ฿ บน Windows Chrome เป็น fallback font สีเพี้ยน
- [x] ➡️ WO-R4 (เจ้าของงานเลือก ก 28 ต.ค.) **(ADR-014 ข้อค้นพบ)** `waitlist.promoted`, `session.opened`, `payment.due` (enqueue_session_notification 0023:85 / promote 0041:337) insert `in_app` ตรง ไม่ผ่าน `enqueue_notifications()` ⇒ LINE ไม่เคยได้ 3 เหตุการณ์นี้ (line-message.ts มีข้อความรออยู่) · แก้ = ให้ทั้ง 3 เรียก enqueue_notifications + `p_channels` (แตะ promote ⇒ @gb-backend + QA เข้ม)
- [ ] **(WO-B5a · UI → Track A/6.5)** "เก็บได้จริง" ต้องไม่รวมเครดิต: query ที่เลือก `payment_allocations(amount, payments(status))` (reports/payments/pay pages, `server/line/liff.ts`, `server/notifications/reminders.ts`) ต้องเพิ่ม `source` แล้วกรอง `source = transfer` เฉพาะตัวเลข "เก็บได้จริง" (ยอดค้างยังนับทุก source) · แสดง "เงินที่ก๊วนติดสมาชิก" จาก `listGangCredits()` · แสดงเครดิตของฉันจาก `getMyCredit()`
- [ ] **(WO-B5a)** ยังไม่มี server action สำหรับ "ใช้เครดิตจ่ายหนี้เก่า" (DB `apply_credit(gang,user,charge_ids)` พร้อมแล้ว · หักอัตโนมัติจับเฉพาะหนี้ใหม่) — ต้องตัดสินว่า member กดเองหรือแอดมินเป็นคนกด ก่อนทำ action/ปุ่ม
- [ ] 🟡 **(QA ใบ 13 · B5b)** N1 `credit_ledger` เรียงด้วย created_at ไม่ตรงลำดับล็อกจริง (clock skew µs) ⇒ ประวัติเครดิตจะโชว์ balance_after กระโดด · เงินไม่ผิด (cache = Σ) · แก้: คอลัมน์ `seq` ต่อ (gang,user) เขียนใต้ FOR UPDATE + unique · `expectCreditConsistent` อาจ flaky
- [ ] 🟡 **(QA ใบ 13 · B5b)** N2 `record_overpayment` ไม่มีเพดาน (สลิป 1.00 บันทึกเครดิต 500 ได้) ⇒ เก็บยอดโอนจริงไว้เทียบ / audit / UI เตือนเมื่อเกินยอดสลิป
- [ ] (QA ใบ 13) coverage: probe concurrency ×20 ของ QA เองรันได้รอบแรก (ไม่มี deadlock ยอดถูก) แต่ assert ของ probe ผิด แก้ไม่ได้เพราะติดอนุมัติ · เทสต์ของเจ้าของงาน 4 ทาง×20 ผ่าน 5 รอบ ⇒ planner รับ
- [ ] 🟡 **(B5b-1 · R2.2 → @gb-integrations หลัง R3)** reminders.test.ts B13.1 "ยอดค้างที่เก่าสุด…หลายหน้า" ล้มเมื่อ DB ร่วมมี session_charges หลายพัน: pageSize = floor(total/4) > PostgREST max_rows 1000 ⇒ อ่านถูกตัด · แก้เทสต์ให้ pageSize ≤ 1000 (เช่น min(total/4, 500)) — ไม่ใช่บั๊กโค้ด production (PAGE_SIZE 500)
- [ ] **(B5b-2 · งาน 6.5 UI)** รายงานการเงิน `app/gangs/[gangId]/reports/page.tsx` ต้องส่งเข้า `calculateFinanceReport`: `charges[].creditAllocated` (allocation `source = 'credit'` ที่ verified) · `overpayments` (credit_ledger type overpayment) · `memberPayouts` (cash_payout) ไม่งั้น "เก็บได้จริง" ยังนับเครดิตซ้ำ (ADR-010 Q4) · หน้า UI เครดิต: ขั้น 1 `addChargeAdjustment(type credit ติดลบ)` → ขั้น 2 `returnChargeToCredit` · ช่องกรอก "ยอดที่โอนจริง" (`setPaymentReceivedAmount`) ก่อนปุ่มบันทึกโอนเกิน · `LedgerPanel` ยังไม่รู้จัก adjustment type `credit_return` (แสดงเป็นยอดบวกใน adjustments)

- **[R-roles · defense-in-depth] ด่านสิทธิ์ใน DB ของ `add_gang_member_by_email` / `decide_join_request` + ฟังก์ชันจัดนัด/เกมที่ไม่มีด่าน role (`transition_session`, `check_in_registration`, `bulk_check_in`, `mark_no_show`, `substitute_game_player`, `correct_game_shuttles` ฯลฯ — พบใน R-roles-2b · `publish_announcement` — พบใน R-roles-2c)** (พบใน R-roles-0.1 `2e000f6`, 31 ต.ค. 2026): ทั้งสองฟังก์ชันเชื่อ `p_actor_id` ไม่เช็ค role ใน DB (รวม `p_role='owner'` ที่ actor เป็น member) · ด่านจริงคือ `can()` ฝั่ง TS + EXECUTE เฉพาะ service_role ⇒ ไม่ใช่ช่องโหว่จาก client แต่ถ้า server action ใดเรียกผิดจะไม่มีด่านที่สอง · ทำเป็นใบแยกหลัง R-roles-2 (ใช้ actor_is_gang_admin/has_gang_permission + ห้ามมอบ owner ผ่านฟังก์ชันนี้) · golden role-matrix จะเปลี่ยนช่องนี้ ⇒ ต้องอธิบายต่อ QA

- **[perf] event_logs RLS เรียก `is_gang_member` ต่อแถว** (พบใน R-roles-2a, 31 ต.ค. 2026): local 155k แถว query ของสมาชิกทั่วไป ~3.5s (มีอยู่ก่อน R-roles) · แก้แบบ InitPlan เดียวกับ `gangs_with_permission` (เช่น `gang_id = any((select my_gang_ids())::uuid[])`) · วัด row count ของ event_logs บน cloud ก่อนจัดลำดับ
- **[test infra] Windows EADDRINUSE 127.0.0.1:54329** เมื่อรัน vitest ทั้งชุดติดกันหลายรอบ (ephemeral port หมด) ⇒ ไฟล์สุ่มล้ม · รันเดี่ยวผ่าน · พิจารณา pool reuse / เว้นช่วงระหว่างรอบ
- **[test infra] template-generate "แก้จำนวนคน→นัดเดิมคงเดิม" timeout 30s ในชุดเต็ม** (พบ R-roles-2b, 31 ต.ค. 2026): job สแกน template ทั้ง shared DB (log invalid/missing pricing จำนวนมาก) · รันเดี่ยวผ่าน · ให้เทสต์ scope fixture gang แบบ R2.3 หรือ job รับ filter gang สำหรับเทสต์ (ต้องเสนอก่อนถ้าแตะ production)
- **[flags] member_statistics policy (0031) ไม่เช็ค `features.statistics` สำหรับ admin/owner** (พบ R-roles-2c): ปิด flag แล้ว admin ยังอ่านสถิติทั้งก๊วนผ่าน DB ได้ (UI/can() ซ่อนอยู่) · ผู้ถือ statistics.view.all ถูก gate ด้วย flag ใน policy แล้ว · ตัดสินว่าจะให้ admin ถูก gate ด้วยหรือไม่ (ถ้าใช่ = เปลี่ยนพฤติกรรม ต้องถามเจ้าของงาน)

## จาก QA ใบ 23–24 + build infra (รับเข้าจาก planner 28 ต.ค. 2026)

- [ ] 🟡 **[security-hardening · 6.5a] `server/payments` `scopedFinanceNames()` ไม่ตรวจ gang scope เอง** (commit `623d3f5`): ใช้ `supabaseAdmin()` (service-role, bypass RLS) ดึงชื่อสมาชิกเก่า · ตอนนี้ความปลอดภัยพึ่งแค่ comment ว่า caller ต้องส่ง ID ที่ scope แล้ว ⇒ ย้ายการตรวจ gang scope เข้าไปในฟังก์ชันเอง (รับ `gangId` แล้ว filter) + test กรณีส่ง ID ของ gang อื่นต้องไม่คืนชื่อ · callsite ปัจจุบัน 2 จุดยังถูกต้อง จึงยังไม่ใช่ bug ที่ใช้งานจริง (ที่มา: QA ใบ 24)
- [ ] 🟡 **[observability · 6.3] catch ที่ไม่ log exception ใน `CreateMyPaymentButton.tsx` / `PaySlipForm.tsx`**: มี catch บางจุดที่ `setError` ให้ผู้ใช้เห็น แต่ไม่ log exception จริงไว้ · เทียบกับ CLAUDE.md §5 (ห้าม swallow error) ⇒ เพิ่ม log (โดยไม่ log ข้อมูลลับ/สลิป) ที่ทุก catch (ที่มา: QA ใบ 23)
- [ ] 🟢 **[build-infra idea] ย้าย Noto Sans Thai ไปใช้ `next/font/local` กับไฟล์ woff2 ที่ commit เข้า repo** เพื่อให้ build ไม่พึ่ง network · ระหว่าง 6.5b Turbopack ล้ม 2 รอบด้วย error `next/font/google queries have exactly one entry` ลบ `.next` แล้วผ่าน ⇒ ยังไม่เร่งด่วน หยิบมาทำถ้าเกิดซ้ำ (ที่มา: ระหว่าง 6.5b)

## จาก QA ใบ 30 (WO-6.5b) — docs/dev-env + UX polish (รับเข้าจาก planner)

- [ ] 🟡 **[docs/dev-env] build ที่ไม่ export `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` ยัง exit 0** แต่ค่าใน client bundle จะว่าง แล้วหน้า new session crash ตอน runtime (Playwright เคยพัง 17/62 เพราะเรื่องนี้ ดู `smoke.spec.ts:89`) · ตรวจแล้ว (ก) `.env.example` **มีอยู่แล้ว** (มีชื่อตัวแปรและค่า local ของ `supabase start`) (ข) README มีคำสั่ง build พร้อม export อยู่แล้ว (ส่วน smoke) · ที่ยังขาด: ทำให้ `npm run build` fail ถ้าไม่มีตัวแปรที่จำเป็น และย้ำขั้นตอนนี้ในส่วนขั้นตอนติดตั้งหลัก (ค) ตัดสินว่าจะให้ build fail หรือไม่ (เปลี่ยนพฤติกรรม build)
- [ ] 🟢 **[UX · polish 6.9] ปุ่ม ghost "โหลดประวัติและยอดล่าสุด" ใน wallet (light/dark)** ดูเหมือนข้อความธรรมดา — contrast ผ่าน AA แล้ว แต่ affordance อ่อน · ให้พิจารณาตอน polish ของ 6.9

## จาก R-roles-3 (รับเข้าจาก gb-backend · planner ตัดสินแล้ว)

- [ ] 🟡 **[R-roles-4 · ความปลอดภัยสิทธิ์] action ใหม่ `session.template.manage`** (ไม่ delegable · เฉพาะ admin / owner / orgAdmin) สำหรับ guard site 4 จุดใน `server/actions/templates.ts` (บรรทัด 78 / 114 / 156 / 187) · ตอนนี้ยังใช้ `session.create` / `session.update` เดิมซึ่งเป็น delegable action ของ scheduler preset ⇒ scheduler ที่ควรจัดการได้แค่นัดเดี่ยว (ADR-015 Q2ก) มีสิทธิ์จัด "นัดประจำ/เทมเพลต" ไปด้วยโดยไม่ตั้งใจ · ยังไม่ส่ง extra เข้า assertCan ที่ templates.ts (จงใจคงไว้ที่ role ฐานตามคำสั่ง planner รอบ R-roles-3) · รอบนี้ไม่มี migration/implementation · ทำใน R-roles-4 (migration เพิ่ม action + DB check + ปรับ 4 call site) โดย @gb-backend
- [ ] 🟡 **[R-roles-3 follow-up · frontend] page gate ใน `app/*/page.tsx`: 11 จุดตาม manifest `deferred:'frontend-page-gate'` + `templates/page.tsx` 1 จุดเป็น exempt (Q2ก)** (join-requests, announcements, templates, members, settings, liff, stats, membership, scan และอื่น ๆ ใน `tests/security/permission-context-coverage.test.ts` · tag ไว้ที่ `39635e0`) ยังใช้ role จาก `gang_members` ตรง ๆ โดยไม่มี extras ⇒ ผู้ถือบทบาท custom (เช่น treasurer / scheduler) จะไม่เห็นหน้าที่ server อนุญาตแล้ว · ตอนนี้ไม่มีความเสี่ยงด้านความปลอดภัย (server/RLS เป็น authority) และยังไม่มีผลจนกว่าจะมี role assignment จริง · แผน: ใช้ `loadGangPermissionContext` ใน 6.6a / 6.6b สำหรับหน้าที่แตะ และส่วนที่เหลือทำก่อนหรือพร้อม R-roles-4
- [ ] 🟢 **[test-strength · R-roles-3]** coverage test (`tests/security/permission-context-coverage.test.ts` ราว บรรทัด 335) ตรวจ `loadGangPermissionContext(` ระดับไฟล์ ไม่ใช่ต่อ guard site ⇒ ถ้า wire แค่บาง call ก็ยังผ่าน · ควรทำเป็น AST / ตรวจต่อ call site
- [ ] 🟢 **[flake · R-roles-3]** หาสาเหตุ `template-generate.test.ts` ที่ล้มเฉพาะตอนรัน full sweep (510/511) · รันเดี่ยวผ่าน 13/13 · ยัง UNVERIFIED (ไม่มี raw log)


## จาก gap ดีไซน์ 6.6a (HC11–HC16 + ปุ่มออกจากก๊วน) — ดีไซน์มี แต่ระบบยังไม่มี (รับเข้าจาก planner)

- [ ] 🟢 **[HC11/HC12 · โปรไฟล์สมาชิก]** ยังไม่มี skill / สถิติการมา / ยอดค้างต่อคน / วันเข้าก๊วน / เบอร์โทร (members loader ตอนนี้มีแค่ role / รายเดือน / ชื่อ)
- [ ] 🟢 **[HC13 · ระดับฝีมือ]** ยังไม่มี drag เพื่อเรียงลำดับ / คำอธิบาย / จำนวนคนต่อระดับ (ตอนนี้มีแค่ add / remove + rank)
- [ ] 🟢 **[HC14 · โมเดลคิดเงิน]** ค่าคอร์ทต่อชั่วโมง (ระบบใช้ `courtFeeTotal` ต่อนัด) · ตัวอย่างค่าใช้จ่ายต่อคน (ห้ามคำนวณใน UI — ถ้าทำต้องให้ server คำนวณ) · 14b หารค่าลูก · ⚠️ **ต้องให้เจ้าของงานตัดสินกติกาเงินก่อน**
- [ ] 🟡 **[HC15 · กติกายกเลิก]** ค่าปรับแบบ fixed / percent แยก late กับ no-show ยัง implement ไม่ได้ · toggle waitlist ยังไม่มี ⚠️ **กติกาเงิน เจ้าของงานตัดสิน**
- [ ] 🟢 **[HC16 · ตั้งค่าก๊วน]** feature toggle guest / stats / Elo และปุ่มลบก๊วน ยังไม่มีใน `updateGangSettings`
- [ ] 🟡 **[6.6a DoD · ออกจากก๊วน]** `ApiFailure` ยังไม่มีช่อง `detail` ⇒ ส่ง reason จาก `leave_gang` (0049 `VALIDATION_ERROR` "เจ้าของก๊วนคนสุดท้ายออกไม่ได้") ไปถึง UI ไม่ได้ ⇒ จะเปิด **WO-B2.2** (backend เพิ่ม `detail.reason` แบบ additive) แล้วทำ UI ใน 6.6b

## จาก QA 6.5c (static)

- [ ] 🟢 **[dashboard · สิทธิ์เครดิต]** ยอดเครดิตคงค้างสำหรับคนที่มีแค่ `gang.finance.view` (ไม่มี `credit.read.other`) — ตอนนี้ซ่อนกล่อง (null) เพราะ RLS `credit_balances` (0051:256-264) · ถ้าต้องการ ให้ทำ RPC aggregate-only (security definer + `can` check) ใน WO แยก · **ห้ามใช้ service-role ใน loader · ตอนนี้ widget เงินทุกตัวใช้ gate `canSeeGangMoney` = `finance.view` + `payment.verify` + `credit.read.other`**

- [ ] 🟡 **[security · event_logs RLS privacy drift]** SQL `0039:44-47` ยังไม่ได้จัด `line.*` / `gang.join_*` / `session.closed_with_charges` เป็น admin-only ตาม DESCRIPTORS ใหม่ (`timeline.ts`, 6.5c) ⇒ สมาชิกอ่าน raw event ผ่าน API ได้ แม้ dashboard จะกรองไว้แล้ว · ต้องทำเป็น **WO แยก** พร้อม migration ใหม่ (ต่อคิวหลัง 0053) และทำให้ RLS ตรงกับ DESCRIPTORS พร้อมเทสต์ `event-log-privacy` · ที่มา: QA static 6.5c (RLS chain review)

## จาก backend 6.5c (`5f35b56`)

- [ ] 🟢 **[timeline · หน้า session detail]** `features/sessions/SessionDetailPage.tsx:159` ยังเรียก `buildTimeline()` แบบ 2-arg เดิม (`canSeeOtherAdminOnly = canSeeMoney`) ⇒ ต้องย้ายไปใช้ 2 แกนแบบเดียวกับ dashboard 6.5c (event เงินใช้ `finance.view` · adminOnly อื่นใช้ `gang.member.manage`) · ทำใน frontend ตอนแก้หน้า session (6.6b) หรือ 6.9

## จาก backend 59c406b

- [ ] 🟢 **[test · Windows path] `tests/security/rate-limit.test.ts` drift test fail บน Windows** เพราะ path separator (`\` กับ `/`) ใน `sourceFiles()` ⇒ ต้อง normalize path ก่อนเทียบ · **ห้ามลด assert** เพื่อให้ผ่าน

## ตัดสินแล้ว — ออกจากก๊วนเมื่อมีนัดเลย cutoff

- [x] 🟡 **ตัดสินแล้ว 12 พ.ย.: ★ก** — ไม่มี ADR / migration · สมาชิกที่มีนัดเลย cutoff ออกจากก๊วนไม่ได้จนกว่านัดจะผ่านไปหรือแอดมินยกเลิกให้ (`cancel_registration` raise `CANCEL_CUTOFF_PASSED` `0052:358-366` · `leave_gang` rollback ทั้งก้อน) · ระบบไม่เปลี่ยนพฤติกรรม · UI แสดงเหตุผลกับนัดที่ติด (WO-B2.2 · ไม่แตะกติกาเงิน)

## จาก 6.5c UI dashboard

- [ ] 🟢 **[H10 · กราฟเงินเข้า/เงินออก 6 เดือน]** ตอนนี้แสดงเป็นตาราง เพราะ UI ห้าม parse เงินมาวาดกราฟ ⇒ ต้องให้ loader `dashboardOverview` ส่ง **ratio 0..1 ที่คำนวณบน server** มาด้วย
- [ ] 🟢 **[H10 · DTO ขาด field ตามดีไซน์]** ยังขาด `maxPlayers` ของนัดถัดไป · ชื่อหรือเลขคอร์ท · นัดลำดับที่สอง · ชื่อผู้ใช้สำหรับ greeting ⇒ ตอนนี้ UI แสดงเฉพาะที่มีจริงและ **ไม่มีค่าปลอม**

## จาก frontend 6.5c UI runtime

- [ ] 🟢 **[theme · --check] `theme --check` FAIL: 4 outputs stale** (คำสั่งเดียวกับ `theme:build` + `--check`) ที่ HEAD `f4aefc3` · ยังไม่รู้สาเหตุ ⇒ **ต้องหา diff ก่อน ห้าม rebuild theme เพื่อให้ผ่านโดยไม่รู้สาเหตุ** (ที่มา: frontend 6.5c UI runtime)

## จาก WO-6.6b gap (ตัดออกเพราะ backend ยังไม่รองรับ)

- [ ] 🟢 **[H18]** เลือกคอร์ทรายตัว / ราคา / สถานะปิดซ่อมต่อคอร์ท, waitlist limit, pricing picker, ปุ่มทำซ้ำนัดล่าสุด
- [ ] 🟢 **[H52]** preview ผลราคา/จำนวนรับจากจำนวนคอร์ท, "บันทึกแล้วแจ้งทุกคน"
- [ ] 🟢 **[H52b]** มัดจำ/คืนอัตโนมัติ, เหตุผลการยกเลิก (action ไม่รับ), ลบออกจากปฏิทินถาวร, แจ้งทุกคน
- [ ] 🟢 **[H53]** ทุก 2 สัปดาห์หรือกำหนดเอง, วันสิ้นสุด, เลือกระยะสร้างล่วงหน้า (ตอนนี้ fixed 14 วัน), preview จำนวนนัดก่อนสร้าง
- [ ] 🟢 **[H53b]** ตาราง occurrences เต็ม / ยอดที่สร้างทั้งหมด / next date (loader ไม่มี) · skip-unskip วันในอนาคต — ตอนนี้ใช้ยกเลิกนัดที่ generate แล้วแทนได้ แต่ย้อนคืนไม่ได้ เพราะ unique `(template_id, starts_at)` ของ 0027 ไม่กรอง `deleted_at`
- [ ] 🟢 **[H55]** leave-preview ยอดก่อนออก (ไม่มี contract ตอนนี้ ใช้ summary หลังออก)
- [ ] 🟢 **[H55b]** UI โอน owner (มี action `transferGangOwnership` แล้ว) ตอนนี้แสดงแค่ข้อความ `OWNER_MUST_TRANSFER`

## จาก WO-6.7 gap

- [ ] 🟢 **[onboarding checklist #51 · WO-6.7]** ข้อ "เพิ่มคอร์ท" **ตัดทิ้ง** เพราะ baseline v3 ไม่มีตาราง `courts` (`court_count` / `court_labels` อยู่ที่ `sessions`) ⇒ checklist เหลือ 2 ข้อ (ตั้งราคา, สร้างนัดแรก) แบบ computed ไม่มี dismiss ถาวร ตามดีไซน์ `wf/g-l.jsx:10`

## จาก WO-6.8 gap (เจ้าของยืนยัน ★ก → v1.2 · CSV อยู่ใน v1.1.0)

- [ ] 🟢 **[#36]** ประกาศ like / comment / read receipt — ต้องเพิ่มตารางใหม่
- [ ] 🟢 **[#39a]** tab "จ่ายตรงเวลา" — ต้องเพิ่ม metric ใน `member_statistics` + rollup
- [ ] 🟢 **[#41]** คู่หูที่เล่นด้วยบ่อย + กราฟ 12 สัปดาห์ — ต้องมี rollup per-pair / per-week
- [ ] 🟢 **[#42]** ระยะทาง กม. — `gangs` ไม่มี lat/lng + ต้องใช้ geolocation
- [ ] 🟡 **[#38 · คำศัพท์การเงิน]** ดีไซน์ `h-gh.jsx:65` ใช้คำว่า "กำไร" ⇒ ต้องเป็น **"เงินสดสุทธิ"** (กฎ CLAUDE.md) · CSV export ของ #38 ทำใน 6.8

## จาก WO-6.7 gap

- [ ] 🔴 **[PDPA consent · #56]** checkbox ยอมรับข้อตกลง/นโยบายความเป็นส่วนตัว + ตารางเก็บ consent + หน้า policy ⇒ **ต้องทำก่อนเปิดให้ผู้ใช้จริง**
- [ ] 🟢 **[avatar upload]** อัปโหลดรูปโปรไฟล์
- [ ] 🟢 **[join-by-code · #06]** รหัสเข้าก๊วน 6 ตัว
- [ ] 🟢 **[resend อีเมลยืนยันการสมัคร]** (ถ้ายังไม่มี action)

## จาก WO-6.7 gap (09)

- [ ] 🟢 **[invite-to-gang]** action ชวนเพื่อนเข้าก๊วน (ทั่วไป ไม่ผูกกับ session)
- [ ] 🟢 **[skill-level self]** สมาชิกตั้งระดับฝีมือของตัวเองในก๊วน (`gang_members.skill_level_id` ยังไม่มี action)

## จาก WO-6.8 #37

- [ ] 🟢 **[ปักหมุดประกาศ · HG37]** hi-fi HG37 มี แต่ยังไม่มี column / RPC

## จาก WO-6.8 #41

- [ ] 🟢 **[อันดับ N · HH41]** hi-fi HH41 แสดง "อันดับ N" ข้างระดับฝีมือ (เช่น "มือS · อันดับ 3") แต่ `member_statistics` ไม่มีอันดับของตัวเอง และ RLS ให้สมาชิกเห็นเฉพาะแถวตัวเอง ⇒ **ตัดไว้** ไปทำพร้อม B10 Elo/ตั้งค่าอันดับ (v1.2 wave C)
- ตัด "มาเล่น 12 สัปดาห์" และ "คู่หู" ตาม ★ก (อยู่ใน wave B แล้ว)

## จาก WO-6.7b

- [ ] 🟢 **[/gangs · 59]** ยังไม่มีจำนวนสมาชิก / นัดถัดไป / ยอดค้างต่อก๊วน ⇒ ต้องมี query ใหม่
- [ ] 🟢 **[/session-expired]** ไม่เก็บข้อมูลที่กรอกค้างไว้
- [ ] 🟢 **[ลืมรหัสผ่าน · HA04]** ผูกกับ B1 LINE Login
- [ ] 🔴 **[HM56b · ขอสำเนาข้อมูล / consent / ลบบัญชี]** = **B3 PDPA** (🔴 ก่อนเปิดผู้ใช้จริง)

## จาก WO-6.8 #41

- [ ] 🟢 **[HH41 · อันดับ N]** hi-fi HH41 แสดง "อันดับ N" ข้างระดับฝีมือ (เช่น "มือS · อันดับ 3") แต่ `member_statistics` ไม่มีอันดับของตัวเอง และ RLS ให้สมาชิกเห็นเฉพาะแถวตัวเอง ⇒ **ตัดไว้** ไปทำพร้อม B10 Elo/ตั้งค่าอันดับ (v1.2 wave C)
- ตัด "มาเล่น 12 สัปดาห์" และ "คู่หู" ตาม ★ก (อยู่ใน wave B แล้ว)
