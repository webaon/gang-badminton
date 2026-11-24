'use client';

import { errorText } from '@/lib/i18n/error-text';
import { useRef, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { signInWithMagicLink } from '@/server/actions/auth';

/**
 * เช็คอีเมล — hi-fi HA03 **[WO-6.7]**
 *
 * ปุ่ม "ส่งลิงก์อีกครั้ง" มีเฉพาะตอนมาจากทางลัด magic-link (`isMagicLink`) เพราะมี action
 * จริง (`signInWithMagicLink`) ให้เรียกซ้ำ — เส้นทางสมัครด้วยรหัสผ่านที่รอยืนยันอีเมล
 * **ไม่มี action resend ยืนยันบัญชี** ⇒ ไม่มีปุ่ม/ไม่มี countdown หลอกเด็ดขาด (ตาม planner)
 */
export function CheckEmailPage({
  email,
  isMagicLink,
}: {
  email: string;
  isMagicLink: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const busy = useRef(false);

  async function onResend() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setSent(false);

    try {
      const result = await signInWithMagicLink(email);
      if (result.success) setSent(true);
      else setError(errorText(result.error));
    } catch {
      setError('การเชื่อมต่อขัดข้อง ลองอีกครั้ง');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <VStack gap={5} className="mx-auto w-full max-w-md items-center p-6 text-center">
      <Icon icon="success" size="lg" color="accent" label="เช็คอีเมลของคุณ" />
      <Text weight="semibold" size="xl">
        เช็คอีเมลของคุณ
      </Text>
      <Text>
        เราส่งลิงก์เข้าใช้งานไปที่ <Text weight="bold">{email}</Text>
      </Text>

      {error ? <Banner status="error" title={error} /> : null}
      {sent ? <Banner status="success" title="ส่งลิงก์ใหม่แล้ว — ลองเปิดอีเมลอีกครั้ง" /> : null}

      <Button variant="primary" size="lg" width="100%" label="เปิดแอปอีเมล" href="mailto:" />

      {isMagicLink ? (
        <Button
          variant="secondary"
          width="100%"
          label="ส่งลิงก์อีกครั้ง"
          isLoading={pending}
          onClick={onResend}
        />
      ) : null}

      <Button variant="ghost" label="เปลี่ยนอีเมล" href="/sign-up" />
    </VStack>
  );
}
