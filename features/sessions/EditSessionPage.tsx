import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { loadSessionEdit } from '@/server/sessions/edit-loader';
import { EditSessionForm } from '@/features/sessions/EditSessionForm';

export async function EditSessionPage({ gangId, sessionId }: { gangId: string; sessionId: string }) {
  // Authentication, tenant scope and session.update permission are enforced by the loader.
  const data = await loadSessionEdit(gangId, sessionId);
  return (
    <VStack as="section" gap={4} className="mx-auto w-full min-w-0 max-w-2xl p-4">
      <Heading level={1}>รายละเอียดนัด</Heading>
      <Text color="secondary">{data.gangName}</Text>
      <EditSessionForm gangId={data.gangId} sessionId={data.sessionId}
        timezone={data.timezone} status={data.status} canEdit={data.canEdit} initial={data.initial} />
    </VStack>
  );
}
