/**
 * Bugfix DB test — `updateAnnouncement()` wiped `image_urls` to `[]` on every call,
 * even when the caller only meant to edit title/body (integrations reported: "ประกาศที่มี
 * รูปแล้วรูปหาย"). **[WO backend bugfix, planner อนุมัติ, ไม่มี migration]**
 *
 * Semantics ที่ตั้งใจ: `imagePaths` ไม่ส่งมา (`undefined`) = ไม่แตะรูปเดิมเลย ·
 * ส่ง `imagePaths: []` มาตรงๆ = ลบรูปทั้งหมด (ตั้งใจ)
 *
 * Mock boundary เดียวกับ tests/server/*-db.test.ts อื่น: service-role client ตรง (ไม่ได้
 * พิสูจน์ RLS ที่นี่ — RLS ของ announcements มี tests/reports/announcements.test.ts คุมอยู่แล้ว
 * ที่นี่พิสูจน์แค่ semantics ของ action เอง)
 */
import { afterAll, describe, expect, it, vi } from 'vitest';
import { pool, serviceClient } from '../helpers/db';

const h = vi.hoisted(() => ({ userId: '' }));
vi.mock('@/lib/supabase/auth', () => ({ requireUser: async () => ({ id: h.userId }) }));
vi.mock('@/lib/supabase/server', () => ({ supabaseServer: async () => serviceClient() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));

import { updateAnnouncement } from '@/server/actions/announcements';
import { announcementImagePath } from '@/lib/storage/paths';

afterAll(async () => {
  await pool.end();
});

async function newUser(): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id`,
    [`an-img-${crypto.randomUUID()}@example.com`],
  );
  return row.id;
}

async function setup() {
  const owner = await newUser();
  const {
    rows: [gang],
  } = await pool.query<{ id: string }>(`select id from public.create_gang($1, $2)`, [owner, `ก๊วน-an-img-${crypto.randomUUID()}`]);
  const gangId = gang.id;
  const images = [announcementImagePath(gangId, 'a.jpg'), announcementImagePath(gangId, 'b.jpg')];

  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into public.announcements (gang_id, title, body, image_urls, created_by)
     values ($1, 'หัวข้อเดิม', 'เนื้อหาเดิม', $2::jsonb, $3) returning id`,
    [gangId, JSON.stringify(images), owner],
  );

  return { gangId, owner, announcementId: row.id, images };
}

function unwrap<T>(res: { success: true; data: T } | { success: false; error: unknown }): T {
  if (!res.success) throw res.error;
  return res.data;
}

async function imageUrlsOf(announcementId: string): Promise<string[]> {
  const {
    rows: [row],
  } = await pool.query<{ image_urls: string[] }>(`select image_urls from public.announcements where id = $1`, [announcementId]);
  return row.image_urls;
}

describe('updateAnnouncement() — bugfix: image_urls ต้องไม่หายถ้าไม่ได้ส่ง imagePaths มา', () => {
  it('🔴 แก้ title/body เฉยๆ (ไม่ส่ง imagePaths) → image_urls เดิมต้องยังอยู่ครบ ไม่กลายเป็น []', async () => {
    const w = await setup();
    h.userId = w.owner;

    const res = await updateAnnouncement(w.gangId, w.announcementId, {
      title: 'หัวข้อใหม่',
      body: 'เนื้อหาใหม่',
      // ไม่ส่ง imagePaths มาเลย — นี่คือเคสบั๊ก
    });
    unwrap(res);

    expect(await imageUrlsOf(w.announcementId)).toEqual(w.images);

    const { rows: [row] } = await pool.query<{ title: string; body: string }>(
      `select title, body from public.announcements where id = $1`,
      [w.announcementId],
    );
    expect(row.title).toBe('หัวข้อใหม่');
    expect(row.body).toBe('เนื้อหาใหม่');
  });

  it('🔴 ส่ง imagePaths: [] มาตรงๆ (ตั้งใจลบรูปทั้งหมด) → image_urls ต้องกลายเป็น [] จริง', async () => {
    const w = await setup();
    h.userId = w.owner;

    const res = await updateAnnouncement(w.gangId, w.announcementId, {
      title: 'หัวข้อใหม่',
      body: 'เนื้อหาใหม่',
      imagePaths: [],
    });
    unwrap(res);

    expect(await imageUrlsOf(w.announcementId)).toEqual([]);
  });

  it('🔴 ส่ง imagePaths ใหม่มาจริง (แทนที่รูปเดิม) → image_urls ต้องเปลี่ยนเป็นชุดใหม่ ไม่ใช่รวมของเดิม', async () => {
    const w = await setup();
    h.userId = w.owner;
    const newImage = announcementImagePath(w.gangId, 'c.jpg');

    const res = await updateAnnouncement(w.gangId, w.announcementId, {
      title: 'หัวข้อใหม่',
      body: 'เนื้อหาใหม่',
      imagePaths: [newImage],
    });
    unwrap(res);

    expect(await imageUrlsOf(w.announcementId)).toEqual([newImage]);
  });

  it('🔴 can() เดิม: สมาชิกทั่วไป (ไม่มี announcement.manage) ยังถูกปฏิเสธเหมือนก่อนแก้', async () => {
    const w = await setup();
    const plain = await newUser();
    await pool.query(`insert into public.gang_members (gang_id, user_id, role) values ($1, $2, 'member')`, [w.gangId, plain]);
    h.userId = plain;

    const res = await updateAnnouncement(w.gangId, w.announcementId, { title: 'แก้โดยไม่มีสิทธิ์', body: 'x' });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.code).toBe('FORBIDDEN');

    // และยืนยันว่าไม่มีอะไรถูกแก้จริง (ไม่ใช่ fail-open)
    expect(await imageUrlsOf(w.announcementId)).toEqual(w.images);
  });
});
