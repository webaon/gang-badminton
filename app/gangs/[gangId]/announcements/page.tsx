import { notFound, redirect } from 'next/navigation';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/VStack';

import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { can } from '@/domain/permissions/can';
import type { GangRole } from '@/domain/permissions/types';
import { lineStatus } from '@/server/actions/line';
import {
  AnnouncementsPanel,
  type AnnouncementRow,
} from '@/features/announcements/AnnouncementsPanel';

export const dynamic = 'force-dynamic';

/**
 * ประกาศของก๊วน — **[WO-3.D]**
 *
 * 🔴 query ผ่าน client ที่ผูก session ⇒ **RLS เป็นคนกรองร่างออก** (0032)
 *    ไม่ใช่ `.not('published_at', 'is', null)` ใน TypeScript
 *    (ถ้ากรองใน TS แล้ววันหนึ่งมีหน้าอื่นลืมกรอง ร่างจะหลุดทันที)
 */
export default async function AnnouncementsPage({
  params,
}: {
  params: Promise<{ gangId: string }>;
}) {
  const { gangId } = await params;
  const user = await requireUser(`/gangs/${gangId}/announcements`);
  const supabase = await supabaseServer();

  const { data: gang } = await supabase
    .from('gangs')
    .select('id, name')
    .eq('id', gangId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!gang) notFound();

  const { data: membership } = await supabase
    .from('gang_members')
    .select('role')
    .eq('gang_id', gangId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  const role = (membership?.role as GangRole | undefined) ?? null;
  if (!can({ role }, 'announcement.view')) redirect('/gangs');

  const { data } = await supabase
    .from('announcements')
    .select('id, title, body, published_at, created_at, image_urls, profiles!announcements_created_by_fkey(display_name)')
    .eq('gang_id', gangId)
    .order('created_at', { ascending: false });

  type Row = {
    id: string;
    title: string;
    body: string;
    published_at: string | null;
    created_at: string;
    image_urls: string[] | null;
    profiles: { display_name: string } | null;
  };

  const announcements: AnnouncementRow[] = ((data ?? []) as unknown as Row[]).map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    publishedAt: a.published_at,
    createdAt: a.created_at,
    authorName: a.profiles?.display_name ?? 'แอดมิน',
    imageCount: (a.image_urls ?? []).length,
  }));

  const canManage = can({ role }, 'announcement.manage');
  // แสดง "ส่งเข้า LINE OA" ตามสถานะจริงเท่านั้น (hi-fi HG37) — ไม่มี toggle ควบคุมเอง
  // (publish_announcement enqueue ให้ทุกช่องอัตโนมัติอยู่แล้ว ไม่ใช่สิ่งที่ผู้โพสต์เลือกต่อโพสต์)
  const line = canManage ? await lineStatus(gangId) : null;
  const lineConnected = line?.success === true && line.data.isEnabled;

  return (
    <VStack as="main" gap={4} padding={4} className="mx-auto w-full max-w-2xl">
      <Heading level={1}>ประกาศ · {gang.name}</Heading>

      <AnnouncementsPanel
        gangId={gangId}
        announcements={announcements}
        canManage={canManage}
        lineConnected={lineConnected}
      />
    </VStack>
  );
}
