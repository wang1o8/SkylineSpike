// Tiered VFX Data Registry, Skill Namespace ('pool_*' vs 'exc_*'), Exclusive Trails,
// 27-Character VFX Profiles, Dev Auto-Audit, and Legacy SkillVfxSignature Adapter.

import type { SkillId, VfxParticleShape } from './types';
import {
  RANK_VFX_POLICY,
  VFX_MATERIALS,
  type CharacterRank,
  type LegacySkillVfxMaterial,
  type VfxMaterialId,
} from './vfx/vfxMaterials';

export type SkillVfxMaterial = LegacySkillVfxMaterial;

// ============================================================================
// 1. TWO-TIER SKILL NAMESPACE ('pool_*' FOR C/B/A/S vs 'exc_*' FOR S+/SS)
// ============================================================================

export type SharedPoolVfxSkillId =
  | 'pool_spike_drive'
  | 'pool_spike_cut'
  | 'pool_spike_meteor'
  | 'pool_spike_quick'
  | 'pool_serve_power'
  | 'pool_serve_float'
  | 'pool_set_tempo'
  | 'pool_set_orbit'
  | 'pool_set_rescue'
  | 'pool_block_wall'
  | 'pool_block_cushion'
  | 'pool_block_shroud'
  | 'pool_feint_drop'
  | 'pool_buff_rally'
  | 'pool_step_dash';

export type ExclusiveVfxSkillId =
  // Nishikawa (S+)
  | 'exc_nishikawa_thunder_spike'
  | 'exc_nishikawa_energize'
  | 'exc_nishikawa_double_spike'
  // Akira (S+)
  | 'exc_akira_supernova_break'
  | 'exc_akira_eclipse_feint'
  | 'exc_akira_starburst_swing'
  // Celeste (S+)
  | 'exc_celeste_symphony_stance'
  | 'exc_celeste_skyball'
  | 'exc_celeste_celestial_orbit'
  // Valkyrie (S+)
  | 'exc_valkyrie_aegis_polaris'
  | 'exc_valkyrie_starlight_crush'
  | 'exc_valkyrie_north_star'
  // NC_Nhan (SS)
  | 'exc_nc_nhan_crimson_execution'
  | 'exc_nc_nhan_phantom_gust'
  | 'exc_nc_nhan_red_overdrive'
  // CN_Nghiem (SS)
  | 'exc_cn_nghiem_multiverse_tempo'
  | 'exc_cn_nghiem_sweet_spot'
  | 'exc_cn_nghiem_kitten_dump'
  | 'exc_cn_nghiem_chaos_float';

export type VfxSkillId = SharedPoolVfxSkillId | ExclusiveVfxSkillId;

// ============================================================================
// 2. EXCLUSIVE TRAIL SCHEMA (5 ARCHETYPES × 6 TRIGGERS, 8 NAMED TRAILS)
// ============================================================================

export type ExclusiveTrailId =
  | 'crimson_afterimage'
  | 'neon_ribbon'
  | 'zap_zap'
  | 'starlight'
  | 'astral_celestial'
  | 'astral_polaris'
  | 'meteor_trail'
  | 'crimson_impact_trail';

export type ExclusiveTrailArchetype =
  | 'trail_afterimage_ghost'
  | 'trail_ribbon_layered'
  | 'trail_particle_wake'
  | 'trail_lightning_chain'
  | 'trail_distortion_wake';

export type ExclusiveTrailTrigger =
  | 'serve_toss'
  | 'spike'
  | 'set'
  | 'dash'
  | 'feint'
  | 'block';

export interface ExclusiveTrailConfig {
  id: ExclusiveTrailId;
  archetypes: readonly ExclusiveTrailArchetype[];
  triggers: readonly ExclusiveTrailTrigger[];
  primaryColor?: string;
  secondaryColor?: string;
  coreColor?: string;
}

export const EXCLUSIVE_TRAIL_REGISTRY: Readonly<Record<ExclusiveTrailId, ExclusiveTrailConfig>> = {
  crimson_afterimage: {
    id: 'crimson_afterimage',
    archetypes: [
      'trail_afterimage_ghost',
      'trail_ribbon_layered',
      'trail_distortion_wake',
    ],
    triggers: ['dash', 'spike', 'serve_toss', 'feint'],
  },
  neon_ribbon: {
    id: 'neon_ribbon',
    archetypes: [
      'trail_ribbon_layered',
      'trail_distortion_wake',
      'trail_particle_wake',
    ],
    triggers: ['set', 'serve_toss', 'feint'],
  },
  zap_zap: {
    id: 'zap_zap',
    archetypes: ['trail_lightning_chain', 'trail_particle_wake'],
    triggers: ['serve_toss', 'spike', 'feint'],
  },
  starlight: {
    id: 'starlight',
    archetypes: ['trail_ribbon_layered', 'trail_particle_wake'],
    triggers: ['serve_toss', 'spike', 'feint'],
  },
  astral_celestial: {
    id: 'astral_celestial',
    archetypes: ['trail_ribbon_layered', 'trail_particle_wake'],
    triggers: ['set', 'serve_toss'],
  },
  astral_polaris: {
    id: 'astral_polaris',
    archetypes: ['trail_afterimage_ghost', 'trail_particle_wake'],
    triggers: ['block', 'spike'],
  },
  meteor_trail: {
    id: 'meteor_trail',
    archetypes: ['trail_ribbon_layered', 'trail_particle_wake'],
    triggers: ['spike', 'serve_toss'],
  },
  crimson_impact_trail: {
    id: 'crimson_impact_trail',
    archetypes: ['trail_ribbon_layered', 'trail_particle_wake'],
    triggers: ['spike'],
  },
};

// ============================================================================
// 3. CHARACTER VFX PROFILE SCHEMA & 27-CHARACTER REGISTRY
// ============================================================================

export type VfxMotionPattern =
  | 'radial_burst'
  | 'cone_directional'
  | 'vortex_inward'
  | 'rising_pillars'
  | 'horizontal_curtain'
  | 'crisscross_slash'
  | 'linear_burst'
  | 'implode_explode'
  | 'helical_vortex'
  | 'orbital_tempo'
  | 'phalanx_barrier'
  | 'meteor_descent'
  | 'thunder_strike'
  | 'eclipse_execution'
  | 'multiverse_cascade';

export type VfxAccentGeometry =
  | 'none'
  | 'hex_shield'
  | 'constellation_links'
  | 'music_rings'
  | 'frost_shatter'
  | 'feather_gust'
  | 'smear_arc'
  | 'simple_ring'
  | 'v_slash'
  | 'cross_arc'
  | 'hex_plate'
  | 'constellation_star'
  | 'jagged_bolt'
  | 'solar_crown'
  | 'prism_shard';

