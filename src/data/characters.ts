import type { CharacterAppearance, CharacterData } from '../game/types';

// Pure data-driven appearance definitions for all 24 named Spike Girls characters.
// Each character combines a 100% unique silhouette signature across hair style/length/bangs,
// eyebrow shape, eye shape/lashes, uniform top/sleeves/bottom/socks/shoes/kneePads, and accessories.

export const CHARACTER_APPEARANCES: readonly CharacterAppearance[] = [
  // === 1. HINATAZAKA HIGH (Original Starters) ===
  {
    id: 'hana',
    palette: {
      skin: '#FFE5D4',
      hairBase: '#F27D52',
      hairShade: '#C75834',
      hairLight: '#FFB997',
      eye: '#D95D39',
      accent: '#E85D4A',
    },
    hair: {
      style: 'bob',
      length: 'short',
      bangs: 'feathered',
    },
    eyes: {
      shape: 'bright_round',
      lashes: 'winged',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'v_neck',
      sleeves: 'short_cap',
      bottom: 'spandex_short',
      socks: 'crew',
      shoes: 'low_court',
      kneePads: 'compact',
      accessories: ['headband'],
    },
    number: 4,
  },
  {
    id: 'mio',
    palette: {
      skin: '#FFE8DB',
      hairBase: '#4D8EC9',
      hairShade: '#336596',
      hairLight: '#9AD0FF',
      eye: '#2D6DA3',
      accent: '#3D82C4',
    },
    hair: {
      style: 'ponytail',
      length: 'medium',
      ponytail: { side: 'side', volume: 1.05, curl: 0.2 },
      bangs: 'split_part',
    },
    eyes: {
      shape: 'gentle_droop',
      lashes: 'soft',
      eyebrows: 'soft_straight',
    },
    outfit: {
      top: 'collared_polo',
      sleeves: 'long_cuff',
      bottom: 'pleated_skort',
      socks: 'knee_high',
      shoes: 'low_court',
      kneePads: 'none',
      accessories: ['glasses'],
    },
    number: 2,
  },
  {
    id: 'rin',
    palette: {
      skin: '#FCE4D6',
      hairBase: '#51476B',
      hairShade: '#352E4A',
      hairLight: '#8B7EB0',
      eye: '#6B5699',
      accent: '#8B6CD9',
    },
    hair: {
      style: 'long_straight',
      length: 'extra_long',
      bangs: 'blunt_hime',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'long_sweep',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'raglan_cut',
      sleeves: 'raglan_mid',
      bottom: 'compression_mid',
      socks: 'ankle',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['hairpin'],
    },
    number: 7,
  },

  // === 2. KUROGANE ACADEMY (Main Rivals) ===
  {
    id: 'sora',
    palette: {
      skin: '#FFE6D6',
      hairBase: '#9E2B40',
      hairShade: '#6E192A',
      hairLight: '#DA6B80',
      eye: '#A62842',
      accent: '#D63858',
    },
    hair: {
      style: 'twintails',
      length: 'long',
      ponytail: { side: 'twin', volume: 1.25, curl: 0.45 },
      bangs: 'swept_side',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'bold',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'asym_slash',
      sleeves: 'sleeveless',
      bottom: 'pleated_skort',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['ribbon'],
    },
    number: 1,
  },
  {
    id: 'yuki',
    palette: {
      skin: '#FFF0E6',
      hairBase: '#697B9C',
      hairShade: '#475673',
      hairLight: '#A7B8D6',
      eye: '#3C5482',
      accent: '#7DA8F0',
    },
    hair: {
      style: 'side_braid',
      length: 'long',
      ponytail: { side: 'side', volume: 0.95 },
      bangs: 'curtain',
    },
    eyes: {
      shape: 'gentle_droop',
      lashes: 'long_sweep',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'zip_track',
      sleeves: 'long_cuff',
      bottom: 'track_short',
      socks: 'crew',
      shoes: 'low_court',
      kneePads: 'sleeve_guard',
      accessories: ['star_clip'],
    },
    number: 6,
  },
  {
    id: 'kaya',
    palette: {
      skin: '#F7DBC8',
      hairBase: '#2A3454',
      hairShade: '#1A2138',
      hairLight: '#5F6F9E',
      eye: '#8F2940',
      accent: '#B8334E',
    },
    hair: {
      style: 'high_bun',
      length: 'medium',
      ponytail: { side: 'bun', volume: 1.2 },
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'winged',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'crew_stripe',
      sleeves: 'sleeveless',
      bottom: 'compression_mid',
      socks: 'ankle',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['visor_band'],
    },
    number: 9,
  },

  // === 3. MIDORI WIND CLUB (Original Unlockables) ===
  {
    id: 'aoi',
    palette: {
      skin: '#FFE8DA',
      hairBase: '#2E9E76',
      hairShade: '#1D6B50',
      hairLight: '#7BE8BE',
      eye: '#1E7A58',
      accent: '#2E9E76',
    },
    hair: {
      style: 'ponytail',
      length: 'long',
      ponytail: { side: 'high', volume: 1.32, curl: 0.35 },
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'sparkle_wide',
      lashes: 'bold',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'asym_slash',
      sleeves: 'short_cap',
      bottom: 'track_short',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['visor_band'],
    },
    number: 11,
  },
  {
    id: 'nana',
    palette: {
      skin: '#FFE8D8',
      hairBase: '#E5A93B',
      hairShade: '#B57B1C',
      hairLight: '#FFE39C',
      eye: '#B87518',
      accent: '#E5A93B',
    },
    hair: {
      style: 'bob',
      length: 'medium',
      ponytail: { side: 'back', volume: 0.85, curl: 0.3 },
      bangs: 'curtain',
    },
    eyes: {
      shape: 'sparkle_wide',
      lashes: 'soft',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'crew_stripe',
      sleeves: 'raglan_mid',
      bottom: 'pleated_skort',
      socks: 'knee_high',
      shoes: 'low_court',
      kneePads: 'sleeve_guard',
      accessories: ['ribbon'],
    },
    number: 8,
  },
  {
    id: 'kuroe',
    palette: {
      skin: '#FCE5D8',
      hairBase: '#3A4A73',
      hairShade: '#222D4A',
      hairLight: '#859CD4',
      eye: '#3B5699',
      accent: '#4B67B0',
    },
    hair: {
      style: 'high_bun',
      length: 'long',
      ponytail: { side: 'high', volume: 1.15, curl: 0.15 },
      bangs: 'blunt_hime',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'long_sweep',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'collared_polo',
      sleeves: 'sleeveless',
      bottom: 'compression_mid',
      socks: 'crew',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['star_clip'],
    },
    number: 12,
  },

  // === 4. AOBA HIGH (Rising C-Tier Squad) ===
  {
    id: 'mei',
    palette: {
      skin: '#FFE7D6',
      hairBase: '#78B856',
      hairShade: '#4E8235',
      hairLight: '#B8ED98',
      eye: '#4B8A32',
      accent: '#4CC488',
    },
    hair: {
      style: 'pixie_short',
      length: 'short',
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'bright_round',
      lashes: 'soft',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'crew_stripe',
      sleeves: 'short_cap',
      bottom: 'spandex_short',
      socks: 'ankle',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['wristband'],
    },
    number: 3,
  },
  {
    id: 'haru',
    palette: {
      skin: '#FFEAD9',
      hairBase: '#D98C6C',
      hairShade: '#A65F43',
      hairLight: '#FFC2A8',
      eye: '#3C8C9E',
      accent: '#48B8D0',
    },
    hair: {
      style: 'bob',
      length: 'short',
      bangs: 'split_part',
    },
    eyes: {
      shape: 'gentle_droop',
      lashes: 'soft',
      eyebrows: 'soft_straight',
    },
    outfit: {
      top: 'zip_track',
      sleeves: 'short_cap',
      bottom: 'track_short',
      socks: 'crew',
      shoes: 'low_court',
      kneePads: 'padded_pro',
      accessories: ['hairpin'],
    },
    number: 5,
  },
  {
    id: 'toma',
    palette: {
      skin: '#F9DEC9',
      hairBase: '#3A5E52',
      hairShade: '#223B33',
      hairLight: '#6EA392',
      eye: '#2F6E59',
      accent: '#3A8F6B',
    },
    hair: {
      style: 'wolf_cut',
      length: 'medium',
      bangs: 'swept_side',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'winged',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'raglan_cut',
      sleeves: 'sleeveless',
      bottom: 'track_short',
      socks: 'crew',
      shoes: 'high_ankle',
      kneePads: 'sleeve_guard',
      accessories: ['headband'],
    },
    number: 10,
  },

  // === 5. KAZE SPORTS ACADEMY (High-Tempo B-Tier Squad) ===
  {
    id: 'kairi',
    palette: {
      skin: '#FFE6D5',
      hairBase: '#2796A8',
      hairShade: '#186370',
      hairLight: '#7CE3F2',
      eye: '#177587',
      accent: '#1FB6AA',
    },
    hair: {
      style: 'wolf_cut',
      length: 'short',
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'bold',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'asym_slash',
      sleeves: 'sleeveless',
      bottom: 'spandex_short',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['visor_band'],
    },
    number: 14,
  },
  {
    id: 'sena',
    palette: {
      skin: '#FFF0E4',
      hairBase: '#E07FA8',
      hairShade: '#A84E74',
      hairLight: '#FFBDDD',
      eye: '#B84B7A',
      accent: '#36C2CF',
    },
    hair: {
      style: 'double_bun',
      length: 'medium',
      ponytail: { side: 'twin', volume: 1.1 },
      bangs: 'feathered',
    },
    eyes: {
      shape: 'sparkle_wide',
      lashes: 'winged',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'v_neck',
      sleeves: 'short_cap',
      bottom: 'pleated_skort',
      socks: 'knee_high',
      shoes: 'low_court',
      kneePads: 'none',
      accessories: ['hair_bow'],
    },
    number: 15,
  },
  {
    id: 'reika',
    palette: {
      skin: '#FADFC9',
      hairBase: '#48607A',
      hairShade: '#2C3D52',
      hairLight: '#89A8C7',
      eye: '#2E6780',
      accent: '#2B8FA3',
    },
    hair: {
      style: 'ponytail',
      length: 'long',
      ponytail: { side: 'back', volume: 1.05, curl: 0.15 },
      bangs: 'curtain',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'long_sweep',
      eyebrows: 'soft_straight',
    },
    outfit: {
      top: 'zip_track',
      sleeves: 'raglan_mid',
      bottom: 'compression_mid',
      socks: 'crew',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['wristband'],
    },
    number: 16,
  },

  // === 6. SHIRAYUKI GIRLS (Technical & Precision Squad) ===
  {
    id: 'shiori',
    palette: {
      skin: '#FFF2EA',
      hairBase: '#9DB8E0',
      hairShade: '#6984AD',
      hairLight: '#D9EBFF',
      eye: '#4D72B0',
      accent: '#6EA8E8',
    },
    hair: {
      style: 'curly_waves',
      length: 'long',
      bangs: 'curtain',
    },
    eyes: {
      shape: 'gentle_droop',
      lashes: 'long_sweep',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'collared_polo',
      sleeves: 'short_cap',
      bottom: 'pleated_skort',
      socks: 'knee_high',
      shoes: 'low_court',
      kneePads: 'compact',
      accessories: ['hair_bow'],
    },
    number: 17,
  },
  {
    id: 'tsubaki',
    palette: {
      skin: '#FFEEE5',
      hairBase: '#6A5B8C',
      hairShade: '#443861',
      hairLight: '#AD9ED1',
      eye: '#59458C',
      accent: '#909CE8',
    },
    hair: {
      style: 'side_braid',
      length: 'extra_long',
      ponytail: { side: 'side', volume: 1.0 },
      bangs: 'blunt_hime',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'winged',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'v_neck',
      sleeves: 'long_cuff',
      bottom: 'track_short',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'sleeve_guard',
      accessories: ['choker_band'],
    },
    number: 18,
  },
  {
    id: 'fuyumi',
    palette: {
      skin: '#FFF1E8',
      hairBase: '#C8D8EC',
      hairShade: '#8FA6C2',
      hairLight: '#F2F8FF',
      eye: '#3C6BA8',
      accent: '#5A8AC4',
    },
    hair: {
      style: 'long_straight',
      length: 'long',
      bangs: 'split_part',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'soft',
      eyebrows: 'soft_straight',
    },
    outfit: {
      top: 'zip_track',
      sleeves: 'sleeveless',
      bottom: 'compression_mid',
      socks: 'ankle',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['star_clip'],
    },
    number: 19,
  },

  // === 7. AKATSUKI FIRE (Explosive Sunset Powerhouse) ===
  {
    id: 'kaede',
    palette: {
      skin: '#FCDDC7',
      hairBase: '#D64830',
      hairShade: '#962918',
      hairLight: '#FF9478',
      eye: '#C4381D',
      accent: '#F26430',
    },
    hair: {
      style: 'curly_waves',
      length: 'medium',
      bangs: 'swept_side',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'bold',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'asym_slash',
      sleeves: 'raglan_mid',
      bottom: 'spandex_short',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['choker_band'],
    },
    number: 20,
  },
  {
    id: 'hinata',
    palette: {
      skin: '#FFE6D1',
      hairBase: '#F09D38',
      hairShade: '#B86E18',
      hairLight: '#FFD58A',
      eye: '#C96D12',
      accent: '#F59342',
    },
    hair: {
      style: 'double_bun',
      length: 'short',
      ponytail: { side: 'twin', volume: 1.0 },
      bangs: 'feathered',
    },
    eyes: {
      shape: 'bright_round',
      lashes: 'winged',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'crew_stripe',
      sleeves: 'short_cap',
      bottom: 'track_short',
      socks: 'crew',
      shoes: 'low_court',
      kneePads: 'sleeve_guard',
      accessories: ['ribbon'],
    },
    number: 21,
  },
  {
    id: 'renka',
    palette: {
      skin: '#F5D3BA',
      hairBase: '#7D2832',
      hairShade: '#52151D',
      hairLight: '#BD5965',
      eye: '#A62936',
      accent: '#D94336',
    },
    hair: {
      style: 'pixie_short',
      length: 'medium',
      bangs: 'swept_side',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'bold',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'v_neck',
      sleeves: 'sleeveless',
      bottom: 'compression_mid',
      socks: 'ankle',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['wristband'],
    },
    number: 22,
  },

  // === 8. HOSHIZORA NATIONAL (Elite S+ Legends) ===
  {
    id: 'akira',
    palette: {
      skin: '#FFE9DC',
      hairBase: '#2F264A',
      hairShade: '#19132B',
      hairLight: '#7D68B8',
      eye: '#E03E6C',
      accent: '#FF4F7B',
    },
    hair: {
      style: 'wolf_cut',
      length: 'long',
      bangs: 'feathered',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'bold',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'asym_slash',
      sleeves: 'long_cuff',
      bottom: 'compression_mid',
      socks: 'striped_high',
      shoes: 'speed_runner',
      kneePads: 'compact',
      accessories: ['choker_band'],
    },
    number: 1,
  },
  {
    id: 'celeste',
    palette: {
      skin: '#FFF2EB',
      hairBase: '#EEDB98',
      hairShade: '#B89E54',
      hairLight: '#FFF8D6',
      eye: '#6854CC',
      accent: '#7F6BFF',
    },
    hair: {
      style: 'curly_waves',
      length: 'extra_long',
      bangs: 'split_part',
    },
    eyes: {
      shape: 'sparkle_wide',
      lashes: 'long_sweep',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'collared_polo',
      sleeves: 'raglan_mid',
      bottom: 'pleated_skort',
      socks: 'knee_high',
      shoes: 'low_court',
      kneePads: 'none',
      accessories: ['star_clip'],
    },
    number: 10,
  },
  {
    id: 'valkyrie',
    palette: {
      skin: '#FCE7DC',
      hairBase: '#3A468C',
      hairShade: '#202859',
      hairLight: '#8596E0',
      eye: '#D9A626',
      accent: '#4E5CE6',
    },
    hair: {
      style: 'double_bun',
      length: 'long',
      ponytail: { side: 'twin', volume: 1.25 },
      bangs: 'blunt_hime',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'winged',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'zip_track',
      sleeves: 'sleeveless',
      bottom: 'pleated_skort',
      socks: 'striped_high',
      shoes: 'high_ankle',
      kneePads: 'padded_pro',
      accessories: ['hair_bow'],
    },
    number: 99,
  },
  {
    id: 'nishikawa',
    bodyType: 'male',
    palette: {
      skin: '#F6D9BE',
      hairBase: '#EFA93A',
      hairShade: '#B9721B',
      hairLight: '#FFE28A',
      eye: '#D88D22',
      accent: '#E2BD6B',
    },
    hair: {
      style: 'pixie_short',
      length: 'short',
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'soft',
      eyebrows: 'thick_sport',
    },
    outfit: {
      top: 'v_neck',
      sleeves: 'sleeveless',
      bottom: 'track_short',
      socks: 'ankle',
      shoes: 'speed_runner',
      kneePads: 'none',
      accessories: [],
    },
    number: 13,
  },
  // === 9. MULTIVERSE PARADOX (SS Entities) ===
  {
    id: 'nc_nhan',
    bodyType: 'male',
    faceMask: 'white',
    palette: {
      skin: '#F5D6BE',
      hairBase: '#1F1B24',
      hairShade: '#120F17',
      hairLight: '#4A3F55',
      eye: '#C91D38',
      accent: '#E11D48',
    },
    hair: {
      style: 'pixie_short',
      length: 'short',
      bangs: 'spiky_sport',
    },
    eyes: {
      shape: 'cool_almond',
      lashes: 'soft',
      eyebrows: 'sharp_angled',
    },
    outfit: {
      top: 'raglan_cut',
      sleeves: 'sleeveless',
      bottom: 'track_short',
      socks: 'crew',
      shoes: 'speed_runner',
      kneePads: 'padded_pro',
      accessories: ['wristband'],
    },
    number: 36,
  },
  {
    id: 'cn_nghiem',
    bodyType: 'slim',
    faceMask: 'white',
    catEars: {
      baseColor: '#1A1A1F',
      innerColor: '#FF7EB6',
    },
    palette: {
      skin: '#FCE6DC',
      hairBase: '#1E1A24',
      hairShade: '#110E17',
      hairLight: '#FF7EB6',
      eye: '#E04D8B',
      accent: '#FF7EB6',
    },
    hair: {
      style: 'wolf_cut',
      length: 'short',
      bangs: 'split_part',
    },
    eyes: {
      shape: 'sharp_cat',
      lashes: 'winged',
      eyebrows: 'arched',
    },
    outfit: {
      top: 'crew_stripe',
      sleeves: 'long_cuff',
      bottom: 'track_short',
      socks: 'knee_high',
      shoes: 'high_ankle',
      kneePads: 'none',
      accessories: ['hairpin', 'choker_band'],
    },
    number: 67,
  },
];

