// Tiered VFX Material Registry (28 materials across 4 groups) & Rank VFX Policy
// for Skyline Spike / Spike Girls.
// - Group 'mono' (5 materials): Rank C — pure white / ash / obsidian / ink / smoke (zero color tint).
// - Group 'grad' (7 materials): Rank B — clean 2-tone gradient palettes + basic aura patterns.
// - Group 'pool_combat' (10 materials): Rank A & S — shared elemental/tactical combat materials.
// - Group 'signature' (6 materials): Rank S+ & SS — bespoke character signature materials.

import type { CharacterRarity } from '../types';

export type CharacterRank = CharacterRarity; // 'C' | 'B' | 'A' | 'S' | 'S+' | 'SS'

export type MaterialGroup = 'mono' | 'grad' | 'pool_combat' | 'signature';

// Legacy 9-material union preserved for 100% backward compatibility with auraSystem.ts until Step 3
export type LegacySkillVfxMaterial =
  | 'fire_crimson'
  | 'gale_emerald'
  | 'meteor_scarlet'
  | 'electric_blue'
  | 'sunlit_gold'
  | 'frost_crystal'
  | 'shadow_blade'
  | 'astral_constellation'
  | 'iron_shield';

export type VfxMaterialId =
  // 1. Group 'mono' (5 — Rank C)
  | 'mono_white'
  | 'mono_ash'
  | 'mono_obsidian'
  | 'mono_ink_wash'
  | 'mono_smoke'
  // 2. Group 'grad' (7 — Rank B)
  | 'grad_emerald'
  | 'grad_cyan'
  | 'grad_cobalt'
  | 'grad_violet'
  | 'grad_amber'
  | 'grad_crimson'
  | 'grad_rose'
  // 3. Group 'pool_combat' (10 — Rank A & S)
  | 'fire_ember'
  | 'solar_flare'
  | 'meteor_scarlet'
  | 'frost_crystal'
  | 'lightning_arc'
  | 'wind_gale'
  | 'shadow_mist'
  | 'iron_aegis'
  | 'sunlit_gold'
  | 'astral_indigo'
  // 4. Group 'signature' (6 — Rank S+ & SS)
  | 'thunder_sovereign'
  | 'supernova_corona'
  | 'astral_symphony'
  | 'polaris_bastion'
  | 'crimson_eclipse'
  | 'multiverse_prism';

export type AuraPatternKind =
  | 'none'
  | 'ring'
  | 'pulse'
  | 'cross'
  | 'orbit_dot'
  | 'flame_tongue'
  | 'slipstream_jet'
  | 'helical_ribbon'
  | 'sawtooth_spark'
  | 'sunburst_ray'
  | 'hex_crystal'
  | 'shadow_blade'
  | 'constellation_orbit'
  | 'hex_phalanx'
  | 'sovereign_thunder'
  | 'supernova_crown'
  | 'symphony_staff'
  | 'polaris_fortress'
  | 'eclipse_overdrive'
  | 'multiverse_glitch';

export type ImpactFrameMode = 'none' | 'bw_flash' | 'crimson_invert' | 'prism_glitch';

export interface MaterialDef {
  id: VfxMaterialId;
  group: MaterialGroup;
  legacyMaterial: LegacySkillVfxMaterial;
  colorPrimary: string;
  colorSecondary: string;
  colorCore: string;
  colorDeep: string;
  auraPattern: AuraPatternKind;
  // Canvas 2D extended parameters prepared for Steps 2-3
  rimGlowAlpha: number;
  atlasStripKey?: string;
  chromaticShiftPx: number; // 0 for C/B/A/S, 1.5-2.0 for S+, 3.5 for SS
  impactFrameMode: ImpactFrameMode;
}

export interface RankVfxPolicy {
  rank: CharacterRank;
  allowedGroups: readonly MaterialGroup[];
  skillNamespacePrefix: 'pool_' | 'exc_';
  requireExclusiveTrail: boolean;
  forbidColorOverride: boolean;
  maxAfterimage: number;
  baseChargeCount: number;
  baseImpactCount: number;
  particleMult: number;
  enableLighterPass: boolean;
  enableFrontAura: boolean;
  enableGroundDecal: boolean;
  impactFrameFrames: number;
}

