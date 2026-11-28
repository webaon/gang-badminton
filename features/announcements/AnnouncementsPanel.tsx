'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';

import {
  ANNOUNCEMENT_IMAGE_MAX_FILES,
  ANNOUNCEMENT_IMAGE_PICKER_ACCEPT,
  ANNOUNCEMENT_IMAGE_PROBLEM_TEXT,
  checkAnnouncementImage,
} from '@/domain/announcements/announcement-view';
import { supabaseBrowser } from '@/lib/supabase/client';
import {
  createAnnouncement,
  deleteAnnouncement,
  prepareAnnouncementImage,
  publishAnnouncement,
  updateAnnouncement,
} from '@/server/actions/announcements';
import { AnnouncementFeed } from '@/features/announcements/AnnouncementFeed';

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  createdAt: string;
  authorName: string;
  imageCount: number;
};

/**
 * ประกาศของก๊วน — **[WO-3.D]**
 *
 * 🔴 สร้างแล้วเป็น **ร่าง** เสมอ · สมาชิกทั่วไปยังไม่เห็น (RLS 0032)
 *    ต้องกด "ประกาศ" อีกครั้ง ซึ่งเป็นจุดที่แจ้งเตือนถูกยิง
 *
 * ⚠️ กด "ประกาศ" ซ้ำได้ — `dedupe_key` กันส่งซ้ำที่ระดับฐานข้อมูล
 */