export type VfxAftermathDecal =
  | 'none'
  | 'dust_scuff'
  | 'scorch_ring'
  | 'frost_rime'
  | 'crater_crack'
  | 'starlight_sigil'
  | 'thunder_brand'
  | 'crimson_rift'
  | 'prism_fracture';

export interface CharacterVfxShapes {
  chargePrimary: VfxParticleShape;
  chargeSecondary: VfxParticleShape;
  impactPrimary: VfxParticleShape;
  impactSecondary: VfxParticleShape;
  flightMote: VfxParticleShape;
  flightMoteIntervalSec: number;
}

export interface CharacterVfxChoreography {
  motionPattern: VfxMotionPattern;
  accentGeometry: VfxAccentGeometry;
  aftermathDecal: VfxAftermathDecal;
}

export interface CharacterVfxCameraConfig {
  shake: number;
  dimStrength: number;
  zoomBoost: number;
  slowMoDurationMult: number;
  impactSnapScale: number;
  hitStopSec: number;
}

export interface CharacterVfxColorOverride {
  primaryColor?: string;
  secondaryColor?: string;
  coreColor?: string;
  deepColor?: string;
}

export interface CharacterVfxProfile {
  characterId: string;
  legacyKey: string;
  legacySkillId: SkillId;
  skillName: string;
  rank: CharacterRank;
  materialId: VfxMaterialId;
  primarySkillId: VfxSkillId;
  subSkillIds?: readonly VfxSkillId[];
  shapes: CharacterVfxShapes;
  choreography: CharacterVfxChoreography;
  exclusiveTrail?: ExclusiveTrailConfig;
  colorOverride?: CharacterVfxColorOverride;
  ribbonWidthMult: number;
  afterimageCount: number;
  camera: CharacterVfxCameraConfig;
}

