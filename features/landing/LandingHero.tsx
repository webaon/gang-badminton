'use client';

import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { DarkThemeRegion } from '@/components/ui/DarkThemeRegion';
import { LIGHTBULB_ICON, NAV_ICONS, RECEIPT_ICON, type NavIconSource } from '@/components/ui/NavIcons';

/**
 * หน้าแรก — hero แนะนำแพลตฟอร์ม **[WO-6.7 · hi-fi HA01]**
 *
 * เฉพาะพื้นที่ตกแต่ง/ทางเข้าสมัคร-เข้าสู่ระบบ-ค้นหาก๊วน ไม่มี query/ไม่มี state;
 * ธีมมืดบังคับด้วย `DarkThemeRegion` ให้ตรงกับ hi-fi แม้เครื่องตั้งโหมดสว่าง
 *
 * เต็มจอ (ไม่ใช่การ์ดขอบมน inset) ตาม hi-fi — content ครึ่งบนชิดบน ปุ่ม/ลิงก์ชิดล่าง
 * ด้วย `justify="between"` + `minHeight="100vh"`; วงกลมมุมบนขวาเป็นแค่ตกแต่งพื้นหลัง
 * (Tailwind เพราะไม่ใช่ component จริง — เข้าข่าย "leftover layout")
 */
const HIGHLIGHTS: Array<{ icon: NavIconSource; label: string }> = [
  { icon: NAV_ICONS.users, label: 'ลงชื่อ + waitlist อัตโนมัติ' },
  { icon: LIGHTBULB_ICON, label: 'จัดคู่ตามฝีมือ + เวลาพัก' },
  { icon: RECEIPT_ICON, label: 'คิดเงินต่อคน + PromptPay' },
];

export function LandingHero() {
  return (
    <DarkThemeRegion>
      <VStack
        justify="between"
        padding={6}
        minHeight="100vh"
        className="bg-body text-primary relative overflow-hidden"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-10 h-56 w-56 rounded-full bg-white/10"
        />

        <VStack gap={6} className="relative">
          <VStack gap={1}>
            <Text weight="bold" size="lg">
              Gang Badminton
            </Text>
            <Text type="supporting" size="sm" weight="semibold">
              PLAY · IMPROVE · TOGETHER
            </Text>
          </VStack>

          <VStack gap={1}>
            <Heading level={1}>จัดก๊วนตีแบด ให้จบในที่เดียว</Heading>
            <Text>เพราะทุกแมตช์ คือโอกาสให้เราเป็นตัวเองที่ดีกว่า</Text>
          </VStack>

          <VStack gap={3}>
            {HIGHLIGHTS.map((item) => (
              <HStack key={item.label} gap={3} align="center">
                <Icon icon={item.icon} size="md" color="accent" />
                <Text weight="medium">{item.label}</Text>
              </HStack>
            ))}
          </VStack>
        </VStack>

        <VStack gap={2} className="relative">
          <Button href="/sign-up" variant="inverse" size="lg" label="สมัครใช้งานฟรี" width="100%" />
          <Button href="/sign-in" variant="secondary" size="lg" label="เข้าสู่ระบบ" width="100%" />
          <Link href="/discover" isStandalone hasUnderline className="text-center">
            ค้นหาก๊วนแถวบ้าน →
          </Link>
        </VStack>
      </VStack>
    </DarkThemeRegion>
  );
}
