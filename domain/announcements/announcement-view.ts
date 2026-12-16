/**
 * กติกาหน้าเขียนประกาศ (hi-fi HG37) — pure, ไม่คิดเงิน ไม่มี query/side-effect
 *
 * ตรวจไฟล์รูปก่อนอัปให้ตรงกับ bucket `announcement-images` จริง
 * (5MB · jpeg/png/webp — migration 20260811000011, ไม่รองรับ pdf ต่างจาก payment-slips)
 * ฝั่ง storage/DB ยังเป็นด่านจริง — ตรวจฝั่ง client เพื่อบอกผู้ใช้เร็วด้วยข้อความไทยคงที่เท่านั้น
 */

export const ANNOUNCEMENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ANNOUNCEMENT_IMAGE_MAX_FILES = 4;
export const ANNOUNCEMENT_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** ใช้กับ `accept` ของ input — ตรวจชนิดจริงทีหลังด้วย `checkAnnouncementImage` เพื่อให้ได้ข้อความไทย */
export const ANNOUNCEMENT_IMAGE_PICKER_ACCEPT = 'image/jpeg,image/png,image/webp';

export type AnnouncementImageProblem = 'empty' | 'too_large' | 'bad_type';

export function checkAnnouncementImage(file: { size: number; type: string }): AnnouncementImageProblem | null {
  if (file.size <= 0) return 'empty';
  if (!(ANNOUNCEMENT_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) return 'bad_type';
  if (file.size > ANNOUNCEMENT_IMAGE_MAX_BYTES) return 'too_large';
  return null;
}

export const ANNOUNCEMENT_IMAGE_PROBLEM_TEXT: Record<AnnouncementImageProblem, string> = {
  empty: 'ไฟล์นี้ว่างเปล่า — เลือกรูปใหม่',
  bad_type: 'ชนิดไฟล์ไม่รองรับ — ใช้ JPG, PNG หรือ WebP เท่านั้น',
  too_large: 'ไฟล์ใหญ่กว่า 5MB — เลือกรูปที่เล็กกว่านี้',
};
