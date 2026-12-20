// Bespoke 2-mass The Spike Cross Lineless visual profiles for all 27 playable characters,
// synced directly from each school spec's co-located PNG-verified `profile`.
// Also centralizes court-matched Rim Light colors and elevation-scaled Contact Shadow math.

import { AKATSUKI_LINELESS_SPECS } from './lineless/schools/akatsuki';
import { AOBA_LINELESS_SPECS } from './lineless/schools/aoba';
import { HINATAZAKA_LINELESS_SPECS } from './lineless/schools/hinatazaka';
import { HOSHIZORA_LINELESS_SPECS } from './lineless/schools/hoshizora';
import { KAZE_LINELESS_SPECS } from './lineless/schools/kaze';
import { KUROGANE_LINELESS_SPECS } from './lineless/schools/kurogane';
import { MIDORI_LINELESS_SPECS } from './lineless/schools/midori';
import { RAIDEN_MULTIVERSE_LINELESS_SPECS } from './lineless/schools/raidenMultiverse';
import { SHIRAYUKI_LINELESS_SPECS } from './lineless/schools/shirayuki';
import type { CharacterAppearance, CharacterData } from './types';

export type LinelessBangsKind =
  | 'feathered'
  | 'split_part'
  | 'blunt_hime'
  | 'swept_side'
  | 'curtain'
  | 'spiky_sport'
  | 'spiky_male';

export type LinelessBackHairKind =
  | 'bob'
  | 'ponytail_high'
  | 'ponytail_low'
  | 'long_straight'
  | 'twintails'
  | 'side_braid'
  | 'high_bun'
  | 'pixie'
  | 'spiky_male';

export type LinelessAccessoryKind =
  | 'none'
  | 'headband'
  | 'ribbon'
  | 'hair_bow'
  | 'glasses'
  | 'hairpin'
  | 'star_clip'
  | 'visor_band'
  | 'cat_ears'
  | 'face_mask';

export interface LinelessCharacterProfile {
  readonly id: string;
  readonly hairBase: string;
  readonly hairShade: string;
  readonly hairLight: string;
  readonly bangsKind: LinelessBangsKind;
  readonly sideLockLen: number;
  readonly backHairKind: LinelessBackHairKind;
  readonly backHairLen: number;
  readonly volume: number;
  readonly accessory: LinelessAccessoryKind;
  readonly accessoryColor: string;
  readonly isMale: boolean;
}

export const LINELESS_CHARACTER_PROFILES: Readonly<Record<string, LinelessCharacterProfile>> = {
  hana: HINATAZAKA_LINELESS_SPECS.hana.profile,
  mio: HINATAZAKA_LINELESS_SPECS.mio.profile,
  rin: HINATAZAKA_LINELESS_SPECS.rin.profile,
  sora: KUROGANE_LINELESS_SPECS.sora.profile,
  yuki: KUROGANE_LINELESS_SPECS.yuki.profile,
  kaya: KUROGANE_LINELESS_SPECS.kaya.profile,
  aoi: MIDORI_LINELESS_SPECS.aoi.profile,
  nana: MIDORI_LINELESS_SPECS.nana.profile,
  kuroe: MIDORI_LINELESS_SPECS.kuroe.profile,
  mei: AOBA_LINELESS_SPECS.mei.profile,
  haru: AOBA_LINELESS_SPECS.haru.profile,
  toma: AOBA_LINELESS_SPECS.toma.profile,
  kairi: KAZE_LINELESS_SPECS.kairi.profile,
  sena: KAZE_LINELESS_SPECS.sena.profile,
  reika: KAZE_LINELESS_SPECS.reika.profile,
  shiori: SHIRAYUKI_LINELESS_SPECS.shiori.profile,
  tsubaki: SHIRAYUKI_LINELESS_SPECS.tsubaki.profile,
  fuyumi: SHIRAYUKI_LINELESS_SPECS.fuyumi.profile,
  kaede: AKATSUKI_LINELESS_SPECS.kaede.profile,
  hinata: AKATSUKI_LINELESS_SPECS.hinata.profile,
  renka: AKATSUKI_LINELESS_SPECS.renka.profile,
  akira: HOSHIZORA_LINELESS_SPECS.akira.profile,
  celeste: HOSHIZORA_LINELESS_SPECS.celeste.profile,
  valkyrie: HOSHIZORA_LINELESS_SPECS.valkyrie.profile,
  nishikawa: RAIDEN_MULTIVERSE_LINELESS_SPECS.nishikawa.profile,
  nc_nhan: RAIDEN_MULTIVERSE_LINELESS_SPECS.nc_nhan.profile,
  cn_nghiem: RAIDEN_MULTIVERSE_LINELESS_SPECS.cn_nghiem.profile,
};

export function resolveLinelessProfile(
  data: CharacterData,
  app: CharacterAppearance
): LinelessCharacterProfile {
  const preset = LINELESS_CHARACTER_PROFILES[data.id];
  if (preset) return preset;
  const isMale = app.bodyType === 'male';
  return {
    id: data.id,
    hairBase: app.palette.hairBase || data.hairBase || '#44426E',
    hairShade: app.palette.hairShade || data.hairShadow || '#252342',
    hairLight: app.palette.hairLight || data.hairHighlight || '#9BA8D0',
    bangsKind: isMale ? 'spiky_male' : 'feathered',
    sideLockLen: isMale ? 10 : 15,
    backHairKind: isMale ? 'spiky_male' : 'bob',
    backHairLen: isMale ? 12 : 20,
    volume: 1.05,
    accessory: 'none',
    accessoryColor: data.accessoryColor || data.jerseyAccent,
    isMale,
  };
}

/**
 * Maps each court theme / court skin ID to a tailored Rim Light tint so Lineless characters
 * blend naturally into the arena's sunlight, sunset, ice, or stadium LEDs.
 */
export function getCourtRimLightColor(courtThemeId?: string | null): string {
  const id = (courtThemeId ?? '').toLowerCase();
  if (id.includes('akatsuki')) return '#FF8E53'; // Deep sunset crimson-amber
  if (id.includes('hinatazaka')) return '#FFC57A'; // Warm golden afternoon sun
  if (id.includes('shirayuki')) return '#A8EAFF'; // Crisp icy snow-gym cyan
  if (id.includes('kurogane')) return '#94BFFF'; // Cool steel stadium spotlight
  if (id.includes('hoshizora')) return '#C4B5FD'; // Starlight lavender-indigo
  if (id.includes('kaze')) return '#B5F2E0'; // Breezy teal coastal skylight
  if (id.includes('midori')) return '#D9F7BE'; // Fresh leafy daylight green-cream
  if (id.includes('aoba')) return '#FFF2C6'; // Bright classic sunlit wood gym
  return '#FFF0C8';
}

/**
 * Computes elevation-scaled ground contact shadow parameters:
 * smoothly shrinks radius & fades opacity as the player jumps 3.5–4m off the court floor.
 */
export function computeContactShadowParams(elevationPx: number): {
  radiusScale: number;
  alpha: number;
} {
  const elev = Math.max(0, Number.isFinite(elevationPx) ? elevationPx : 0);
  const radiusScale = Math.max(0.32, 1 - elev / 340);
  const alpha = Math.max(0.2, 1 - elev / 310);
  return { radiusScale, alpha };
}
