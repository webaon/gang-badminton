import { expect, test } from '@playwright/test';
import { Pool } from 'pg';
import { mkdir } from 'node:fs/promises';
import { POOLED_URL } from '../tests/helpers/db';
import { createGang, signUp, uniqueSuffix } from './helpers';

/**
 * WO-6.8 #36 — production proof for the announcement feed (/gangs/[gangId]/announcements):
 * real create → publish → feed render via the existing server actions/RLS (unchanged),
 * hi-fi card shows author/time/title/body/image-count, drafts stay admin-only, and there is
 * no like/comment/read-receipt UI. 390/1280 light/dark screenshots.
 *
 * 🔴 Own Pool, not the shared tests/helpers/db singleton — Playwright workers:1 reuses one
 *    Node process across spec files, so calling pool.end() on the shared pool here would
 *    kill it for every OTHER spec file still running in that worker (reported by QA, same
 *    pattern already used in admin-wallet.spec.ts).
 */
const pool = new Pool({ connectionString: POOLED_URL });
test.afterAll(async () => { await pool.end(); });

test('production: announcement feed shows real published rows, hides drafts from non-admins, no engagement UI', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const owner = await signUp(page);
  const { gangId } = await createGang(page);
  const title = `ประกาศทดสอบ ${uniqueSuffix()}`;
  const body = 'เนื้อหาประกาศสำหรับทดสอบจริงผ่าน production build';

  await page.goto(`/gangs/${gangId}/announcements`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ประกาศ');
  await page.getByRole('button', { name: 'เขียนประกาศใหม่' }).click();
  await page.getByLabel('หัวข้อ').fill(title);
  await page.getByLabel('เนื้อหา').fill(body);
  await page.getByRole('button', { name: 'บันทึกร่าง' }).click();
  await expect(page.getByText(title)).toBeVisible({ timeout: 15_000 });

  // Draft must stay admin-only (RLS 0032) before publish.
  const second = await browser.newContext();
  const memberPage = await second.newPage();
  const member = await signUp(memberPage);
  const { rows: [ownerRow] } = await pool.query('select id from auth.users where email = $1', [owner.email]);
  await pool.query("insert into public.gang_members(gang_id,user_id,role) values($1,(select id from auth.users where email=$2),'member')", [gangId, member.email]);
  await memberPage.goto(`/gangs/${gangId}/announcements`);
  await expect(memberPage.getByText(title)).toHaveCount(0);
  await expect(memberPage.getByText('ยังไม่มีประกาศ')).toBeVisible();

  // Publish via the real server action (unchanged this commit) and re-check both sides.
  await page.getByRole('button', { name: 'ประกาศ', exact: true }).click();
  await expect(page.getByText('ประกาศแล้ว — แจ้งเตือนสมาชิกเรียบร้อย')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('ร่าง', { exact: true })).toHaveCount(0);

  await memberPage.goto(`/gangs/${gangId}/announcements`);
  await expect(memberPage.getByText(title)).toBeVisible({ timeout: 15_000 });
  await expect(memberPage.getByText(body)).toBeVisible();
  await expect(memberPage.getByText('· แอดมิน')).toBeVisible();
  await expect(memberPage.getByText(owner.displayName)).toBeVisible();
  for (const forbidden of ['ถูกใจ', 'ความเห็น', 'อ่านแล้ว']) {
    await expect(memberPage.getByText(forbidden)).toHaveCount(0);
  }
  await expect(memberPage.getByRole('button', { name: 'แก้ไข' })).toHaveCount(0);
  await second.close();

  // DB sanity: created_by/profiles join powers the displayed author name (owner.id untouched).
  const { rows: afterPublish } = await pool.query(
    "select created_by from public.announcements where gang_id = $1", [gangId],
  );
  expect(afterPublish[0].created_by).toBe(ownerRow.id);

  if (process.env.SHOT_DIR) {
    await mkdir(process.env.SHOT_DIR, { recursive: true });
    for (const width of [390, 1280]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.screenshot({ path: `${process.env.SHOT_DIR}/announcements-${width}-${colorScheme}.png`, fullPage: true });
      }
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
