'use client';

import type { ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';

import { badgameTheme } from '@/theme/badgame.js';

/**
 * บังคับธีมมืด (navy) ให้พื้นที่หนึ่งของหน้า แม้เครื่องตั้งเป็นโหมดสว่าง
 *
 * token ของ theme ประกาศเป็น `light-dark(...)` บน root ของ theme (`:scope`) ⇒ แค่ตั้ง
 * `color-scheme` ที่ลูกหลานไม่พอ (ค่าถูกตัดสินที่ root แล้ว) ต้องห่อด้วย `Theme` ซ้อนที่
 * `mode="dark"` เพื่อให้ root ใหม่ประกาศ token ชุดมืดใหม่ — ใช้ theme ที่ build แล้วตัวเดียวกับ
 * ทั้งแอป (ไม่ใช่ source) เหมือน `features/sessions/BoardTheme.tsx` แต่ชื่อเป็นกลางเพื่อใช้นอก
 * feature นั้นได้ (เช่น hero ของหน้าแรก)
 */
export function DarkThemeRegion({ children }: { children: ReactNode }) {
  return (
    <Theme theme={badgameTheme} mode="dark">
      {children}
    </Theme>
  );
}
