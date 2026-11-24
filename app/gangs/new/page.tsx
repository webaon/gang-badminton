import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/VStack';

import { requireUser } from '@/lib/supabase/auth';
import { CreateGangWizard } from '@/features/gangs/CreateGangWizard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'สร้างก๊วนใหม่ · Gang Badminton' };

export default async function NewGangPage() {
  await requireUser('/gangs/new');

  return (
    <VStack as="main" gap={4} className="mx-auto w-full max-w-md p-4">
      <Heading level={1}>สร้างก๊วน</Heading>
      <Card padding={5}>
        <CreateGangWizard />
      </Card>
    </VStack>
  );
}
