import type { CharacterRarity } from './types';

// Single source of truth for character cutout PNGs across Main Menu, Collection, Team, Story, Recruit, Events
export const CHARACTER_CUTOUT_MAP: Readonly<Record<string, string>> = {
  haru: '/assets/aistudio/haru_66f9b462_df545725.png',
  mei: '/assets/aistudio/rei_c7972741_f543b97d.png',
  aoi: '/assets/aistudio/aoi_23f413a3_64ea8260.png',
  celeste: '/assets/aistudio/celeste_3ab4129a_138a53e6.png',
  hana: '/assets/aistudio/hana_5d49a57b_234c46f0.png',
  fuyumi: '/assets/aistudio/fuyumi_c27398d2_9515e9cc.png',
  hinata: '/assets/aistudio/hinata_80487885_6a7e2477.png',
  kaede: '/assets/aistudio/kaede_4f52ee0f_1dc0222a.png',
  kairi: '/assets/aistudio/kairi_bf5175e8_1d62282e.png',
  kaya: '/assets/aistudio/kaya_b4d09790_5157321d.png',
  kuroe: '/assets/aistudio/kuroe_7e6fe273_c39fbb56.png',
  mio: '/assets/aistudio/mio_0563259d_0296f7e7.png',
  nana: '/assets/aistudio/nana_260fbb5f_777a3103.png',
  reika: '/assets/aistudio/reika_f5f7bdb0_93d1b1e4.png',
  renka: '/assets/aistudio/renka_fac7d0de_de0dd81f.png',
  rin: '/assets/aistudio/rin_64e99e29_58ecb9c2.png',
  sena: '/assets/aistudio/sena_35b457b9_d050fc60.png',
  shiori: '/assets/aistudio/shiori_e4802245_67536fd0.png',
  sora: '/assets/aistudio/sora_7c5a018b_b4031b0f.png',
  toma: '/assets/aistudio/toma_3d7b455b_7bc4d3b8.png',
  tsubaki: '/assets/aistudio/tsubaki_0c726d02_aa421a73.png',
  valkyrie: '/assets/aistudio/valkyrie_2fe09a17_e44e8c5c.png',
  yuki: '/assets/aistudio/yuki_e032107c_6f326225.png',
  akira: '/assets/aistudio/akira_0cd2e6cc_8f882693.png',
  nishikawa: '/assets/aistudio/nishikawa_7a0ed8a5.png',
  nc_nhan: '/assets/aistudio/NC.nhan_074ea12c.png',
  cn_nghiem: '/assets/aistudio/CN.Nghiem_4f90a472.png',
};

// Shared club gymnasium background map including Raiden for Nishikawa and Multiverse
export const CLUB_BACKGROUND_MAP: Readonly<Record<string, string>> = {
  hinatazaka: '/assets/aistudio/Hinatazaka_634a6485.png',
  kurogane: '/assets/aistudio/Kurogane_113e6f6b.png',
  midori: '/assets/aistudio/Midori_a543b2e0.png',
  aoba: '/assets/aistudio/Aoba_80e383e9.png',
  kaze: '/assets/aistudio/Kaze_82c0ab24.png',
  shirayuki: '/assets/aistudio/Shirayuki_c78e0f96.png',
  akatsuki: '/assets/aistudio/Akatsuki_83f4bc88.png',
  hoshizora: '/assets/aistudio/Hoshizora_684d4918.png',
  raiden: '/assets/aistudio/raiden_38a4ee33.png',
  multiverse: '/assets/aistudio/Thuduc_3ff72c69.png',
  thuduc: '/assets/aistudio/Thuduc_3ff72c69.png',
};

// Dedicated full-bleed S+/SS Gacha Splash Banner illustrations
export const GACHA_SPLASH_BANNER_MAP: Readonly<Record<string, string>> = {
  nishikawa: '/assets/aistudio/nishikawagacha_44f2f965.png',
  akira: '/assets/aistudio/akiragacha_f9f5dc0f.png',
  valkyrie: '/assets/aistudio/valkyriegacha_bbd182d2.png',
  celeste: '/assets/aistudio/celestegacha_c8446e2f.png',
  nc_nhan: '/assets/aistudio/NC.nhangacha_3300ddaf.png',
  cn_nghiem: '/assets/aistudio/CN.Nghiemgacha_2f7b52dc.png',
};

export const RARITY_BADGE_CLASS: Readonly<Record<CharacterRarity, string>> = {
  C: 'ui-rarity-c',
  B: 'ui-rarity-b',
  A: 'ui-rarity-a',
  S: 'ui-rarity-s',
  'S+': 'ui-rarity-s-plus',
  SS: 'ui-rarity-ss',
};

export const RARITY_TINT_CLASS: Readonly<Record<CharacterRarity, string>> = {
  C: 'ui-rarity-tint-c',
  B: 'ui-rarity-tint-b',
  A: 'ui-rarity-tint-a',
  S: 'ui-rarity-tint-s',
  'S+': 'ui-rarity-tint-s-plus',
  SS: 'ui-rarity-tint-ss',
};

export function resolveClubBackgroundSrc(clubIdOrName?: string | null): string {
  if (!clubIdOrName) return CLUB_BACKGROUND_MAP.hinatazaka;
  const key = clubIdOrName.toLowerCase();
  if (CLUB_BACKGROUND_MAP[key]) return CLUB_BACKGROUND_MAP[key];
  for (const [k, url] of Object.entries(CLUB_BACKGROUND_MAP)) {
    if (key.includes(k)) return url;
  }
  return CLUB_BACKGROUND_MAP.hinatazaka;
}