export const CHARACTER_VFX_PROFILES: Readonly<Record<string, CharacterVfxProfile>> = {
  // ==========================================================================
  // RANK C (3 Characters: mei, haru, toma — Group 'mono', 0 dim/zoom/slowMo/afterimage, NO colorOverride)
  // ==========================================================================
  mei: {
    characterId: 'mei',
    legacyKey: 'mei_sprout_drive',
    legacySkillId: 'crimson_impact',
    skillName: 'Sprout Drive',
    rank: 'C',
    materialId: 'mono_white',
    primarySkillId: 'pool_spike_drive',
    subSkillIds: ['pool_step_dash'],
    shapes: {
      chargePrimary: 'wind_ribbon',
      chargeSecondary: 'spark',
      impactPrimary: 'slash',
      impactSecondary: 'wind_ribbon',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.056,
    },
    choreography: {
      motionPattern: 'linear_burst',
      accentGeometry: 'simple_ring',
      aftermathDecal: 'none',
    },
    ribbonWidthMult: 0.95,
    afterimageCount: 0,
    camera: {
      shake: 0.12,
      dimStrength: 0,
      zoomBoost: 0,
      slowMoDurationMult: 0,
      impactSnapScale: 1.0,
      hitStopSec: 0.04,
    },
  },
  haru: {
    characterId: 'haru',
    legacyKey: 'haru_clear_breeze_set',
    legacySkillId: 'blue_tempo',
    skillName: 'Clear Breeze Set',
    rank: 'C',
    materialId: 'mono_ash',
    primarySkillId: 'pool_set_tempo',
    subSkillIds: ['pool_set_rescue'],
    shapes: {
      chargePrimary: 'arc',
      chargeSecondary: 'wind_ribbon',
      impactPrimary: 'ring',
      impactSecondary: 'arc',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.06,
    },
    choreography: {
      motionPattern: 'orbital_tempo',
      accentGeometry: 'simple_ring',
      aftermathDecal: 'none',
    },
    ribbonWidthMult: 0.92,
    afterimageCount: 0,
    camera: {
      shake: 0.08,
      dimStrength: 0,
      zoomBoost: 0,
      slowMoDurationMult: 0,
      impactSnapScale: 0.95,
      hitStopSec: 0.03,
    },
  },
  toma: {
    characterId: 'toma',
    legacyKey: 'toma_cedar_guard',
    legacySkillId: 'iron_aegis',
    skillName: 'Cedar Guard',
    rank: 'C',
    materialId: 'mono_obsidian',
    primarySkillId: 'pool_block_wall',
    subSkillIds: ['pool_block_cushion'],
    shapes: {
      chargePrimary: 'plate',
      chargeSecondary: 'dust',
      impactPrimary: 'plate',
      impactSecondary: 'shockwave',
      flightMote: 'spark',
      flightMoteIntervalSec: 0.058,
    },
    choreography: {
      motionPattern: 'phalanx_barrier',
      accentGeometry: 'hex_plate',
      aftermathDecal: 'none',
    },
    ribbonWidthMult: 0.95,
    afterimageCount: 0,
    camera: {
      shake: 0.14,
      dimStrength: 0,
      zoomBoost: 0,
      slowMoDurationMult: 0,
      impactSnapScale: 1.0,
      hitStopSec: 0.045,
    },
  },

  // ==========================================================================
  // RANK B (4 Characters: kairi, sena, reika, tsubaki — Group 'grad', maxAfterimage <= 2, NO colorOverride)
  // ==========================================================================
  kairi: {
    characterId: 'kairi',
    legacyKey: 'kairi_zephyr_flash',
    legacySkillId: 'crimson_impact',
    skillName: 'Zephyr Flash',
    rank: 'B',
    materialId: 'grad_emerald',
    primarySkillId: 'pool_spike_quick',
    subSkillIds: ['pool_step_dash'],
    shapes: {
      chargePrimary: 'lightning',
      chargeSecondary: 'wind_ribbon',
      impactPrimary: 'slash',
      impactSecondary: 'lightning',
      flightMote: 'streak',
      flightMoteIntervalSec: 0.046,
    },
    choreography: {
      motionPattern: 'linear_burst',
      accentGeometry: 'v_slash',
      aftermathDecal: 'dust_scuff',
    },
    ribbonWidthMult: 1.08,
    afterimageCount: 2,
    camera: {
      shake: 0.24,
      dimStrength: 0.16,
      zoomBoost: 0.028,
      slowMoDurationMult: 0.85,
      impactSnapScale: 1.06,
      hitStopSec: 0.055,
    },
  },
  sena: {
    characterId: 'sena',
    legacyKey: 'sena_tailwind_rhythm',
    legacySkillId: 'blue_tempo',
    skillName: 'Tailwind Rhythm',
    rank: 'B',
    materialId: 'grad_cyan',
    primarySkillId: 'pool_set_tempo',
    subSkillIds: ['pool_buff_rally'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'wind_ribbon',
      impactPrimary: 'ring',
      impactSecondary: 'star',
      flightMote: 'star',
      flightMoteIntervalSec: 0.052,
    },
    choreography: {
      motionPattern: 'orbital_tempo',
      accentGeometry: 'cross_arc',
      aftermathDecal: 'none',
    },
    ribbonWidthMult: 1.04,
    afterimageCount: 2,
    camera: {
      shake: 0.18,
      dimStrength: 0.16,
      zoomBoost: 0.022,
      slowMoDurationMult: 0.78,
      impactSnapScale: 0.92,
      hitStopSec: 0.048,
    },
  },
  reika: {
    characterId: 'reika',
    legacyKey: 'reika_gale_veil',
    legacySkillId: 'shadow_wall',
    skillName: 'Gale Veil',
    rank: 'B',
    materialId: 'grad_cobalt',
    primarySkillId: 'pool_block_shroud',
    subSkillIds: ['pool_block_cushion'],
    shapes: {
      chargePrimary: 'wind_ribbon',
      chargeSecondary: 'plate',
      impactPrimary: 'plate',
      impactSecondary: 'arc',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.05,
    },
    choreography: {
      motionPattern: 'phalanx_barrier',
      accentGeometry: 'hex_plate',
      aftermathDecal: 'dust_scuff',
    },
    ribbonWidthMult: 1.06,
    afterimageCount: 2,
    camera: {
      shake: 0.22,
      dimStrength: 0.18,
      zoomBoost: 0.03,
      slowMoDurationMult: 0.88,
      impactSnapScale: 1.04,
      hitStopSec: 0.055,
    },
  },
  tsubaki: {
    characterId: 'tsubaki',
    legacyKey: 'tsubaki_snowdrop_tempo',
    legacySkillId: 'frost_orchestrator',
    skillName: 'Snowdrop Tempo',
    rank: 'B',
    materialId: 'grad_violet',
    primarySkillId: 'pool_set_orbit',
    subSkillIds: ['pool_serve_float'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'ring',
      impactPrimary: 'star',
      impactSecondary: 'spark',
      flightMote: 'star',
      flightMoteIntervalSec: 0.05,
    },
    choreography: {
      motionPattern: 'orbital_tempo',
      accentGeometry: 'cross_arc',
      aftermathDecal: 'none',
    },
    ribbonWidthMult: 1.05,
    afterimageCount: 2,
    camera: {
      shake: 0.18,
      dimStrength: 0.17,
      zoomBoost: 0.024,
      slowMoDurationMult: 0.82,
      impactSnapScale: 0.94,
      hitStopSec: 0.05,
    },
  },

  // ==========================================================================
  // RANK A (7 Characters: hana, mio, rin, shiori, fuyumi, hinata, renka — Group 'pool_combat', maxAfterimage <= 3)
  // ==========================================================================
  hana: {
    characterId: 'hana',
    legacyKey: 'hana_crimson_impact',
    legacySkillId: 'crimson_impact',
    skillName: 'Crimson Impact',
    rank: 'A',
    materialId: 'fire_ember',
    primarySkillId: 'pool_spike_drive',
    subSkillIds: ['pool_serve_power'],
    shapes: {
      chargePrimary: 'flame',
      chargeSecondary: 'spark',
      impactPrimary: 'flame',
      impactSecondary: 'slash',
      flightMote: 'flame',
      flightMoteIntervalSec: 0.045,
    },
    choreography: {
      motionPattern: 'cone_directional',
      accentGeometry: 'feather_gust',
      aftermathDecal: 'scorch_ring',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.crimson_impact_trail,
    colorOverride: {
      primaryColor: '#E34C48',
      secondaryColor: '#F79848',
      coreColor: '#FFF8E0',
      deepColor: '#6E1E1D',
    },
    ribbonWidthMult: 1.2,
    afterimageCount: 3,
    camera: {
      shake: 0.42,
      dimStrength: 0.25,
      zoomBoost: 0.048,
      slowMoDurationMult: 1.12,
      impactSnapScale: 1.15,
      hitStopSec: 0.075,
    },
  },
  mio: {
    characterId: 'mio',
    legacyKey: 'mio_blue_tempo',
    legacySkillId: 'blue_tempo',
    skillName: 'Blue Tempo',
    rank: 'A',
    materialId: 'wind_gale',
    primarySkillId: 'pool_set_tempo',
    subSkillIds: ['pool_set_orbit'],
    shapes: {
      chargePrimary: 'wind_ribbon',
      chargeSecondary: 'arc',
      impactPrimary: 'wind_ribbon',
      impactSecondary: 'ring',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.055,
    },
    choreography: {
      motionPattern: 'radial_burst',
      accentGeometry: 'music_rings',
      aftermathDecal: 'none',
    },
    colorOverride: {
      primaryColor: '#48AFC4',
      secondaryColor: '#BDEFF2',
      coreColor: '#FFF8E0',
      deepColor: '#215E6B',
    },
    ribbonWidthMult: 1.06,
    afterimageCount: 3,
    camera: {
      shake: 0.24,
      dimStrength: 0.2,
      zoomBoost: 0.024,
      slowMoDurationMult: 0.78,
      impactSnapScale: 0.92,
      hitStopSec: 0.055,
    },
  },
  rin: {
    characterId: 'rin',
    legacyKey: 'rin_shadow_wall',
    legacySkillId: 'shadow_wall',
    skillName: 'Shadow Wall',
    rank: 'A',
    materialId: 'shadow_mist',
    primarySkillId: 'pool_block_wall',
    subSkillIds: ['pool_block_shroud'],
    shapes: {
      chargePrimary: 'plate',
      chargeSecondary: 'wind_ribbon',
      impactPrimary: 'plate',
      impactSecondary: 'slash',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.052,
    },
    choreography: {
      motionPattern: 'horizontal_curtain',
      accentGeometry: 'feather_gust',
      aftermathDecal: 'dust_scuff',
    },
    ribbonWidthMult: 1.15,
    afterimageCount: 3,
    camera: {
      shake: 0.36,
      dimStrength: 0.28,
      zoomBoost: 0.042,
      slowMoDurationMult: 1.04,
      impactSnapScale: 1.12,
      hitStopSec: 0.07,
    },
  },
  shiori: {
    characterId: 'shiori',
    legacyKey: 'shiori_crystal_cut',
    legacySkillId: 'scarlet_meteor',
    skillName: 'Crystal Cut',
    rank: 'A',
    materialId: 'wind_gale',
    primarySkillId: 'pool_spike_cut',
    subSkillIds: ['pool_feint_drop'],
    shapes: {
      chargePrimary: 'wind_ribbon',
      chargeSecondary: 'spark',
      impactPrimary: 'slash',
      impactSecondary: 'wind_ribbon',
      flightMote: 'wind_ribbon',
      flightMoteIntervalSec: 0.042,
    },
    choreography: {
      motionPattern: 'crisscross_slash',
      accentGeometry: 'feather_gust',
      aftermathDecal: 'dust_scuff',
    },
    colorOverride: {
      primaryColor: '#6EA8C8',
      secondaryColor: '#DDF1FA',
      coreColor: '#FFFFFF',
      deepColor: '#2E5870',
    },
    ribbonWidthMult: 1.18,
    afterimageCount: 3,
    camera: {
      shake: 0.38,
      dimStrength: 0.25,
      zoomBoost: 0.048,
      slowMoDurationMult: 1.1,
      impactSnapScale: 1.16,
      hitStopSec: 0.072,
    },
  },
  fuyumi: {
    characterId: 'fuyumi',
    legacyKey: 'fuyumi_glacier_bulwark',
    legacySkillId: 'iron_aegis',
    skillName: 'Glacier Bulwark',
    rank: 'A',
    materialId: 'frost_crystal',
    primarySkillId: 'pool_block_wall',
    subSkillIds: ['pool_block_cushion'],
    shapes: {
      chargePrimary: 'plate',
      chargeSecondary: 'ice_shard',
      impactPrimary: 'plate',
      impactSecondary: 'ice_shard',
      flightMote: 'ice_shard',
      flightMoteIntervalSec: 0.048,
    },
    choreography: {
      motionPattern: 'rising_pillars',
      accentGeometry: 'frost_shatter',
      aftermathDecal: 'frost_rime',
    },
    colorOverride: {
      primaryColor: '#5A8AC4',
      secondaryColor: '#D4ECFF',
      coreColor: '#FFFFFF',
      deepColor: '#2E5180',
    },
    ribbonWidthMult: 1.18,
    afterimageCount: 3,
    camera: {
      shake: 0.38,
      dimStrength: 0.27,
      zoomBoost: 0.046,
      slowMoDurationMult: 1.08,
      impactSnapScale: 1.16,
      hitStopSec: 0.074,
    },
  },
  hinata: {
    characterId: 'hinata',
    legacyKey: 'hinata_dawn_relay',
    legacySkillId: 'blue_tempo',
    skillName: 'Dawn Relay',
    rank: 'A',
    materialId: 'fire_ember',
    primarySkillId: 'pool_set_tempo',
    subSkillIds: ['pool_set_rescue'],
    shapes: {
      chargePrimary: 'spark',
      chargeSecondary: 'flame',
      impactPrimary: 'flame',
      impactSecondary: 'ring',
      flightMote: 'spark',
      flightMoteIntervalSec: 0.05,
    },
    choreography: {
      motionPattern: 'radial_burst',
      accentGeometry: 'smear_arc',
      aftermathDecal: 'none',
    },
    colorOverride: {
      primaryColor: '#F59342',
      secondaryColor: '#FFE6A8',
      coreColor: '#FFFDF5',
      deepColor: '#874814',
    },
    ribbonWidthMult: 1.1,
    afterimageCount: 3,
    camera: {
      shake: 0.24,
      dimStrength: 0.19,
      zoomBoost: 0.026,
      slowMoDurationMult: 0.82,
      impactSnapScale: 0.94,
      hitStopSec: 0.056,
    },
  },
  renka: {
    characterId: 'renka',
    legacyKey: 'renka_ember_rampart',
    legacySkillId: 'iron_aegis',
    skillName: 'Ember Rampart',
    rank: 'A',
    materialId: 'fire_ember',
    primarySkillId: 'pool_block_wall',
    subSkillIds: ['pool_buff_rally'],
    shapes: {
      chargePrimary: 'plate',
      chargeSecondary: 'flame',
      impactPrimary: 'plate',
      impactSecondary: 'fragment',
      flightMote: 'flame',
      flightMoteIntervalSec: 0.048,
    },
    choreography: {
      motionPattern: 'rising_pillars',
      accentGeometry: 'smear_arc',
      aftermathDecal: 'scorch_ring',
    },
    colorOverride: {
      primaryColor: '#D94336',
      secondaryColor: '#FFB37B',
      coreColor: '#FFF7ED',
      deepColor: '#871E16',
    },
    ribbonWidthMult: 1.19,
    afterimageCount: 3,
    camera: {
      shake: 0.4,
      dimStrength: 0.27,
      zoomBoost: 0.046,
      slowMoDurationMult: 1.08,
      impactSnapScale: 1.18,
      hitStopSec: 0.075,
    },
  },

  // ==========================================================================
  // RANK S (7 Characters: sora, yuki, kaya, aoi, nana, kuroe, kaede — Group 'pool_combat', maxAfterimage <= 4)
  // ==========================================================================
  sora: {
    characterId: 'sora',
    legacyKey: 'sora_scarlet_meteor',
    legacySkillId: 'scarlet_meteor',
    skillName: 'Ice Meteor',
    rank: 'S',
    materialId: 'frost_crystal',
    primarySkillId: 'pool_spike_meteor',
    subSkillIds: ['pool_serve_power'],
    shapes: {
      chargePrimary: 'ice_shard',
      chargeSecondary: 'spark',
      impactPrimary: 'ice_shard',
      impactSecondary: 'fragment',
      flightMote: 'ice_shard',
      flightMoteIntervalSec: 0.042,
    },
    choreography: {
      motionPattern: 'cone_directional',
      accentGeometry: 'frost_shatter',
      aftermathDecal: 'frost_rime',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.meteor_trail,
    colorOverride: {
      primaryColor: '#7774CF',
      secondaryColor: '#A8D3FF',
      coreColor: '#FFFFFF',
      deepColor: '#313073',
    },
    ribbonWidthMult: 1.24,
    afterimageCount: 4,
    camera: {
      shake: 0.54,
      dimStrength: 0.28,
      zoomBoost: 0.055,
      slowMoDurationMult: 1.18,
      impactSnapScale: 1.24,
      hitStopSec: 0.088,
    },
  },
  yuki: {
    characterId: 'yuki',
    legacyKey: 'yuki_frost_orchestrator',
    legacySkillId: 'frost_orchestrator',
    skillName: 'Frost Orchestrator',
    rank: 'S',
    materialId: 'frost_crystal',
    primarySkillId: 'pool_set_orbit',
    subSkillIds: ['pool_serve_float'],
    shapes: {
      chargePrimary: 'ice_shard',
      chargeSecondary: 'wind_ribbon',
      impactPrimary: 'ice_shard',
      impactSecondary: 'arc',
      flightMote: 'ice_shard',
      flightMoteIntervalSec: 0.05,
    },
    choreography: {
      motionPattern: 'vortex_inward',
      accentGeometry: 'frost_shatter',
      aftermathDecal: 'frost_rime',
    },
    ribbonWidthMult: 1.08,
    afterimageCount: 3,
    camera: {
      shake: 0.28,
      dimStrength: 0.22,
      zoomBoost: 0.028,
      slowMoDurationMult: 0.86,
      impactSnapScale: 0.96,
      hitStopSec: 0.062,
    },
  },
  kaya: {
    characterId: 'kaya',
    legacyKey: 'kaya_iron_aegis',
    legacySkillId: 'iron_aegis',
    skillName: 'Iron Aegis',
    rank: 'S',
    materialId: 'lightning_arc',
    primarySkillId: 'pool_block_wall',
    subSkillIds: ['pool_block_cushion'],
    shapes: {
      chargePrimary: 'lightning',
      chargeSecondary: 'spark',
      impactPrimary: 'lightning',
      impactSecondary: 'fragment',
      flightMote: 'lightning',
      flightMoteIntervalSec: 0.05,
    },
    choreography: {
      motionPattern: 'rising_pillars',
      accentGeometry: 'jagged_bolt',
      aftermathDecal: 'crater_crack',
    },
    colorOverride: {
      primaryColor: '#4B67B0',
      secondaryColor: '#A8C5FF',
      coreColor: '#FFF1A8',
      deepColor: '#243563',
    },
    ribbonWidthMult: 1.18,
    afterimageCount: 4,
    camera: {
      shake: 0.46,
      dimStrength: 0.26,
      zoomBoost: 0.046,
      slowMoDurationMult: 1.08,
      impactSnapScale: 1.18,
      hitStopSec: 0.08,
    },
  },
  aoi: {
    characterId: 'aoi',
    legacyKey: 'aoi_emerald_burst',
    legacySkillId: 'crimson_impact',
    skillName: 'Emerald Burst',
    rank: 'S',
    materialId: 'astral_indigo',
    primarySkillId: 'pool_spike_quick',
    subSkillIds: ['pool_step_dash'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'streak',
      impactPrimary: 'star',
      impactSecondary: 'slash',
      flightMote: 'star',
      flightMoteIntervalSec: 0.04,
    },
    choreography: {
      motionPattern: 'vortex_inward',
      accentGeometry: 'constellation_links',
      aftermathDecal: 'starlight_sigil',
    },
    colorOverride: {
      primaryColor: '#2E9E76',
      secondaryColor: '#9CF5D1',
      coreColor: '#F0FFF8',
      deepColor: '#165941',
    },
    ribbonWidthMult: 1.12,
    afterimageCount: 4,
    camera: {
      shake: 0.38,
      dimStrength: 0.21,
      zoomBoost: 0.04,
      slowMoDurationMult: 1.0,
      impactSnapScale: 1.05,
      hitStopSec: 0.072,
    },
  },
  nana: {
    characterId: 'nana',
    legacyKey: 'nana_sunlit_tempo',
    legacySkillId: 'blue_tempo',
    skillName: 'Sunlit Tempo',
    rank: 'S',
    materialId: 'sunlit_gold',
    primarySkillId: 'pool_set_tempo',
    subSkillIds: ['pool_buff_rally'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'ring',
      impactPrimary: 'star',
      impactSecondary: 'streak',
      flightMote: 'star',
      flightMoteIntervalSec: 0.055,
    },
    choreography: {
      motionPattern: 'radial_burst',
      accentGeometry: 'smear_arc',
      aftermathDecal: 'starlight_sigil',
    },
    ribbonWidthMult: 1.08,
    afterimageCount: 3,
    camera: {
      shake: 0.26,
      dimStrength: 0.17,
      zoomBoost: 0.022,
      slowMoDurationMult: 0.75,
      impactSnapScale: 0.88,
      hitStopSec: 0.058,
    },
  },
  kuroe: {
    characterId: 'kuroe',
    legacyKey: 'kuroe_astral_wall',
    legacySkillId: 'shadow_wall',
    skillName: 'Astral Wall',
    rank: 'S',
    materialId: 'lightning_arc',
    primarySkillId: 'pool_block_shroud',
    subSkillIds: ['pool_block_wall'],
    shapes: {
      chargePrimary: 'lightning',
      chargeSecondary: 'plate',
      impactPrimary: 'lightning',
      impactSecondary: 'spark',
      flightMote: 'lightning',
      flightMoteIntervalSec: 0.052,
    },
    choreography: {
      motionPattern: 'horizontal_curtain',
      accentGeometry: 'jagged_bolt',
      aftermathDecal: 'thunder_brand',
    },
    colorOverride: {
      primaryColor: '#4B508A',
      secondaryColor: '#B8ACFF',
      coreColor: '#FFFFFF',
      deepColor: '#252852',
    },
    ribbonWidthMult: 1.16,
    afterimageCount: 4,
    camera: {
      shake: 0.44,
      dimStrength: 0.29,
      zoomBoost: 0.044,
      slowMoDurationMult: 1.06,
      impactSnapScale: 1.14,
      hitStopSec: 0.078,
    },
  },
  kaede: {
    characterId: 'kaede',
    legacyKey: 'kaede_solar_flare',
    legacySkillId: 'scarlet_meteor',
    skillName: 'Solar Flare Serve',
    rank: 'S',
    materialId: 'solar_flare',
    primarySkillId: 'pool_serve_power',
    subSkillIds: ['pool_spike_meteor'],
    shapes: {
      chargePrimary: 'flame',
      chargeSecondary: 'star',
      impactPrimary: 'flame',
      impactSecondary: 'shockwave',
      flightMote: 'flame',
      flightMoteIntervalSec: 0.04,
    },
    choreography: {
      motionPattern: 'crisscross_slash',
      accentGeometry: 'smear_arc',
      aftermathDecal: 'scorch_ring',
    },
    ribbonWidthMult: 1.24,
    afterimageCount: 4,
    camera: {
      shake: 0.52,
      dimStrength: 0.28,
      zoomBoost: 0.052,
      slowMoDurationMult: 1.15,
      impactSnapScale: 1.22,
      hitStopSec: 0.085,
    },
  },

  // ==========================================================================
  // RANK S+ (4 Characters: akira, celeste, valkyrie, nishikawa — Group 'signature', prefix 'exc_', mandatory exclusiveTrail)
  // ==========================================================================
  akira: {
    characterId: 'akira',
    legacyKey: 'akira_supernova_break',
    legacySkillId: 'scarlet_meteor',
    skillName: 'Supernova Break',
    rank: 'S+',
    materialId: 'supernova_corona',
    primarySkillId: 'exc_akira_supernova_break',
    subSkillIds: ['exc_akira_eclipse_feint', 'exc_akira_starburst_swing'],
    shapes: {
      chargePrimary: 'flame',
      chargeSecondary: 'spark',
      impactPrimary: 'flame',
      impactSecondary: 'shockwave',
      flightMote: 'flame',
      flightMoteIntervalSec: 0.036,
    },
    choreography: {
      motionPattern: 'meteor_descent',
      accentGeometry: 'solar_crown',
      aftermathDecal: 'scorch_ring',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.starlight,
    ribbonWidthMult: 1.28,
    afterimageCount: 5,
    camera: {
      shake: 0.64,
      dimStrength: 0.3,
      zoomBoost: 0.058,
      slowMoDurationMult: 1.2,
      impactSnapScale: 1.26,
      hitStopSec: 0.095,
    },
  },
  celeste: {
    characterId: 'celeste',
    legacyKey: 'celeste_starlight_symphony',
    legacySkillId: 'frost_orchestrator',
    skillName: 'Starlight Symphony',
    rank: 'S+',
    materialId: 'astral_symphony',
    primarySkillId: 'exc_celeste_symphony_stance',
    subSkillIds: ['exc_celeste_skyball', 'exc_celeste_celestial_orbit'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'arc',
      impactPrimary: 'star',
      impactSecondary: 'ring',
      flightMote: 'star',
      flightMoteIntervalSec: 0.044,
    },
    choreography: {
      motionPattern: 'orbital_tempo',
      accentGeometry: 'constellation_star',
      aftermathDecal: 'starlight_sigil',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.astral_celestial,
    ribbonWidthMult: 1.14,
    afterimageCount: 4,
    camera: {
      shake: 0.36,
      dimStrength: 0.24,
      zoomBoost: 0.032,
      slowMoDurationMult: 0.9,
      impactSnapScale: 1.0,
      hitStopSec: 0.072,
    },
  },
  valkyrie: {
    characterId: 'valkyrie',
    legacyKey: 'valkyrie_aegis_polaris',
    legacySkillId: 'shadow_wall',
    skillName: 'Aegis of Polaris',
    rank: 'S+',
    materialId: 'polaris_bastion',
    primarySkillId: 'exc_valkyrie_aegis_polaris',
    subSkillIds: ['exc_valkyrie_starlight_crush', 'exc_valkyrie_north_star'],
    shapes: {
      chargePrimary: 'plate',
      chargeSecondary: 'star',
      impactPrimary: 'plate',
      impactSecondary: 'shockwave',
      flightMote: 'star',
      flightMoteIntervalSec: 0.045,
    },
    choreography: {
      motionPattern: 'phalanx_barrier',
      accentGeometry: 'hex_plate',
      aftermathDecal: 'starlight_sigil',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.astral_polaris,
    ribbonWidthMult: 1.22,
    afterimageCount: 5,
    camera: {
      shake: 0.58,
      dimStrength: 0.3,
      zoomBoost: 0.048,
      slowMoDurationMult: 1.12,
      impactSnapScale: 1.2,
      hitStopSec: 0.09,
    },
  },
  nishikawa: {
    characterId: 'nishikawa',
    legacyKey: 'nishikawa_thunder_spike',
    legacySkillId: 'crimson_impact',
    skillName: 'Thunder Spike',
    rank: 'S+',
    materialId: 'thunder_sovereign',
    primarySkillId: 'exc_nishikawa_thunder_spike',
    subSkillIds: ['exc_nishikawa_energize', 'exc_nishikawa_double_spike'],
    shapes: {
      chargePrimary: 'lightning',
      chargeSecondary: 'spark',
      impactPrimary: 'lightning',
      impactSecondary: 'shockwave',
      flightMote: 'lightning',
      flightMoteIntervalSec: 0.036,
    },
    choreography: {
      motionPattern: 'thunder_strike',
      accentGeometry: 'jagged_bolt',
      aftermathDecal: 'thunder_brand',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.zap_zap,
    ribbonWidthMult: 1.3,
    afterimageCount: 5,
    camera: {
      shake: 0.62,
      dimStrength: 0.28,
      zoomBoost: 0.052,
      slowMoDurationMult: 1.16,
      impactSnapScale: 1.24,
      hitStopSec: 0.092,
    },
  },

  // ==========================================================================
  // RANK SS (2 Characters: nc_nhan, cn_nghiem — Group 'signature', prefix 'exc_', mandatory exclusiveTrail)
  // ==========================================================================
  nc_nhan: {
    characterId: 'nc_nhan',
    legacyKey: 'nc_nhan_crimson_execution',
    legacySkillId: 'crimson_impact',
    skillName: 'Crimson Execution',
    rank: 'SS',
    materialId: 'crimson_eclipse',
    primarySkillId: 'exc_nc_nhan_crimson_execution',
    subSkillIds: ['exc_nc_nhan_phantom_gust', 'exc_nc_nhan_red_overdrive'],
    shapes: {
      chargePrimary: 'star',
      chargeSecondary: 'slash',
      impactPrimary: 'star',
      impactSecondary: 'shockwave',
      flightMote: 'star',
      flightMoteIntervalSec: 0.032,
    },
    choreography: {
      motionPattern: 'eclipse_execution',
      accentGeometry: 'prism_shard',
      aftermathDecal: 'crimson_rift',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.crimson_afterimage,
    ribbonWidthMult: 1.34,
    afterimageCount: 6,
    camera: {
      shake: 0.72,
      dimStrength: 0.32,
      zoomBoost: 0.06,
      slowMoDurationMult: 1.22,
      impactSnapScale: 1.28,
      hitStopSec: 0.105,
    },
  },
  cn_nghiem: {
    characterId: 'cn_nghiem',
    legacyKey: 'cn_nghiem_multiverse_tempo',
    legacySkillId: 'blue_tempo',
    skillName: 'Multiverse Tempo',
    rank: 'SS',
    materialId: 'multiverse_prism',
    primarySkillId: 'exc_cn_nghiem_multiverse_tempo',
    subSkillIds: [
      'exc_cn_nghiem_sweet_spot',
      'exc_cn_nghiem_kitten_dump',
      'exc_cn_nghiem_chaos_float',
    ],
    shapes: {
      chargePrimary: 'lightning',
      chargeSecondary: 'ring',
      impactPrimary: 'lightning',
      impactSecondary: 'star',
      flightMote: 'lightning',
      flightMoteIntervalSec: 0.04,
    },
    choreography: {
      motionPattern: 'multiverse_cascade',
      accentGeometry: 'prism_shard',
      aftermathDecal: 'prism_fracture',
    },
    exclusiveTrail: EXCLUSIVE_TRAIL_REGISTRY.neon_ribbon,
    ribbonWidthMult: 1.2,
    afterimageCount: 5,
    camera: {
      shake: 0.48,
      dimStrength: 0.26,
      zoomBoost: 0.038,
      slowMoDurationMult: 0.94,
      impactSnapScale: 1.06,
      hitStopSec: 0.082,
    },
  },
};

export const ALL_CHARACTER_VFX_PROFILES: readonly CharacterVfxProfile[] =
  Object.values(CHARACTER_VFX_PROFILES);

export function getCharacterVfxProfile(characterId: string): CharacterVfxProfile | undefined {
  return CHARACTER_VFX_PROFILES[characterId];
}

const AUTHORITATIVE_RANK_OVERRIDES: Record<string, CharacterRank> = {};

/**
 * Allows the character roster module to register authoritative ranks at startup
 * without introducing a circular module import.
 */
export function registerAuthoritativeCharacterRanks(
  ranks: Readonly<Record<string, CharacterRank>>
): void {
  for (const [id, r] of Object.entries(ranks)) {
    AUTHORITATIVE_RANK_OVERRIDES[id] = r;
  }
}

/**
 * Single source of truth for resolving a character's VFX rank across match,
 * aura, trails, preview director, and VFX Studio.
 */
export function resolveAuthoritativeCharacterRank(
  characterId: string | null | undefined,
  fallbackRank: CharacterRank = 'A'
): CharacterRank {
  if (characterId) {
    if (AUTHORITATIVE_RANK_OVERRIDES[characterId]) {
      return AUTHORITATIVE_RANK_OVERRIDES[characterId];
    }
    const profile = CHARACTER_VFX_PROFILES[characterId];
    if (profile) {
      return profile.rank;
    }
  }
  return fallbackRank;
}

// ============================================================================
// 4. DEV AUTO-AUDIT (`auditVfxRegistry`)
// ============================================================================

export type VfxAuditErrorCode =
  | 'RANK_MISMATCH'
  | 'MAT_VIOLATION'
  | 'SKILL_NS'
  | 'MISSING_TRAIL'
  | 'AFTERIMAGE_BUDGET'
  | 'COLOR_OVERRIDE_FORBIDDEN';

export interface VfxAuditError {
  code: VfxAuditErrorCode;
  characterId: string;
  message: string;
}

export interface VfxAuditReport {
  ok: boolean;
  checkedCount: number;
  errors: VfxAuditError[];
}

/**
 * Deterministically audits `CHARACTER_VFX_PROFILES` against the authoritative character ranks
 * from `src/game/characters.ts`.
 * Checks:
 * 1. Missing profile or rank mismatch (`RANK_MISMATCH`)
 * 2. Material group violation against `RANK_VFX_POLICY` (`MAT_VIOLATION`)
 * 3. Skill namespace prefix violation (`pool_` vs `exc_`) on `primarySkillId` and `subSkillIds` (`SKILL_NS`)
 * 4. Missing `exclusiveTrail` on S+ / SS characters (`MISSING_TRAIL`)
 * 5. Exceeding `maxAfterimage` budget for the rank (`AFTERIMAGE_BUDGET`)
 * 6. Forbidden `colorOverride` on Rank C / B characters (`COLOR_OVERRIDE_FORBIDDEN`)
 */
export function auditVfxRegistry(
  externalRanks: Readonly<Record<string, CharacterRank>>
): VfxAuditReport {
  const errors: VfxAuditError[] = [];
  const externalIds = Object.keys(externalRanks);

  for (const charId of externalIds) {
    const expectedRank = externalRanks[charId];
    const profile = CHARACTER_VFX_PROFILES[charId];

    if (!profile) {
      errors.push({
        code: 'RANK_MISMATCH',
        characterId: charId,
        message: `Missing CHARACTER_VFX_PROFILES entry for character "${charId}" (expected rank ${expectedRank}).`,
      });
      continue;
    }

    if (profile.rank !== expectedRank) {
      errors.push({
        code: 'RANK_MISMATCH',
        characterId: charId,
        message: `Character "${charId}" profile rank "${profile.rank}" does not match authoritative rank "${expectedRank}".`,
      });
    }

    const policy = RANK_VFX_POLICY[profile.rank];
    const mat = VFX_MATERIALS[profile.materialId];

    if (!mat || !policy.allowedGroups.includes(mat.group)) {
      errors.push({
        code: 'MAT_VIOLATION',
        characterId: charId,
        message: `Character "${charId}" (rank ${profile.rank}) uses material "${profile.materialId}" (group "${mat?.group ?? 'unknown'}"), which is not in allowed groups [${policy.allowedGroups.join(', ')}].`,
      });
    }

    const requiredPrefix = policy.skillNamespacePrefix;
    const allSkillIds: VfxSkillId[] = [
      profile.primarySkillId,
      ...(profile.subSkillIds ?? []),
    ];
    for (const sid of allSkillIds) {
      if (!sid.startsWith(requiredPrefix)) {
        errors.push({
          code: 'SKILL_NS',
          characterId: charId,
          message: `Character "${charId}" (rank ${profile.rank}) skill "${sid}" must start with "${requiredPrefix}".`,
        });
      }
      if (
        requiredPrefix === 'exc_' &&
        !sid.startsWith(`exc_${charId}_`)
      ) {
        errors.push({
          code: 'SKILL_NS',
          characterId: charId,
          message: `Exclusive skill "${sid}" on character "${charId}" must use character-scoped prefix "exc_${charId}_".`,
        });
      }
    }

    if (policy.requireExclusiveTrail && !profile.exclusiveTrail) {
      errors.push({
        code: 'MISSING_TRAIL',
        characterId: charId,
        message: `Character "${charId}" (rank ${profile.rank}) requires an exclusiveTrail definition.`,
      });
    }

    if (profile.afterimageCount > policy.maxAfterimage) {
      errors.push({
        code: 'AFTERIMAGE_BUDGET',
        characterId: charId,
        message: `Character "${charId}" (rank ${profile.rank}) has afterimageCount=${profile.afterimageCount}, exceeding policy maxAfterimage=${policy.maxAfterimage}.`,
      });
    }

    if (policy.forbidColorOverride && profile.colorOverride !== undefined) {
      errors.push({
        code: 'COLOR_OVERRIDE_FORBIDDEN',
        characterId: charId,
        message: `Character "${charId}" (rank ${profile.rank}) is forbidden from defining colorOverride.`,
      });
    }
  }

  // Also check if CHARACTER_VFX_PROFILES contains any orphaned character ID not in externalRanks
  for (const profileId of Object.keys(CHARACTER_VFX_PROFILES)) {
    if (!(profileId in externalRanks)) {
      errors.push({
        code: 'RANK_MISMATCH',
        characterId: profileId,
        message: `CHARACTER_VFX_PROFILES contains unknown character "${profileId}" not present in authoritative roster.`,
      });
    }
  }

  return {
    ok: errors.length === 0,
    checkedCount: externalIds.length,
    errors,
  };
}

// ============================================================================
// 5. BACKWARD-COMPATIBLE ADAPTER (`SkillVfxSignature` & `SKILL_VFX_SIGNATURES`)
// ============================================================================

export interface SkillVfxSignature {
  key: string;
  characterId: string;
  skillId: SkillId;
  skillName: string;
  material: SkillVfxMaterial;
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  deepColor: string;
  chargePrimaryShape: VfxParticleShape;
  chargeSecondaryShape: VfxParticleShape;
  impactPrimaryShape: VfxParticleShape;
  impactSecondaryShape: VfxParticleShape;
  flightMoteShape: VfxParticleShape;
  flightMoteIntervalSec: number;
  ribbonWidthMult: number;
  afterimageCount: number;
  dimStrength: number;
  zoomBoost: number;
  slowMoDurationMult: number;
  impactSnapScale: number;
  // Extended Step 1 & Step 3 fields exposed to downstream systems
  rank: CharacterRank;
  materialId: VfxMaterialId;
  skillNamespace: 'pool' | 'exclusive';
  skillVfxId: VfxSkillId;
  primarySkillId: VfxSkillId;
  subSkillIds?: readonly VfxSkillId[];
  choreography: CharacterVfxChoreography;
  exclusiveTrail?: ExclusiveTrailConfig;
  camera: CharacterVfxCameraConfig;
}

function buildLegacySignatureFromProfile(profile: CharacterVfxProfile): SkillVfxSignature {
  const mat = VFX_MATERIALS[profile.materialId];
  const allowOverride = !RANK_VFX_POLICY[profile.rank].forbidColorOverride;
  const ov = allowOverride ? profile.colorOverride : undefined;
  const skillNamespace = profile.primarySkillId.startsWith('exc_') ? 'exclusive' : 'pool';

  return {
    key: profile.legacyKey,
    characterId: profile.characterId,
    skillId: profile.legacySkillId,
    skillName: profile.skillName,
    material: mat.legacyMaterial,
    primaryColor: ov?.primaryColor ?? mat.colorPrimary,
    secondaryColor: ov?.secondaryColor ?? mat.colorSecondary,
    coreColor: ov?.coreColor ?? mat.colorCore,
    deepColor: ov?.deepColor ?? mat.colorDeep,
    chargePrimaryShape: profile.shapes.chargePrimary,
    chargeSecondaryShape: profile.shapes.chargeSecondary,
    impactPrimaryShape: profile.shapes.impactPrimary,
    impactSecondaryShape: profile.shapes.impactSecondary,
    flightMoteShape: profile.shapes.flightMote,
    flightMoteIntervalSec: profile.shapes.flightMoteIntervalSec,
    ribbonWidthMult: profile.ribbonWidthMult,
    afterimageCount: profile.afterimageCount,
    dimStrength: profile.camera.dimStrength,
    zoomBoost: profile.camera.zoomBoost,
    slowMoDurationMult: profile.camera.slowMoDurationMult,
    impactSnapScale: profile.camera.impactSnapScale,
    rank: profile.rank,
    materialId: profile.materialId,
    skillNamespace,
    skillVfxId: profile.primarySkillId,
    primarySkillId: profile.primarySkillId,
    subSkillIds: profile.subSkillIds,
    choreography: profile.choreography,
    exclusiveTrail: profile.exclusiveTrail,
    camera: profile.camera,
  };
}

export const SKILL_VFX_SIGNATURES: Record<string, SkillVfxSignature> = Object.fromEntries(
  Object.entries(CHARACTER_VFX_PROFILES).map(([charId, profile]) => [
    charId,
    buildLegacySignatureFromProfile(profile),
  ])
);

const CORE_NINE_SKILL_IDS = [
  'hana',
  'aoi',
  'sora',
  'mio',
  'nana',
  'yuki',
  'rin',
  'kuroe',
  'kaya',
] as const;

export const ALL_SKILL_VFX_SIGNATURES: readonly SkillVfxSignature[] = CORE_NINE_SKILL_IDS.map(
  (id) => SKILL_VFX_SIGNATURES[id]
);

export const ALL_ROSTER_SKILL_VFX_SIGNATURES: readonly SkillVfxSignature[] =
  Object.values(SKILL_VFX_SIGNATURES);

const FALLBACK_BY_SKILL_ID: Record<SkillId, SkillVfxSignature> = {
  crimson_impact: SKILL_VFX_SIGNATURES.hana,
  scarlet_meteor: SKILL_VFX_SIGNATURES.sora,
  blue_tempo: SKILL_VFX_SIGNATURES.mio,
  frost_orchestrator: SKILL_VFX_SIGNATURES.yuki,
  shadow_wall: SKILL_VFX_SIGNATURES.rin,
  iron_aegis: SKILL_VFX_SIGNATURES.kaya,
};

/**
 * Resolves the character-specific VFX signature, falling back cleanly by SkillId
 * for rival club members or custom characters.
 */
export function resolveSkillVfxSignature(
  characterId: string | null | undefined,
  skillId: SkillId
): SkillVfxSignature {
  if (characterId) {
    const byChar = SKILL_VFX_SIGNATURES[characterId];
    if (byChar) {
      const authRank = resolveAuthoritativeCharacterRank(byChar.characterId, byChar.rank);
      return authRank === byChar.rank ? byChar : { ...byChar, rank: authRank };
    }
  }
  return FALLBACK_BY_SKILL_ID[skillId] ?? SKILL_VFX_SIGNATURES.hana;
}
