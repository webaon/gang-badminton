'use client';

import { errorText } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';

import { signInWithMagicLink, signUpWithPassword } from '@/server/actions/auth';

/**
 * สมัครสมาชิก 2 ขั้น — hi-fi HA02/HA05 (ตัด PDPA checkbox/avatar upload: ยังไม่มีที่เก็บ
 * consent และไม่มีหน้า policy — ลง BACKLOG ตามที่ planner ตัดสิน **[WO-6.7]**)
 *
 * ขั้น 1 = อีเมล+รหัสผ่าน (validate ในเครื่องเท่านั้น ยังไม่ยิง network)
 * ขั้น 2 = ชื่อที่ใช้แสดง + เบอร์โทร (ไม่ใส่ก็ได้) แล้วเรียก `signUpWithPassword` **ครั้งเดียว**
 * ตอนจบขั้น 2 — `busy` guard กันยิงซ้ำระหว่างที่คำขอเดิมยังไม่ตอบกลับ
 */
export function SignUpForm() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [magicPending, setMagicPending] = useState(false);
  const busy = useRef(false);

  function goToStep2(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (email.trim() === '' || password === '') {
      setError('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }
    setStep(2);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);

    try {
      // ชื่อ+เบอร์นี้ถูกส่งไปเป็น user metadata แล้ว trigger handle_new_user() เอาไปใส่
      // ใน profiles.display_name / profiles.phone ให้อัตโนมัติ (migration 0014)
      const result = await signUpWithPassword(email, password, displayName, phone || null);

      if (!result.success) {
        setError(errorText(result.error));
        return;
      }

      if (result.data.needsEmailConfirmation) {
        router.push(`/sign-up/check-email?email=${encodeURIComponent(email)}`);
        return;
      }

      router.replace('/profile');
      router.refresh();
    } catch {
      setError('การเชื่อมต่อขัดข้อง ลองสมัครอีกครั้ง');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function onMagicLink() {
    if (busy.current) return;
    if (email.trim() === '') {
      setError('กรุณากรอกอีเมลก่อนขอลิงก์เข้าสู่ระบบ');
      return;
    }
    busy.current = true;
    setMagicPending(true);
    setError(null);

    try {
      const result = await signInWithMagicLink(email);
      if (!result.success) {
        setError(errorText(result.error));
        return;
      }
      router.push(`/sign-up/check-email?email=${encodeURIComponent(email)}&magic=1`);
    } catch {
      setError('การเชื่อมต่อขัดข้อง ลองอีกครั้ง');
    } finally {
      busy.current = false;
      setMagicPending(false);
    }
  }

  if (step === 1) {
    return (
      <form onSubmit={goToStep2} noValidate>
        <VStack gap={4}>
          <Text type="supporting" size="sm">
            ขั้นที่ 1 จาก 2
          </Text>

          <FormLayout direction="vertical">
            <TextInput
              type="email"
              label="อีเมล"
              value={email}
              onChange={setEmail}
              isRequired
              htmlName="email"
            />
            <TextInput
              type="password"
              label="รหัสผ่าน"
              value={password}
              onChange={setPassword}
              isRequired
              description="อย่างน้อย 8 ตัวอักษร"
              htmlName="new-password"
            />
          </FormLayout>

          {error ? <Banner status="error" title={error} /> : null}

          <Button type="submit" variant="primary" label="ถัดไป" />

          <Button
            type="button"
            variant="secondary"
            label="ส่งลิงก์เข้าอีเมล ไม่ต้องตั้งรหัส"
            isLoading={magicPending}
            isDisabled={pending}
            onClick={onMagicLink}
          />
        </VStack>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <VStack gap={4}>
        <Text type="supporting" size="sm">
          ขั้นที่ 2 จาก 2
        </Text>

        <FormLayout direction="vertical">
          <TextInput
            label="ชื่อที่ใช้แสดง"
            value={displayName}
            onChange={setDisplayName}
            description="ชื่อที่เพื่อนในก๊วนจะเห็น"
            isRequired
          />
          <TextInput
            label="เบอร์โทร"
            value={phone}
            onChange={setPhone}
            isOptional
            description="แอดมินใช้ติดต่อเรื่องนัด ไม่แสดงต่อสาธารณะ"
          />
        </FormLayout>

        {error ? <Banner status="error" title={error} /> : null}

        <Button type="submit" variant="primary" label="สมัครสมาชิก" isLoading={pending} />
        <Button
          type="button"
          variant="ghost"
          label="ย้อนกลับ"
          isDisabled={pending}
          onClick={() => setStep(1)}
        />
      </VStack>
    </form>
  );
}
