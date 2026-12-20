import { CHARACTER_KIT_BY_ID } from '../game/config/characters/registry.ts';
import type { CharacteristicCategory, CharacteristicSpec } from '../game/config/characters/types.ts';
import type { CharacterSkillData, PoseName, SkillId, SkillTriggerKind } from '../game/types';

// Data-driven Characteristic & VFX skill catalog for all 25 named characters in Skyline Spike.
// All gameplay metadata (name, summary, description, categoryBadge, passiveEntries) is derived
// directly from CHARACTER_KIT_BY_ID, while preserving visual VFX signatures (id, auraColor, accentColor, poseName).

interface SkillVisualMeta {
  id: SkillId;
  trigger: SkillTriggerKind;
  auraColor: string;
  accentColor: string;
  poseName: PoseName;
  passiveTitle?: string;
}

const CATEGORY_LABEL_VI: Record<CharacteristicCategory, string> = {
  passive: 'Nội tại',
  trigger: 'Kích hoạt',
  input_gauge: 'Tụ lực',
  stance: 'Thế đánh',
  visual: 'Hiệu ứng',
};

function getCharacteristicTagVi(spec: CharacteristicSpec): string {
  if (spec.primitive === 'rally_buff' && spec.params?.triggerMode === 'toggle') {
    return 'Kích hoạt';
  }
  if (spec.primitive === 'rally_buff' && spec.params?.triggerMode === 'consecutive_points') {
    return 'Nội tại';
  }
  if (spec.primitive === 'rally_buff' && spec.params?.triggerMode === 'trailing_comeback') {
    return 'Kích hoạt';
  }
  if (spec.category === 'trigger') {
    return 'Nội tại';
  }
  return CATEGORY_LABEL_VI[spec.category];
}

function buildSkillFromKit(characterId: string, visual: SkillVisualMeta): CharacterSkillData {
  const kit = CHARACTER_KIT_BY_ID[characterId];
  const primary = kit?.characteristics[0];
  const primaryBadge = primary
    ? primary.primitive === 'rally_buff' && primary.params?.triggerMode === 'toggle'
      ? 'Kích hoạt'
      : CATEGORY_LABEL_VI[primary.category]
    : 'Nội tại';

  return {
    id: visual.id,
    name: primary?.name ?? kit?.displayName ?? characterId,
    trigger: visual.trigger,
    summary: primary?.summary ?? '',
    description: primary?.description ?? '',
    cooldownSec: 0,
    durationSec: 0,
    staminaCost: 0,
    auraColor: visual.auraColor,
    accentColor: visual.accentColor,
    poseName: visual.poseName,
    isPassive: true,
    categoryBadge: primaryBadge,
    passiveTitle: visual.passiveTitle ?? primary?.name ?? 'Đặc tính',
    passiveEntries: (kit?.characteristics ?? []).map((spec) => ({
      title: spec.name,
      tag: getCharacteristicTagVi(spec),
      description: spec.description,
    })),
  };
}

