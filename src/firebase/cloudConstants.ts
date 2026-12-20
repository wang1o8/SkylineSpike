// Shared constants for Spike Girls Spark-plan Firebase Auth & Firestore client transactions.
// Matches src/game/characters.ts and src/game/progression.ts 1:1 with zero secondary economy.

export type CloudCharacterRarity = 'C' | 'B' | 'A' | 'S' | 'S+' | 'SS';

export const PLAYABLE_CHARACTER_RARITY: Record<string, CloudCharacterRarity> = {
  hana: 'A',
  mio: 'A',
  rin: 'A',
  aoi: 'S',
  nana: 'S',
  kuroe: 'S',
  mei: 'C',
  haru: 'C',
  toma: 'C',
  kairi: 'B',
  sena: 'B',
  reika: 'B',
  shiori: 'A',
  tsubaki: 'B',
  fuyumi: 'A',
  kaede: 'S',
  hinata: 'A',
  renka: 'A',
  akira: 'S+',
  celeste: 'S+',
  valkyrie: 'S+',
  sora: 'S',
  yuki: 'S',
  kaya: 'S',
  chronos: 'SS',
  aether: 'SS',
};

export const ALL_PLAYABLE_CHARACTER_IDS: readonly string[] = Object.keys(PLAYABLE_CHARACTER_RARITY);

// Exact duplicate-to-Awakening-Fragment conversion table from src/game/gacha.config.ts
export const DUPLICATE_FRAGMENTS_BY_RARITY: Record<CloudCharacterRarity, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 5,
  'S+': 3,
  SS: 3,
};

// Easily editable constant for AdminCumming full-resource giftcode
export const ADMIN_FULL_RESOURCE_AMOUNT = 999_999;

// Replace with your Firebase Auth UID (from Firebase Console -> Authentication -> Users)
// to unlock the temporary Admin Giftcode Seed panel (also update ADMIN_UID in firestore.rules).
export const ADMIN_UID: string = 'REPLACE_WITH_YOUR_ADMIN_UID';

export const SYNTHETIC_EMAIL_DOMAIN = 'spikegirls.game';

export const AUTH_CONFIG = {
  USERNAME_REGEX: /^[a-z0-9_]{3,20}$/,
  MIN_PASSWORD_LEN: 6,
  MAX_PASSWORD_LEN: 128,
  GENERIC_AUTH_ERROR: 'Sai tên hoặc mật khẩu',
} as const;

export const STARTER_PROFILE = {
  level: 1,
  exp: 0,
  diamonds: 0,
  gold: 0,
  recruitTickets: 0,
  specialTickets: 0,
  starterLineup: ['mei', 'haru', 'toma'] as [string, string, string],
  controlledCharacterId: 'mei',
} as const;

// Hard validation caps for migrating legacy localStorage saves
export const MIGRATION_LIMITS = {
  MAX_LEVEL: 150,
  MAX_EXP: 500_000,
  MAX_DIAMONDS: 250_000,
  MAX_GOLD: 1_000_000,
  MAX_TICKETS: 300,
  MAX_FRAGMENTS_PER_CHAR: 500,
  MAX_AWAKENING: 5,
  MAX_UPGRADE_PER_STAT: 5,
  MAX_TOTAL_UPGRADES_PER_CHAR: 15,
  MAX_SKILL_UPGRADE: 5,
  MAX_MATCH_HISTORY: 20,
  MAX_GACHA_HISTORY: 50,
} as const;

// Routine per-sync delta caps enforced both in client transaction and firestore.rules
export const ROUTINE_SYNC_CAPS = {
  MAX_DIAMOND_GAIN: 2500,
  MAX_GOLD_GAIN: 5000,
  MAX_TICKET_GAIN: 10,
} as const;

// Global hard cap after giftcode / admin grants (supports AdminCumming >= 999,999 safely)
export const MAX_ACCOUNT_RESOURCE = 99_999_999;
