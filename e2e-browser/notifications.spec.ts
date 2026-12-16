import { expect, test } from '@playwright/test';
import { Pool } from 'pg';
import { mkdir } from 'node:fs/promises';
import { POOLED_URL } from '../tests/helpers/db';
import { createGang, signUp, uniqueSuffix } from './helpers';

/**
 * WO-6.8 #35 — production proof for /notifications: real session.opened fan-out via the
 * SAME RPC (enqueue_session_notification) the "เปิดรับสมัคร" server action calls, real
 * mark-read/mark-all persistence against the DB, filters, and 390/1280 light/dark screenshots.
 * Fixture-scoped only: one new signUp identity + one gang created by this test.
 *
 * 🔴 Own Pool, not the shared tests/helpers/db singleton — Playwright workers:1 reuses one
 *    Node process across spec files, so calling pool.end() on the shared pool here would
 *    kill it for every OTHER spec file still running in that worker (reported by QA, same
 *    pattern already used in admin-wallet.spec.ts).
 */
const pool = new Pool({ connectionString: POOLED_URL });
test.afterAll(async () => { await pool.end(); });

async function openSession(gangId: string, ownerId: string): Promise<string> {
  const title = `นัดแจ้งเตือน ${uniqueSuffix()}`;
  const snapshot = { snapshot_version: 1, pricing_plan: { type: 'flat_rate', params: { amount_per_person: '150.00' } },
    rounding_policy: { mode: 'ceil_baht', surplus_to: 'gang' }, promptpay_id: '0812345678',
    cancellation_policy: { cutoff_hours: 12, allow_cancel_after_cutoff: true, penalty_type: 'full_share' }, skill_levels: [] };
  const { rows: [session] } = await pool.query(`insert into public.sessions(gang_id,title,starts_at,ends_at,max_players,court_count,snapshot,created_by)
    values($1,$2,now()+interval '1 day',now()+interval '1 day 2 hours',8,2,$3::jsonb,$4) returning id`,
  [gangId, title, JSON.stringify(snapshot), ownerId]);
  await pool.query("select public.transition_session($1,'open',$2)", [session.id, ownerId]);
  await pool.query("select public.enqueue_session_notification($1,'session.opened','gang_members',null)", [session.id]);
  return title;
}

test('production: /notifications renders real fan-out rows, filters, and persists read state', async ({ page }) => {
  test.setTimeout(240_000);
  const owner = await signUp(page);
  const { gangId } = await createGang(page);
  const { rows: [ownerRow] } = await pool.query('select id from auth.users where email = $1', [owner.email]);

  const firstTitle = await openSession(gangId, ownerRow.id);

  await page.goto('/notifications');
  await expect(page.getByRole('heading', { level: 1, name: 'การแจ้งเตือน' })).toBeVisible();
  await expect(page.getByText('เปิดรับสมัครนัดใหม่')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(firstTitle)).toBeVisible();

  // Filters are real controls over the real fetched row, not static markup.
  await page.getByRole('radio', { name: 'นัด' }).click();
  await expect(page.getByText('เปิดรับสมัครนัดใหม่')).toBeVisible();
  await page.getByRole('radio', { name: 'เงิน' }).click();
  await expect(page.getByText('ไม่มีการแจ้งเตือนในหมวดนี้')).toBeVisible();
  await page.getByRole('button', { name: 'ดูทั้งหมด' }).click();
  await page.getByRole('radio', { name: 'ทั้งหมด' }).click();

  // Mark-as-read must persist server-side (not only client state).
  await page.getByRole('button', { name: 'อ่านแล้ว' }).first().click();
  await expect(page.getByRole('button', { name: 'อ่านแล้ว' })).toHaveCount(0, { timeout: 15_000 });
  const { rows: afterOne } = await pool.query(
    'select read_at from public.notifications where recipient_id = $1', [ownerRow.id],
  );
  expect(afterOne).toHaveLength(1);
  expect(afterOne[0].read_at).not.toBeNull();

  // Second real row via the same production fan-out path, same owner, to prove mark-all for >1 row.
  const secondTitle = await openSession(gangId, ownerRow.id);
  await page.goto('/notifications');
  await expect(page.getByText(secondTitle)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'อ่านทั้งหมด' })).toBeVisible();
  await page.getByRole('button', { name: 'อ่านทั้งหมด' }).click();
  await expect(page.getByRole('button', { name: 'อ่านทั้งหมด' })).toBeHidden({ timeout: 15_000 });
  const { rows: afterAll } = await pool.query(
    'select read_at from public.notifications where recipient_id = $1', [ownerRow.id],
  );
  expect(afterAll).toHaveLength(2);
  expect(afterAll.every((r: { read_at: string | null }) => r.read_at !== null)).toBe(true);

  if (process.env.SHOT_DIR) {
    await mkdir(process.env.SHOT_DIR, { recursive: true });
    for (const width of [390, 1280]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.screenshot({ path: `${process.env.SHOT_DIR}/notifications-${width}-${colorScheme}.png`, fullPage: true });
      }
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
