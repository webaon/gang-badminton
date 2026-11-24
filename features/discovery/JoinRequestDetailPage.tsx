import { notFound } from 'next/navigation';

import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { JoinRequestDetail } from './JoinRequestDetail';

type Row = {
  id: string;
  status: string;
  message: string | null;
  created_at: string;
  gangs: { name: string; area: string | null } | { name: string; area: string | null }[] | null;
};

/**
 * รายละเอียดคำขอเข้าก๊วนของตัวเอง — hi-fi HB08 **[WO-6.7]**
 *
 * ใช้ตาราง `join_requests` + RLS เดิม (`join_requests_select`, WO-1.4) ไม่มี query/ฟังก์ชันใหม่
 * ⇒ กรอง `user_id` ซ้ำเพื่อไม่ให้คำขอของก๊วนที่ตัวเองดูแลหลุดเข้ามา (เหมือน `/discover`)
 */
export async function JoinRequestDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const user = await requireUser(`/discover/requests/${requestId}`);
  const supabase = await supabaseServer();

  const { data } = await supabase
    .from('join_requests')
    .select('id, status, message, created_at, gangs (name, area)')
    .eq('id', requestId)
    .eq('user_id', user.id)
    .maybeSingle();

  const row = data as Row | null;
  if (!row) notFound();

  const gang = Array.isArray(row.gangs) ? row.gangs[0] : row.gangs;

  return (
    <JoinRequestDetail
      requestId={row.id}
      gangName={gang?.name ?? 'ก๊วน'}
      area={gang?.area ?? null}
      status={row.status}
      message={row.message}
      createdAt={row.created_at}
    />
  );
}
