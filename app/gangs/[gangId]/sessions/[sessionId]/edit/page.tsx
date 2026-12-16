import { EditSessionPage } from '@/features/sessions/EditSessionPage';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: {
  params: Promise<{ gangId: string; sessionId: string }>;
}) {
  const { gangId, sessionId } = await params;
  return <EditSessionPage gangId={gangId} sessionId={sessionId} />;
}