const SKILL_VISUAL_META_BY_ID: Readonly<Record<string, SkillVisualMeta>> = {
  // === HINATAZAKA HIGH ===
  hana: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#FF5C47',
    accentColor: '#FFD447',
    poseName: 'skill_impact',
  },
  mio: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#4DA6FF',
    accentColor: '#A6F4FF',
    poseName: 'skill_tempo',
  },
  rin: {
    id: 'shadow_wall',
    trigger: 'block',
    auraColor: '#8B6CD9',
    accentColor: '#D6C2FF',
    poseName: 'skill_wall',
  },

  // === KUROGANE ACADEMY ===
  sora: {
    id: 'scarlet_meteor',
    trigger: 'spike',
    auraColor: '#D63858',
    accentColor: '#FF9EAB',
    poseName: 'skill_impact',
  },
  yuki: {
    id: 'frost_orchestrator',
    trigger: 'set',
    auraColor: '#7DA8F0',
    accentColor: '#DCEEFF',
    poseName: 'skill_tempo',
  },
  kaya: {
    id: 'iron_aegis',
    trigger: 'block',
    auraColor: '#4B67B0',
    accentColor: '#A8C5FF',
    poseName: 'skill_wall',
  },

  // === MIDORI WIND CLUB ===
  aoi: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#2E9E76',
    accentColor: '#9CF5D1',
    poseName: 'skill_impact',
  },
  nana: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#E5A93B',
    accentColor: '#FFF0B3',
    poseName: 'skill_tempo',
  },
  kuroe: {
    id: 'shadow_wall',
    trigger: 'block',
    auraColor: '#4B67B0',
    accentColor: '#B8D4FF',
    poseName: 'skill_wall',
  },

  // === AOBA HIGH ===
  mei: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#4CC488',
    accentColor: '#B8FFD9',
    poseName: 'skill_impact',
  },
  haru: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#48B8D0',
    accentColor: '#C4F5FF',
    poseName: 'skill_tempo',
  },
  toma: {
    id: 'iron_aegis',
    trigger: 'block',
    auraColor: '#3A8F6B',
    accentColor: '#A2F0C9',
    poseName: 'skill_wall',
  },

  // === KAZE SPORTS ACADEMY ===
  kairi: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#1FB6AA',
    accentColor: '#99FFF6',
    poseName: 'skill_impact',
  },
  sena: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#36C2CF',
    accentColor: '#C2FCFF',
    poseName: 'skill_tempo',
  },
  reika: {
    id: 'shadow_wall',
    trigger: 'block',
    auraColor: '#2B8FA3',
    accentColor: '#9CE9F7',
    poseName: 'skill_wall',
  },

  // === SHIRAYUKI GIRLS ===
  shiori: {
    id: 'scarlet_meteor',
    trigger: 'spike',
    auraColor: '#6EA8E8',
    accentColor: '#E3F3FF',
    poseName: 'skill_impact',
  },
  tsubaki: {
    id: 'frost_orchestrator',
    trigger: 'set',
    auraColor: '#909CE8',
    accentColor: '#E5E8FF',
    poseName: 'skill_tempo',
  },
  fuyumi: {
    id: 'iron_aegis',
    trigger: 'block',
    auraColor: '#5A8AC4',
    accentColor: '#D4ECFF',
    poseName: 'skill_wall',
  },

  // === AKATSUKI FIRE ===
  kaede: {
    id: 'scarlet_meteor',
    trigger: 'spike',
    auraColor: '#F26430',
    accentColor: '#FFE066',
    poseName: 'skill_impact',
  },
  hinata: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#F59342',
    accentColor: '#FFE6A8',
    poseName: 'skill_tempo',
  },
  renka: {
    id: 'iron_aegis',
    trigger: 'block',
    auraColor: '#D94336',
    accentColor: '#FFB37B',
    poseName: 'skill_wall',
  },

  // === HOSHIZORA NATIONAL ===
  akira: {
    id: 'scarlet_meteor',
    trigger: 'spike',
    auraColor: '#FF4F7B',
    accentColor: '#FFE885',
    poseName: 'skill_impact',
  },
  celeste: {
    id: 'frost_orchestrator',
    trigger: 'set',
    auraColor: '#7F6BFF',
    accentColor: '#FFEFA8',
    poseName: 'skill_tempo',
  },
  valkyrie: {
    id: 'shadow_wall',
    trigger: 'block',
    auraColor: '#4E5CE6',
    accentColor: '#FFE27A',
    poseName: 'skill_wall',
  },

  // === RAIDEN THUNDER ACE ===
  nishikawa: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#FFE135',
    accentColor: '#FFFFFF',
    poseName: 'skill_impact',
    passiveTitle: 'Energize',
  },

  // === MULTIVERSE PARADOX DUO (SS) ===
  nc_nhan: {
    id: 'crimson_impact',
    trigger: 'spike',
    auraColor: '#E11D48',
    accentColor: '#18181F',
    poseName: 'skill_impact',
    passiveTitle: 'Phantom Gust',
  },
  cn_nghiem: {
    id: 'blue_tempo',
    trigger: 'set',
    auraColor: '#FF7EB6',
    accentColor: '#FFFFFF',
    poseName: 'skill_tempo',
    passiveTitle: 'Multiverse Tempo',
  },
};

export const CHARACTER_SKILLS_BY_ID: Readonly<Record<string, CharacterSkillData>> = Object.fromEntries(
  Object.entries(SKILL_VISUAL_META_BY_ID).map(([charId, visual]) => [
    charId,
    buildSkillFromKit(charId, visual),
  ])
);
