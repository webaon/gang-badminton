'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';

import { updateOwnProfile } from '@/server/actions/profile';

export type ProfileFormProps = {
  initialDisplayName: string;
  initialPhone: string | null;
  email: string;
};

export function ProfileForm({ initialDisplayName, initialPhone, email }: ProfileFormProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);

    // action อ่าน user จาก session เอง — ไม่มีการส่ง id จากฝั่ง client
    const result = await updateOwnProfile({ displayName, phone: phone || null });

    if (result.success) {
      setSaved(true);
    } else {
      setError(actionError(result.error));
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <VStack gap={4}>
        <FormLayout direction="vertical">
          <TextInput label="อีเมล" value={email} onChange={() => {}} isDisabled />
          <TextInput
            label="ชื่อที่ใช้แสดง"
            value={displayName}
            onChange={setDisplayName}
            isRequired
          />
          <TextInput
            label="เบอร์โทร"
            value={phone}
            onChange={setPhone}
            description="ไม่บังคับ — ใช้ให้แอดมินก๊วนติดต่อได้"
          />
        </FormLayout>

        {error ? <Banner status="error" title={error} /> : null}
        {saved ? (
          <Banner status="success" title="บันทึกแล้ว" isDismissable onDismiss={() => setSaved(false)} />
        ) : null}

        <Button type="submit" variant="primary" label="บันทึก" isLoading={pending} />
      </VStack>
    </form>
  );
}
