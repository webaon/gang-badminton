import { notFound } from 'next/navigation';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { buildRoster, waitlistPosition, type RosterRow } from '@/domain/sessions/member-view';
import { SessionListCard, type SessionCardData } from '@/features/sessions/SessionListCard';

/**
 * ยินดีต้อนรับหลังเข้าก๊วนสำเร็จ — hi-fi HB09 **[WO-6.7]**
 *
 * ตัดปุ่ม "ชวนเพื่อนเข้าก๊วน" และ "ตั้งระดับฝีมือในก๊วนนี้" ออก: ไม่มี action เชิญเข้าก๊วน
 * ทั่วไป (มีแต่เชิญ guest ต่อ session) และไม่มี action ให้สมาชิกตั้ง `skill_level_id`
 * ของตัวเองเลย (มีแต่แอดมินกำหนดชื่อระดับผ่าน gang-config) — แทนด้วยลิงก์ที่มีจริง
 *
 * ⚠️ จุดเข้าถึง: หน้านี้ไม่ได้ auto-redirect มาจากไหน (trigger "เพิ่งเข้าก๊วนสำเร็จ" จริง
 * อยู่ที่ขั้นอนุมัติคำขอ ซึ่งเป็นเขต `features/discovery/*` ของ integrations #42) — เป็น
 * route ที่เข้าถึงได้เฉยๆ ให้ไปเชื่อม entry point เพิ่มทีหลัง
 */
export async function WelcomeToGangPage({ params }: { params: Promise<{ gangId: string }> }) {
  const { gangId } = await params;
  const user = await requireUser(`/gangs/${gangId}/welcome`);
  const supabase = await supabaseServer();

  const { data: gang } = await supabase
    .from('gangs')
    .select('id, name, timezone')
    .eq('id', gangId)
    .is('deleted_at', null)
    .maybeSingle();
  if (!gang) notFound();

  const { data: membership } = await supabase
    .from('gang_members')
    .select('id')
    .eq('gang_id', gangId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!membership) notFound();

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();

  const { data: nextRow } = await supabase
    .from('sessions')
    .select('id, title, venue, starts_at, ends_at, status, max_players')
    .eq('gang_id', gangId)
    .eq('status', 'open')
    .gt('starts_at', new Date().toISOString())
    .is('deleted_at', null)
    .order('starts_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  let nextSession: SessionCardData | null = null;
  if (nextRow) {
    const { data: regRows } = await supabase
      .from('session_registrations')
      .select('id, user_id, status, ordering')
      .eq('session_id', nextRow.id)
      .in('status', ['confirmed', 'checked_in', 'waitlist'])
      .is('deleted_at', null);

    const rows: RosterRow[] = (regRows ?? []).map((r) => ({
      id: r.id as string,
      userId: (r.user_id as string | null) ?? null,
      name: '',
      status: r.status as string,
      ordering: r.ordering as number,
    }));
    const roster = buildRoster(rows);
    const mineRow = rows.find((r) => r.userId === user.id);
    const mine: SessionCardData['mine'] = mineRow
      ? mineRow.status === 'waitlist'
        ? { kind: 'waitlist', position: waitlistPosition(roster, mineRow.id) }
        : { kind: 'seated' }
      : { kind: 'none' };

    nextSession = {
      id: nextRow.id as string,
      title: nextRow.title as string,
      venue: nextRow.venue as string | null,
      startsAt: nextRow.starts_at as string,
      endsAt: nextRow.ends_at as string,
      status: nextRow.status as string,
      maxPlayers: nextRow.max_players as number,
      seated: roster.seated.length,
      waitlist: roster.waitlist.length,
      mine,
    };
  }

  return (
    <VStack as="main" gap={5} className="mx-auto w-full max-w-md p-4">
      <VStack gap={1}>
        <Heading level={1}>พร้อมตีแล้ว{profile?.display_name ? ` ${profile.display_name}` : ''}!</Heading>
        <Text>
          เข้าร่วม <Text weight="semibold">{gang.name}</Text> สำเร็จ
        </Text>
      </VStack>

      <VStack gap={2}>
        <Text weight="semibold">นัดถัดไป</Text>
        {nextSession ? (
          <SessionListCard gangId={gangId} timezone={gang.timezone} session={nextSession} featured />
        ) : (
          <Text type="supporting">ยังไม่มีนัดที่เปิดรับตอนนี้</Text>
        )}
      </VStack>

      <VStack gap={2}>
        <Button href={`/gangs/${gangId}/sessions`} variant="primary" width="100%" label="ดูนัดทั้งหมด" />
        <Button href={`/gangs/${gangId}/settings`} variant="secondary" width="100%" label="ไปหน้าก๊วน" />
      </VStack>
    </VStack>
  );
}
