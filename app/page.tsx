import { LandingHero } from '@/features/landing/LandingHero';

/**
 * หน้าแรก — **[WO-3.F ก่อนหน้า → WO-6.7 hi-fi HA01]**
 *
 * 🔴 **static/ISR ห้ามเป็น `force-dynamic`** (DoD เดิม — ตรวจได้จากผลลัพธ์ `npm run build`)
 *    ⇒ ห้ามเรียก `cookies()` / `headers()` / `supabaseServer()` ในไฟล์นี้เด็ดขาด
 *      แตะอย่างใดอย่างหนึ่งเมื่อไหร่ Next จะสลับหน้านี้เป็น dynamic ให้เงียบๆ
 *
 * HA01 คือ hero เต็มจอล้วนๆ ไม่มีการ์ดสถิติ/feature-grid ข้างล่าง (planner เทียบ hi-fi
 * กับ prod ตรงๆ แล้วสั่งตัด) — การ์ด "30 วันที่ผ่านมาบนระบบ" ของเดิม (`platformHighlights`
 * จาก `daily_metrics` rollup, WO-3.F) ถูกตัดออกจากหน้านี้ตามนั้น ตัว query/helper เดิมยังอยู่
 * ที่ `server/landing/metrics.ts` + `domain/reports/platform.ts` เผื่อมีหน้าอื่นมาใช้ต่อ —
 * ไม่ได้ลบไฟล์เหล่านั้น (ไม่ใช่เจ้าของ)
 */
export const revalidate = 3600;

export const metadata = {
  title: 'Gang Badminton — จัดก๊วนแบดให้จบในที่เดียว',
  description:
    'เปิดนัด ลงชื่อ คิวรอ เช็คอิน จัดคู่ และเก็บเงินค่าสนาม/ค่าลูก ครบในระบบเดียว',
};

export default function LandingPage() {
  return (
    <main>
      <LandingHero />
    </main>
  );
}
