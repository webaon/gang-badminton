import Link from 'next/link';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { CreateGangForm } from '@/features/gangs/CreateGangForm';

export const metadata = { title: 'ก๊วนของฉัน · Gang Badminton' };
export const dynamic = 'force-dynamic';

const ROLE_LABELS: Record<string, string> = {
  owner: 'เจ้าของก๊วน',
  admin: 'แอดมิน',
  member: 'สมาชิก',
};

/** ตัวย่อ 2 ตัวอักษรของชื่อก๊วนสำหรับ badge — เลียน pattern hi-fi #59 ("บก"/"ลพ"/"อฟ")
 * ล้วนเป็น client-side display เฉยๆ ไม่มี query ใหม่ */
function gangInitials(name: string): string {
  const trimmed = name.trim();
  return trimmed.length >= 2 ? trimmed.slice(0, 2) : trimmed.padEnd(2, ' ');
}

export default async function GangsPage() {
  const user = await requireUser('/gangs');
  const supabase = await supabaseServer();

  // RLS กรองให้เองว่าเห็นเฉพาะก๊วนที่เป็นสมาชิก
  const { data } = await supabase
    .from('gang_members')
    .select('role, gangs!inner(id, name, area)')
    .eq('user_id', user.id)
    .is('deleted_at', null);

  type Row = { role: string; gangs: { id: string; name: string; area: string | null } };
  const gangs = ((data ?? []) as unknown as Row[]).map((r) => ({ ...r.gangs, role: r.role }));

  return (
    <main className="mx-auto max-w-2xl p-4">
      <VStack gap={6}>
        <HStack align="center" justify="between" gap={3}>
          <Heading level={1}>ก๊วนของฉัน</Heading>
          {/* [WO-3.E] ทางเข้า discovery — หาก๊วนใหม่เข้าโดยไม่ต้องรอใครชวน */}
          <Link href="/discover" className="underline">
            ค้นหาก๊วน
          </Link>
        </HStack>

        {gangs.length === 0 ? (
          <Card padding={4} variant="muted">
            <Text size="sm">ยังไม่ได้อยู่ก๊วนไหน — สร้างก๊วนใหม่ได้ด้านล่าง</Text>
          </Card>
        ) : (
          <VStack as="ul" gap={0} aria-label="รายชื่อก๊วนของฉัน" className="m-0 list-none p-0">
            {gangs.map((g) => (
              <VStack as="li" key={g.id} paddingBlock={3} className="border-b border-border">
                <Link href={`/gangs/${g.id}/settings`} className="no-underline">
                  <HStack gap={3} align="center">
                    <HStack
                      align="center"
                      justify="center"
                      className="h-10 w-10 flex-none rounded-lg bg-accent-muted"
                    >
                      <Text weight="semibold" size="sm">
                        {gangInitials(g.name)}
                      </Text>
                    </HStack>
                    <VStack gap={0.5} className="min-w-0 flex-1">
                      <Text weight="semibold" className="break-words">
                        {g.name}
                      </Text>
                      <Text size="sm" color="secondary">
                        {ROLE_LABELS[g.role] ?? g.role}
                        {g.area ? ` · ${g.area}` : ''}
                      </Text>
                    </VStack>
                  </HStack>
                </Link>
              </VStack>
            ))}
          </VStack>
        )}

        <Card padding={6} elevation="low">
          <VStack gap={3}>
            <Heading level={2}>สร้างก๊วนใหม่</Heading>
            <CreateGangForm />
          </VStack>
        </Card>
      </VStack>
    </main>
  );
}
