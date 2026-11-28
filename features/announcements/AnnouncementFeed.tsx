import type { ReactNode } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

export type AnnouncementFeedRow = {
  id: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: string;
  publishedAt: string | null;
  imageCount: number;
};

function formatThaiDateTime(iso: string): string {
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(iso));
}

/**
 * ฟีดประกาศของก๊วน — **[WO-6.8 #36]** hi-fi HG36 (ผู้ประกาศ + เวลา + หัวข้อ + เนื้อหา + รูปแนบ)
 *
 * 🔴 เจตนา: แสดงผลอย่างเดียว — **ไม่มี** ถูกใจ/ความเห็น/สถานะอ่านแล้ว (ยังไม่มีข้อมูลหลังบ้าน
 *    ให้ฟีเจอร์เหล่านี้ และ CLAUDE.md ห้ามสัญญาฟีเจอร์ที่ยังไม่มีจริง)
 * ผู้ประกาศเป็นแอดมิน/เจ้าของเสมอ (คุม permission ที่ `announcement.manage`) ⇒ ป้ายระบุตรงได้โดยไม่ต้อง join role เพิ่ม
 */
export function AnnouncementFeed({ items, renderActions }: {
  items: AnnouncementFeedRow[];
  /** Admin-only management affordances (edit/publish/delete) — not an engagement feature. */
  renderActions?: (item: AnnouncementFeedRow) => ReactNode;
}) {
  if (items.length === 0) {
    return (
      <Card padding={6}>
        <VStack gap={2} align="center">
          <Text weight="semibold">ยังไม่มีประกาศ</Text>
          <Text color="secondary">ข่าวสารจากแอดมินของก๊วนจะแสดงที่นี่</Text>
        </VStack>
      </Card>
    );
  }

  return (
    <VStack as="ul" gap={3} className="m-0 list-none p-0">
      {items.map((item) => (
        <VStack as="li" key={item.id}>
          <Card padding={4}>
            <VStack gap={2}>
              <HStack gap={3} align="center">
                <Avatar name={item.authorName} size="md" tooltip={false} />
                <VStack gap={0} className="min-w-0 flex-1">
                  <Text weight="semibold">{item.authorName} <Text as="span" color="secondary" size="sm">· แอดมิน</Text></Text>
                  <Text color="secondary" size="sm">
                    <time dateTime={item.publishedAt ?? item.createdAt}>
                      {formatThaiDateTime(item.publishedAt ?? item.createdAt)}
                    </time>
                  </Text>
                </VStack>
                {item.publishedAt === null ? <Badge label="ร่าง" /> : null}
              </HStack>
              <Text weight="semibold" size="lg">{item.title}</Text>
              <Text className="whitespace-pre-wrap">{item.body}</Text>
              {item.imageCount > 0 ? <Badge label={`แนบรูป ${item.imageCount} รูป`} /> : null}
              {renderActions ? renderActions(item) : null}
            </VStack>
          </Card>
        </VStack>
      ))}
    </VStack>
  );
}
