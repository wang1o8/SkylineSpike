import { ADMIN_FULL_RESOURCE_AMOUNT } from './cloudConstants';
import type { CloudRewardItem } from './cloudAdapter';

// Canonical 4 initial giftcodes (keys stored lowercase for case-insensitive lookup).
// Used by giftcodes.seed.json, the optional Admin Seed UI, and unit tests.

export interface GiftCodeSeedSpec {
  displayCode: string;
  code: string;
  title: string;
  enabled: boolean;
  perAccountOnce: boolean;
  rewards: CloudRewardItem[];
  expiresAt: string | null;
  maxUses: number | null;
}

export const INITIAL_GIFTCODE_SEEDS: readonly GiftCodeSeedSpec[] = [
  {
    displayCode: 'welcome',
    code: 'welcome',
    title: 'Quà Chào Mừng Tân Thủ (welcome)',
    enabled: true,
    perAccountOnce: true,
    rewards: [
      { type: 'recruitTickets', amount: 10 },
      { type: 'diamonds', amount: 1600 },
      { type: 'gold', amount: 5000 },
    ],
    expiresAt: null,
    maxUses: null,
  },
  {
    displayCode: 'mrbeast',
    code: 'mrbeast',
    title: 'Quà Siêu Tài Trợ (mrbeast)',
    enabled: true,
    perAccountOnce: true,
    rewards: [
      { type: 'recruitTickets', amount: 100 },
      { type: 'diamonds', amount: 8000 },
      { type: 'gold', amount: 15000 },
    ],
    expiresAt: null,
    maxUses: null,
  },
  {
    displayCode: 'DEBUG',
    code: 'debug',
    title: 'Mở Khóa Công Cụ Debug F3 / F4 (DEBUG)',
    enabled: true,
    perAccountOnce: true,
    rewards: [{ type: 'feature', feature: 'debug' }],
    expiresAt: null,
    maxUses: null,
  },
  {
    displayCode: 'AdminCumming',
    code: 'admincumming',
    title: 'Gói Toàn Quyền Tài Nguyên & Đội Hình (AdminCumming)',
    enabled: true,
    perAccountOnce: true,
    rewards: [
      { type: 'diamonds', amount: ADMIN_FULL_RESOURCE_AMOUNT },
      { type: 'gold', amount: ADMIN_FULL_RESOURCE_AMOUNT },
      { type: 'recruitTickets', amount: ADMIN_FULL_RESOURCE_AMOUNT },
      { type: 'character', characterId: 'ALL' },
      { type: 'courtSkin', skinId: 'ALL' },
      {
        type: 'tieredFragments',
        fragments: { C: 500, B: 400, A: 300, S: 200, 'S+': 100 },
      },
    ],
    expiresAt: null,
    maxUses: null,
  },
] as const;