export function AnnouncementsPanel({
  gangId,
  announcements,
  canManage,
  lineConnected,
}: {
  gangId: string;
  announcements: AnnouncementRow[];
  canManage: boolean;
  /** สถานะจริงของ LINE OA ของก๊วน (hi-fi HG37 "ส่งถึง") — ไม่มี toggle ควบคุมเอง เพราะ publish ส่งทุกช่องอัตโนมัติอยู่แล้ว */
  lineConnected: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: string | null; title: string; body: string } | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imageProblem, setImageProblem] = useState<string | null>(null);

  function onPickImages(next: File | File[] | null) {
    const picked = next === null ? [] : Array.isArray(next) ? next : [next];
    for (const file of picked) {
      const found = checkAnnouncementImage(file);
      if (found) {
        setImageProblem(ANNOUNCEMENT_IMAGE_PROBLEM_TEXT[found]);
        return;
      }
    }
    setImageProblem(null);
    setImages(picked);
  }

  async function run(fn: () => Promise<{ success: boolean; error?: { message: string } }>) {
    setPending(true);
    setError(null);
    setNotice(null);

    const result = await fn();
    if (result.success) router.refresh();
    else setError(actionError(result.error));

    setPending(false);
    return result.success;
  }

  async function uploadImages(): Promise<string[] | null> {
    const paths: string[] = [];
    for (const file of images) {
      const prepared = await prepareAnnouncementImage(gangId, file.name);
      if (!prepared.success) {
        setError(actionError(prepared.error));
        return null;
      }
      const { error: uploadError } = await supabaseBrowser()
        .storage.from(prepared.data.bucket)
        .upload(prepared.data.path, file, { upsert: true });
      if (uploadError) {
        console.warn('[announcement-image] อัปโหลดขึ้น storage ไม่สำเร็จ', uploadError);
        setError('อัปโหลดรูปไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง');
        return null;
      }
      paths.push(prepared.data.path);
    }
    return paths;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;

    setPending(true);
    setError(null);
    setNotice(null);

    // แก้ประกาศเดิมยังไม่รองรับเปลี่ยนรูป (gap ที่แจ้ง planner แล้ว) — อัปโหลดเฉพาะตอนสร้างใหม่
    const imagePaths = editing.id === null ? await uploadImages() : [];
    if (imagePaths === null) {
      setPending(false);
      return;
    }

    const input = { title: editing.title, body: editing.body, imagePaths };
    const ok = await run(() =>
      editing.id === null
        ? createAnnouncement(gangId, input)
        : updateAnnouncement(gangId, editing.id!, { title: input.title, body: input.body }),
    );

    if (ok) {
      setEditing(null);
      setImages([]);
      setPreview(false);
      setNotice('บันทึกเป็นร่างแล้ว — กด “ประกาศ” เพื่อแจ้งสมาชิก');
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <Banner status="error" title={error} /> : null}
      {notice ? (
        <Banner status="success" title={notice} isDismissable onDismiss={() => setNotice(null)} />
      ) : null}

      <AnnouncementFeed
        items={announcements}
        renderActions={canManage ? (a) => (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              label="แก้ไข"
              isDisabled={pending}
              onClick={() => setEditing({ id: a.id, title: a.title, body: a.body })}
            />
            {a.publishedAt === null ? (
              <Button
                size="sm"
                variant="primary"
                label="ประกาศ"
                isDisabled={pending}
                onClick={() =>
                  run(async () => {
                    const result = await publishAnnouncement(gangId, a.id);
                    if (result.success) setNotice('ประกาศแล้ว — แจ้งเตือนสมาชิกเรียบร้อย');
                    return result;
                  })
                }
              />
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              label="ลบ"
              isDisabled={pending}
              onClick={() => run(() => deleteAnnouncement(gangId, a.id))}
            />
          </div>
        ) : undefined}
      />

      {canManage ? (
        editing === null ? (
          <div>
            <Button
              variant="primary"
              label="เขียนประกาศใหม่"
              onClick={() => setEditing({ id: null, title: '', body: '' })}
            />
          </div>
        ) : (
          <Card padding={4}>
            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
              <TextInput
                label="หัวข้อ"
                value={editing.title}
                onChange={(title) => setEditing({ ...editing, title })}
                isRequired
              />
              <TextArea
                label="เนื้อหา"
                value={editing.body}
                onChange={(body) => setEditing({ ...editing, body })}
                isRequired
                rows={4}
              />
              {editing.id === null ? (
                <FileInput
                  label="รูปแนบ (ไม่บังคับ)"
                  description="JPG, PNG หรือ WebP ไม่เกิน 5MB ต่อรูป"
                  placeholder="แตะเพื่อเลือกรูป"
                  accept={ANNOUNCEMENT_IMAGE_PICKER_ACCEPT}
                  isMultiple
                  maxFiles={ANNOUNCEMENT_IMAGE_MAX_FILES}
                  value={images}
                  onChange={onPickImages}
                  isDisabled={pending}
                  status={imageProblem ? { type: 'error', message: imageProblem } : undefined}
                />
              ) : null}

              <Text weight="semibold" size="sm">ส่งถึง</Text>
              <Card padding={3}>
                <VStack gap={2}>
                  <HStack justify="between" align="start" gap={3}>
                    <VStack gap={0}><Text weight="semibold" size="sm">แจ้งเตือนในแอป</Text>
                      <Text color="secondary" size="sm">สมาชิกทุกคนของก๊วน (บังคับเปิดเสมอ)</Text></VStack>
                  </HStack>
                  <HStack justify="between" align="start" gap={3}>
                    <VStack gap={0}><Text weight="semibold" size="sm">ส่งเข้า LINE OA</Text>
                      <Text color="secondary" size="sm">{lineConnected ? 'เปิดอยู่ — ส่งอัตโนมัติเมื่อประกาศ' : 'ก๊วนยังไม่เชื่อม LINE'}</Text></VStack>
                  </HStack>
                </VStack>
              </Card>

              {preview ? (
                <VStack gap={2}>
                  <Text color="secondary" size="sm">ตัวอย่างที่สมาชิกจะเห็น</Text>
                  <AnnouncementFeed items={[{
                    id: 'preview', title: editing.title || '(ยังไม่มีหัวข้อ)', body: editing.body || '(ยังไม่มีเนื้อหา)',
                    authorName: 'คุณ', createdAt: new Date().toISOString(), publishedAt: null, imageCount: images.length,
                  }]} />
                </VStack>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="secondary" label="บันทึกร่าง" isLoading={pending} />
                <Button label={preview ? 'ซ่อนตัวอย่าง' : 'ตัวอย่าง'} isDisabled={pending} onClick={() => setPreview((v) => !v)} />
                <Button label="ยกเลิก" isDisabled={pending} onClick={() => { setEditing(null); setImages([]); setPreview(false); }} />
              </div>
              <p className="text-xs opacity-70">
                บันทึกแล้วยังไม่แจ้งสมาชิก — ต้องกด “ประกาศ” อีกครั้งที่รายการด้านบน
              </p>
            </form>
          </Card>
        )
      ) : null}
    </div>
  );
}