export const RANK_VFX_POLICY: Readonly<Record<CharacterRank, RankVfxPolicy>> = {
  C: {
    rank: 'C',
    allowedGroups: ['mono'],
    skillNamespacePrefix: 'pool_',
    requireExclusiveTrail: false,
    forbidColorOverride: true,
    maxAfterimage: 0,
    baseChargeCount: 4,
    baseImpactCount: 6,
    particleMult: 0.45,
    enableLighterPass: false,
    enableFrontAura: false,
    enableGroundDecal: false,
    impactFrameFrames: 0,
  },
  B: {
    rank: 'B',
    allowedGroups: ['grad'],
    skillNamespacePrefix: 'pool_',
    requireExclusiveTrail: false,
    forbidColorOverride: true,
    maxAfterimage: 2,
    baseChargeCount: 6,
    baseImpactCount: 10,
    particleMult: 0.7,
    enableLighterPass: false,
    enableFrontAura: false,
    enableGroundDecal: false,
    impactFrameFrames: 0,
  },
  A: {
    rank: 'A',
    allowedGroups: ['pool_combat'],
    skillNamespacePrefix: 'pool_',
    requireExclusiveTrail: false,
    forbidColorOverride: false,
    maxAfterimage: 3,
    baseChargeCount: 10,
    baseImpactCount: 16,
    particleMult: 1.0,
    enableLighterPass: true,
    enableFrontAura: false,
    enableGroundDecal: false,
    impactFrameFrames: 0,
  },
  S: {
    rank: 'S',
    allowedGroups: ['pool_combat'],
    skillNamespacePrefix: 'pool_',
    requireExclusiveTrail: false,
    forbidColorOverride: false,
    maxAfterimage: 4,
    baseChargeCount: 14,
    baseImpactCount: 24,
    particleMult: 1.45,
    enableLighterPass: true,
    enableFrontAura: true,
    enableGroundDecal: true,
    impactFrameFrames: 0,
  },
  'S+': {
    rank: 'S+',
    allowedGroups: ['signature'],
    skillNamespacePrefix: 'exc_',
    requireExclusiveTrail: true,
    forbidColorOverride: false,
    maxAfterimage: 5,
    baseChargeCount: 20,
    baseImpactCount: 34,
    particleMult: 1.9,
    enableLighterPass: true,
    enableFrontAura: true,
    enableGroundDecal: true,
    impactFrameFrames: 1,
  },
  SS: {
    rank: 'SS',
    allowedGroups: ['signature'],
    skillNamespacePrefix: 'exc_',
    requireExclusiveTrail: true,
    forbidColorOverride: false,
    maxAfterimage: 6,
    baseChargeCount: 26,
    baseImpactCount: 44,
    particleMult: 2.4,
    enableLighterPass: true,
    enableFrontAura: true,
    enableGroundDecal: true,
    impactFrameFrames: 2,
  },
};

