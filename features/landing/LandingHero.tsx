'use client';

import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { DarkThemeRegion } from '@/components/ui/DarkThemeRegion';
import { NAV_ICONS } from '@/components/ui/NavIcons';

/**
 * หน้าแรก — hero แนะนำแพลตฟอร์ม **[WO-6.7 · hi-fi 01]**
 *
 * เฉพาะพื้นที่ตกแต่ง/ทางเข้าสมัคร-เข้าสู่ระบบ-ค้นหาก๊วน ไม่มี query/ไม่มี state;
 * ธีมมืดบังคับด้วย `DarkThemeRegion` ให้ตรงกับ hi-fi แม้เครื่องตั้งโหมดสว่าง
 */
const HIGHLIGHTS: Array<{ icon: typeof NAV_ICONS.users; label: string }> = [
  { icon: NAV_ICONS.users, label: 'ลงชื่อ + waitlist อัตโนมัติ' },
  { icon: NAV_ICONS.trophy, label: 'จัดคู่ตามฝีมือ + เวลาพัก' },
  { icon: NAV_ICONS.wallet, label: 'คิดเงินต่อคน + PromptPay' },
];

export function LandingHero() {
  return (
    <DarkThemeRegion>
      <VStack gap={6} padding={6} className="bg-body text-primary rounded-2xl">
        <VStack gap={1}>
          <Text weight="bold" size="lg">
            Gang Badminton
          </Text>
          <Text type="supporting" size="sm" weight="semibold">
            PLAY · IMPROVE · TOGETHER
          </Text>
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

        <VStack gap={2}>
          <Button href="/sign-up" variant="primary" size="lg" label="สมัครใช้งานฟรี" width="100%" />
          <Button href="/sign-in" variant="secondary" size="lg" label="เข้าสู่ระบบ" width="100%" />
          <Link href="/discover" isStandalone hasUnderline className="text-center">
            ค้นหาก๊วนแถวบ้าน →
          </Link>
        </VStack>
      </VStack>
    </DarkThemeRegion>
  );
}
