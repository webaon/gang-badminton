'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';

import { createGang } from '@/server/actions/gangs';
import { addSkillLevel, upsertPricingPlan } from '@/server/actions/gang-config';

/**
 * สร้างก๊วนใหม่ 3 ขั้น — hi-fi HB07 **[WO-6.7]**
 *
 * ขั้น 1 = `createGang` (mutation เดียวที่สร้างก๊วนจริง — ห้ามสร้างซ้ำถ้าขั้นหลังล้ม จึงเก็บ
 * `gangId` ไว้หลังสร้างสำเร็จแล้วไม่เรียกซ้ำ) ขั้น 2/3 = action ของ settings เดิมกับก๊วนที่
 * สร้างแล้ว แต่ละขั้นบันทึกของตัวเอง มีปุ่ม "ข้ามไปก่อน" เสมอ
 *
 * ตัดช่อง PromptPay ออกจากขั้น 3 (ไม่ได้อยู่ใน scope นี้): การตั้งค่าปลอดภัยต้องโหลด
 * settings เต็มก่อนเพื่อไม่ทับฟิลด์อื่นด้วยค่าเดา — ให้ไปตั้งที่หน้าตั้งค่าก๊วนหลังจบ wizard แทน
 */
export function CreateGangWizard() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [gangId, setGangId] = useState<string | null>(null);

  // ขั้น 1
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step1Pending, setStep1Pending] = useState(false);
  const [step1Uncertain, setStep1Uncertain] = useState(false);
  const step1Busy = useRef(false);
  const createdId = useRef<string | null>(null);

  // ขั้น 2
  const [levels, setLevels] = useState<{ id: string; label: string; rank: number }[]>([]);
  const [levelLabel, setLevelLabel] = useState('');
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step2Pending, setStep2Pending] = useState(false);
  const step2Busy = useRef(false);

  // ขั้น 3
  const [amountPerPerson, setAmountPerPerson] = useState('');
  const [step3Error, setStep3Error] = useState<string | null>(null);
  const [step3Pending, setStep3Pending] = useState(false);
  const step3Busy = useRef(false);

  async function onCreateGang(event: FormEvent) {
    event.preventDefault();
    if (step1Busy.current || createdId.current || step1Uncertain) return;
    step1Busy.current = true;
    setStep1Pending(true);
    setStep1Error(null);

    try {
      const result = await createGang({ name, area: area || undefined });
      if (result.success) {
        createdId.current = result.data.gangId;
        setGangId(result.data.gangId);
        setStep(2);
      } else {
        setStep1Error(actionError(result.error));
      }
    } catch {
      setStep1Uncertain(true);
      setStep1Error('ยังยืนยันผลการสร้างก๊วนไม่ได้ ตรวจรายการก๊วนของคุณก่อนลองสร้างใหม่');
    } finally {
      step1Busy.current = false;
      setStep1Pending(false);
    }
  }

  async function onAddLevel() {
    if (!gangId || step2Busy.current || levelLabel.trim() === '') return;
    step2Busy.current = true;
    setStep2Pending(true);
    setStep2Error(null);

    try {
      const rank = levels.length + 1;
      const result = await addSkillLevel(gangId, levelLabel, rank);
      if (result.success) {
        setLevels((prev) => [...prev, { id: result.data.id, label: levelLabel.trim(), rank }]);
        setLevelLabel('');
      } else {
        setStep2Error(actionError(result.error));
      }
    } catch {
      setStep2Error('การเชื่อมต่อขัดข้อง ลองอีกครั้ง');
    } finally {
      step2Busy.current = false;
      setStep2Pending(false);
    }
  }

  async function onSavePricing(event: FormEvent) {
    event.preventDefault();
    if (!gangId || step3Busy.current) return;
    if (amountPerPerson.trim() === '') {
      setStep3Error('กรุณากรอกราคาต่อคน');
      return;
    }
    step3Busy.current = true;
    setStep3Pending(true);
    setStep3Error(null);

    try {
      const result = await upsertPricingPlan(gangId, {
        name: 'ราคาหลัก',
        type: 'flat_rate',
        flatRate: { amountPerPerson },
      });
      if (result.success) {
        router.push(`/gangs/${gangId}/settings`);
      } else {
        setStep3Error(actionError(result.error));
      }
    } catch {
      setStep3Error('การเชื่อมต่อขัดข้อง ลองอีกครั้ง');
    } finally {
      step3Busy.current = false;
      setStep3Pending(false);
    }
  }

  function skipToSettings() {
    if (gangId) router.push(`/gangs/${gangId}/settings`);
  }

  if (step === 1) {
    return (
      <form onSubmit={onCreateGang} noValidate>
        <VStack gap={4}>
          <Text type="supporting" size="sm">
            1/3 · ข้อมูลก๊วน
          </Text>

          <FormLayout direction="vertical">
            <TextInput label="ชื่อก๊วน" value={name} onChange={setName} isRequired />
            <TextInput
              label="พื้นที่"
              value={area}
              onChange={setArea}
              isOptional
              description="เช่น ลาดพร้าว กรุงเทพฯ"
            />
          </FormLayout>

          {step1Error ? <Banner status="error" title={step1Error} /> : null}

          <Button
            type="submit"
            variant="primary"
            label="ถัดไป"
            isLoading={step1Pending}
            isDisabled={step1Uncertain}
          />
        </VStack>
      </form>
    );
  }

  if (step === 2) {
    return (
      <VStack gap={4}>
        <Text type="supporting" size="sm">
          2/3 · ระดับฝีมือ
        </Text>
        <Text type="supporting">เริ่มจาก มือใหม่ / S / BG / C หรือตั้งชื่อเองได้ (ไม่ใส่ก็ได้)</Text>

        {levels.length > 0 ? (
          <VStack gap={1}>
            {levels.map((level) => (
              <Text key={level.id}>
                {level.rank}. {level.label}
              </Text>
            ))}
          </VStack>
        ) : null}

        <FormLayout direction="vertical">
          <TextInput label="ชื่อระดับ" value={levelLabel} onChange={setLevelLabel} isOptional />
        </FormLayout>

        {step2Error ? <Banner status="error" title={step2Error} /> : null}

        <Button
          type="button"
          variant="secondary"
          label="เพิ่มระดับ"
          isLoading={step2Pending}
          isDisabled={levelLabel.trim() === ''}
          onClick={onAddLevel}
        />

        <Button type="button" variant="primary" label="ถัดไป" onClick={() => setStep(3)} />
        <Button type="button" variant="ghost" label="ข้ามไปก่อน" onClick={() => setStep(3)} />
      </VStack>
    );
  }

  return (
    <form onSubmit={onSavePricing} noValidate>
      <VStack gap={4}>
        <Text type="supporting" size="sm">
          3/3 · ราคา
        </Text>

        <FormLayout direction="vertical">
          <TextInput
            label="ราคาต่อคน (บาท)"
            value={amountPerPerson}
            onChange={setAmountPerPerson}
            isRequired
          />
        </FormLayout>

        <Text type="supporting" size="sm">
          ตั้งค่า PromptPay และรายละเอียดอื่นเพิ่มได้ที่หน้าตั้งค่าก๊วนหลังจากนี้
        </Text>

        {step3Error ? <Banner status="error" title={step3Error} /> : null}

        <Button type="submit" variant="primary" label="เสร็จสิ้น" isLoading={step3Pending} />
        <Button type="button" variant="ghost" label="ข้ามไปก่อน" onClick={skipToSettings} />
      </VStack>
    </form>
  );
}