export const VFX_MATERIALS: Readonly<Record<VfxMaterialId, MaterialDef>> = {
  // ============================================================================
  // 1. GROUP 'mono' (5 Materials — Rank C: strictly monochrome white / gray / black)
  // ============================================================================
  mono_white: {
    id: 'mono_white',
    group: 'mono',
    legacyMaterial: 'gale_emerald',
    colorPrimary: '#E5E7EB',
    colorSecondary: '#F3F4F6',
    colorCore: '#FFFFFF',
    colorDeep: '#6B7280',
    auraPattern: 'none',
    rimGlowAlpha: 0.22,
    atlasStripKey: 'strip_mono_white',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  mono_ash: {
    id: 'mono_ash',
    group: 'mono',
    legacyMaterial: 'electric_blue',
    colorPrimary: '#9CA3AF',
    colorSecondary: '#D1D5DB',
    colorCore: '#F9FAFB',
    colorDeep: '#374151',
    auraPattern: 'none',
    rimGlowAlpha: 0.2,
    atlasStripKey: 'strip_mono_ash',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  mono_obsidian: {
    id: 'mono_obsidian',
    group: 'mono',
    legacyMaterial: 'iron_shield',
    colorPrimary: '#4B5563',
    colorSecondary: '#9CA3AF',
    colorCore: '#E5E7EB',
    colorDeep: '#111827',
    auraPattern: 'none',
    rimGlowAlpha: 0.24,
    atlasStripKey: 'strip_mono_obsidian',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  mono_ink_wash: {
    id: 'mono_ink_wash',
    group: 'mono',
    legacyMaterial: 'shadow_blade',
    colorPrimary: '#374151',
    colorSecondary: '#9CA3AF',
    colorCore: '#F3F4F6',
    colorDeep: '#1F2937',
    auraPattern: 'none',
    rimGlowAlpha: 0.2,
    atlasStripKey: 'strip_mono_ink',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  mono_smoke: {
    id: 'mono_smoke',
    group: 'mono',
    legacyMaterial: 'frost_crystal',
    colorPrimary: '#6B7280',
    colorSecondary: '#D1D5DB',
    colorCore: '#FFFFFF',
    colorDeep: '#374151',
    auraPattern: 'none',
    rimGlowAlpha: 0.18,
    atlasStripKey: 'strip_mono_smoke',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },

  // ============================================================================
  // 2. GROUP 'grad' (7 Materials — Rank B: 2-tone gradient + basic aura pattern)
  // ============================================================================
  grad_emerald: {
    id: 'grad_emerald',
    group: 'grad',
    legacyMaterial: 'gale_emerald',
    colorPrimary: '#1FB6AA',
    colorSecondary: '#CEFFF1',
    colorCore: '#F7FFFC',
    colorDeep: '#12635D',
    auraPattern: 'ring',
    rimGlowAlpha: 0.36,
    atlasStripKey: 'strip_grad_emerald',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_cyan: {
    id: 'grad_cyan',
    group: 'grad',
    legacyMaterial: 'gale_emerald',
    colorPrimary: '#36C2CF',
    colorSecondary: '#FFF8E0',
    colorCore: '#FFFFFF',
    colorDeep: '#1B6870',
    auraPattern: 'pulse',
    rimGlowAlpha: 0.36,
    atlasStripKey: 'strip_grad_cyan',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_cobalt: {
    id: 'grad_cobalt',
    group: 'grad',
    legacyMaterial: 'gale_emerald',
    colorPrimary: '#8CAABB',
    colorSecondary: '#FFF8E0',
    colorCore: '#FFFFFF',
    colorDeep: '#3E5766',
    auraPattern: 'cross',
    rimGlowAlpha: 0.38,
    atlasStripKey: 'strip_grad_cobalt',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_violet: {
    id: 'grad_violet',
    group: 'grad',
    legacyMaterial: 'astral_constellation',
    colorPrimary: '#909CE8',
    colorSecondary: '#FFF8E0',
    colorCore: '#FFFFFF',
    colorDeep: '#444E8C',
    auraPattern: 'orbit_dot',
    rimGlowAlpha: 0.38,
    atlasStripKey: 'strip_grad_violet',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_amber: {
    id: 'grad_amber',
    group: 'grad',
    legacyMaterial: 'sunlit_gold',
    colorPrimary: '#F59E0B',
    colorSecondary: '#FDE68A',
    colorCore: '#FFFBEB',
    colorDeep: '#92400E',
    auraPattern: 'ring',
    rimGlowAlpha: 0.36,
    atlasStripKey: 'strip_grad_amber',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_crimson: {
    id: 'grad_crimson',
    group: 'grad',
    legacyMaterial: 'fire_crimson',
    colorPrimary: '#EF4444',
    colorSecondary: '#FCA5A5',
    colorCore: '#FEF2F2',
    colorDeep: '#991B1B',
    auraPattern: 'pulse',
    rimGlowAlpha: 0.38,
    atlasStripKey: 'strip_grad_crimson',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  grad_rose: {
    id: 'grad_rose',
    group: 'grad',
    legacyMaterial: 'meteor_scarlet',
    colorPrimary: '#EC4899',
    colorSecondary: '#FBCFE8',
    colorCore: '#FDF2F8',
    colorDeep: '#9D174D',
    auraPattern: 'orbit_dot',
    rimGlowAlpha: 0.36,
    atlasStripKey: 'strip_grad_rose',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },

  // ============================================================================
  // 3. GROUP 'pool_combat' (10 Materials — Rank A & S shared combat pool)
  // ============================================================================
  fire_ember: {
    id: 'fire_ember',
    group: 'pool_combat',
    legacyMaterial: 'fire_crimson',
    colorPrimary: '#FF5C47',
    colorSecondary: '#FFD447',
    colorCore: '#FFF8E8',
    colorDeep: '#B83022',
    auraPattern: 'flame_tongue',
    rimGlowAlpha: 0.56,
    atlasStripKey: 'strip_fire_ember',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  solar_flare: {
    id: 'solar_flare',
    group: 'pool_combat',
    legacyMaterial: 'fire_crimson',
    colorPrimary: '#F26430',
    colorSecondary: '#FFE066',
    colorCore: '#FFFDF0',
    colorDeep: '#A63414',
    auraPattern: 'flame_tongue',
    rimGlowAlpha: 0.62,
    atlasStripKey: 'strip_solar_flare',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  meteor_scarlet: {
    id: 'meteor_scarlet',
    group: 'pool_combat',
    legacyMaterial: 'meteor_scarlet',
    colorPrimary: '#D63858',
    colorSecondary: '#FF9EAB',
    colorCore: '#FFF7E6',
    colorDeep: '#8A1C35',
    auraPattern: 'slipstream_jet',
    rimGlowAlpha: 0.64,
    atlasStripKey: 'strip_meteor_scarlet',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  frost_crystal: {
    id: 'frost_crystal',
    group: 'pool_combat',
    legacyMaterial: 'frost_crystal',
    colorPrimary: '#7DA8F0',
    colorSecondary: '#DCEEFF',
    colorCore: '#FFFFFF',
    colorDeep: '#4A6FA8',
    auraPattern: 'hex_crystal',
    rimGlowAlpha: 0.58,
    atlasStripKey: 'strip_frost_crystal',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  lightning_arc: {
    id: 'lightning_arc',
    group: 'pool_combat',
    legacyMaterial: 'electric_blue',
    colorPrimary: '#4DA6FF',
    colorSecondary: '#A6F4FF',
    colorCore: '#FFFFFF',
    colorDeep: '#2669B8',
    auraPattern: 'sawtooth_spark',
    rimGlowAlpha: 0.58,
    atlasStripKey: 'strip_lightning_arc',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  wind_gale: {
    id: 'wind_gale',
    group: 'pool_combat',
    legacyMaterial: 'gale_emerald',
    colorPrimary: '#2E9E76',
    colorSecondary: '#9CF5D1',
    colorCore: '#F0FFF8',
    colorDeep: '#19664B',
    auraPattern: 'helical_ribbon',
    rimGlowAlpha: 0.58,
    atlasStripKey: 'strip_wind_gale',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  shadow_mist: {
    id: 'shadow_mist',
    group: 'pool_combat',
    legacyMaterial: 'shadow_blade',
    colorPrimary: '#8B6CD9',
    colorSecondary: '#D6C2FF',
    colorCore: '#F7F2FF',
    colorDeep: '#3E2B6E',
    auraPattern: 'shadow_blade',
    rimGlowAlpha: 0.56,
    atlasStripKey: 'strip_shadow_mist',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  iron_aegis: {
    id: 'iron_aegis',
    group: 'pool_combat',
    legacyMaterial: 'iron_shield',
    colorPrimary: '#4B67B0',
    colorSecondary: '#A8C5FF',
    colorCore: '#FFD447',
    colorDeep: '#26365C',
    auraPattern: 'hex_phalanx',
    rimGlowAlpha: 0.6,
    atlasStripKey: 'strip_iron_aegis',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  sunlit_gold: {
    id: 'sunlit_gold',
    group: 'pool_combat',
    legacyMaterial: 'sunlit_gold',
    colorPrimary: '#E5A93B',
    colorSecondary: '#FFF0B3',
    colorCore: '#FFFDF5',
    colorDeep: '#B57B1C',
    auraPattern: 'sunburst_ray',
    rimGlowAlpha: 0.56,
    atlasStripKey: 'strip_sunlit_gold',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },
  astral_indigo: {
    id: 'astral_indigo',
    group: 'pool_combat',
    legacyMaterial: 'astral_constellation',
    colorPrimary: '#4B67B0',
    colorSecondary: '#B8D4FF',
    colorCore: '#FFE58F',
    colorDeep: '#253666',
    auraPattern: 'constellation_orbit',
    rimGlowAlpha: 0.62,
    atlasStripKey: 'strip_astral_indigo',
    chromaticShiftPx: 0,
    impactFrameMode: 'none',
  },

  // ============================================================================
  // 4. GROUP 'signature' (6 Materials — Rank S+ & SS bespoke signatures)
  // ============================================================================
  thunder_sovereign: {
    id: 'thunder_sovereign',
    group: 'signature',
    legacyMaterial: 'electric_blue',
    colorPrimary: '#FFE135',
    colorSecondary: '#B88900',
    colorCore: '#FFFDF2',
    colorDeep: '#6E4E04',
    auraPattern: 'sovereign_thunder',
    rimGlowAlpha: 0.82,
    atlasStripKey: 'strip_sig_thunder_sovereign',
    chromaticShiftPx: 1.8,
    impactFrameMode: 'bw_flash',
  },
  supernova_corona: {
    id: 'supernova_corona',
    group: 'signature',
    legacyMaterial: 'fire_crimson',
    colorPrimary: '#FF4F63',
    colorSecondary: '#FFAE48',
    colorCore: '#FFFFFF',
    colorDeep: '#781B29',
    auraPattern: 'supernova_crown',
    rimGlowAlpha: 0.82,
    atlasStripKey: 'strip_sig_supernova_corona',
    chromaticShiftPx: 2.0,
    impactFrameMode: 'bw_flash',
  },
  astral_symphony: {
    id: 'astral_symphony',
    group: 'signature',
    legacyMaterial: 'astral_constellation',
    colorPrimary: '#7F6BFF',
    colorSecondary: '#FFEFA8',
    colorCore: '#FFFFFF',
    colorDeep: '#3A2C8A',
    auraPattern: 'symphony_staff',
    rimGlowAlpha: 0.78,
    atlasStripKey: 'strip_sig_astral_symphony',
    chromaticShiftPx: 1.5,
    impactFrameMode: 'bw_flash',
  },
  polaris_bastion: {
    id: 'polaris_bastion',
    group: 'signature',
    legacyMaterial: 'astral_constellation',
    colorPrimary: '#4E5CE6',
    colorSecondary: '#AFE2FF',
    colorCore: '#FFE27A',
    colorDeep: '#232B78',
    auraPattern: 'polaris_fortress',
    rimGlowAlpha: 0.8,
    atlasStripKey: 'strip_sig_polaris_bastion',
    chromaticShiftPx: 1.8,
    impactFrameMode: 'bw_flash',
  },
  crimson_eclipse: {
    id: 'crimson_eclipse',
    group: 'signature',
    legacyMaterial: 'astral_constellation',
    colorPrimary: '#E11D48',
    colorSecondary: '#4C1025',
    colorCore: '#FFF0F3',
    colorDeep: '#380716',
    auraPattern: 'eclipse_overdrive',
    rimGlowAlpha: 0.92,
    atlasStripKey: 'strip_sig_crimson_eclipse',
    chromaticShiftPx: 3.5,
    impactFrameMode: 'crimson_invert',
  },
  multiverse_prism: {
    id: 'multiverse_prism',
    group: 'signature',
    legacyMaterial: 'electric_blue',
    colorPrimary: '#FF7EB6',
    colorSecondary: '#A584D9',
    colorCore: '#FFFFFF',
    colorDeep: '#59234A',
    auraPattern: 'multiverse_glitch',
    rimGlowAlpha: 0.9,
    atlasStripKey: 'strip_sig_multiverse_prism',
    chromaticShiftPx: 3.5,
    impactFrameMode: 'prism_glitch',
  },
};

export const VFX_MATERIAL_REGISTRY: Record<VfxMaterialId, MaterialDef> = VFX_MATERIALS;

export const ALL_VFX_MATERIALS: readonly MaterialDef[] = Object.values(VFX_MATERIALS);

export function getVfxMaterial(id: VfxMaterialId): MaterialDef {
  return VFX_MATERIALS[id];
}

export function getRankVfxPolicy(rank: CharacterRank): RankVfxPolicy {
  return RANK_VFX_POLICY[rank];
}