export const APPEARANCE_BY_ID: Readonly<Record<string, CharacterAppearance>> = Object.fromEntries(
  CHARACTER_APPEARANCES.map((entry) => [entry.id, entry])
);

const DEFAULT_BANGS_BY_STYLE: Record<CharacterAppearance['hair']['style'], CharacterAppearance['hair']['bangs']> = {
  bob: 'feathered',
  ponytail: 'split_part',
  long_straight: 'blunt_hime',
  twintails: 'swept_side',
  side_braid: 'curtain',
  high_bun: 'spiky_sport',
  curly_waves: 'curtain',
  double_bun: 'feathered',
  pixie_short: 'spiky_sport',
  wolf_cut: 'swept_side',
};

/**
 * Resolves the unified appearance profile for any character (explicitly authored for all 24 named
 * characters, and deterministically derived from CharacterData for rival club roster members).
 */
export function resolveCharacterAppearance(data: CharacterData): CharacterAppearance {
  if (data.appearance) {
    return data.appearance;
  }
  const authored = APPEARANCE_BY_ID[data.id];
  if (authored) {
    return authored;
  }
  const isSetter = data.role === 'S';
  const isMb = data.role === 'MB';
  return {
    id: data.id,
    palette: {
      skin: data.skinBase,
      hairBase: data.hairBase,
      hairShade: data.hairShadow,
      hairLight: data.hairHighlight,
      eye: data.eyeColor,
      accent: data.jerseyAccent,
    },
    hair: {
      style: data.hairStyle,
      length:
        data.hairStyle === 'bob' || data.hairStyle === 'pixie_short'
          ? 'short'
          : data.hairStyle === 'long_straight'
            ? 'extra_long'
            : 'long',
      ponytail:
        data.hairStyle === 'ponytail'
          ? { side: 'high', volume: 1.05, curl: 0.2 }
          : data.hairStyle === 'twintails' || data.hairStyle === 'double_bun'
            ? { side: 'twin', volume: 1.15, curl: 0.35 }
            : data.hairStyle === 'high_bun'
              ? { side: 'bun', volume: 1.1 }
              : undefined,
      bangs: DEFAULT_BANGS_BY_STYLE[data.hairStyle],
    },
    eyes: {
      shape: isMb ? 'cool_almond' : isSetter ? 'gentle_droop' : 'bright_round',
      lashes: isMb ? 'long_sweep' : isSetter ? 'soft' : 'winged',
      eyebrows: isMb ? 'sharp_angled' : isSetter ? 'soft_straight' : 'arched',
    },
    outfit: {
      top: isMb ? 'raglan_cut' : isSetter ? 'collared_polo' : 'v_neck',
      sleeves: isMb ? 'sleeveless' : isSetter ? 'raglan_mid' : 'short_cap',
      bottom: isSetter ? 'pleated_skort' : isMb ? 'compression_mid' : 'spandex_short',
      socks: isSetter ? 'knee_high' : isMb ? 'ankle' : 'crew',
      shoes: isMb ? 'high_ankle' : 'low_court',
      kneePads: isMb ? 'padded_pro' : 'compact',
      accessories: [data.accessory],
    },
    number: data.jerseyNumber,
  };
}
