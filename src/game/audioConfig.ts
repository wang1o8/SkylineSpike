import type { CharacterRarity, PlayerRole } from './types';

// Centralized audio configuration: mixer defaults, bus gains, voice pool caps (16 mobile / 32 desktop),
// per-event priority & spam cooldown specs, ducking ratios (40-60%), elemental skill roots,
// exclusive S+/SS stinger specs, and data-driven Kiai vocal profiles.

export type AudioBusName = 'master' | 'music' | 'sfx' | 'ui' | 'ambience' | 'voice';

export type UiSfxKind =
  | 'click'
  | 'hover'
  | 'confirm'
  | 'tab'
  | 'back'
  | 'open_modal'
  | 'close_modal'
  | 'error'
  | 'reward'
  | 'upgrade'
  | 'level_up'
  | 'mail'
  | 'equip'
  | 'slider_tick';

export type KiaiAction =
  | 'jump'
  | 'air_step'
  | 'spike'
  | 'spike_extreme'
  | 'skill'
  | 'block'
  | 'receive'
  | 'dive'
  | 'cheer';

export type SkillAudioStage = 'windup' | 'release' | 'flight' | 'impact' | 'aftermath';

export type SkillAudioElement = 'fire' | 'wind' | 'lightning' | 'ice' | 'star' | 'shield';

export type ExclusiveStingerId =
  | 'nishikawa'
  | 'akira'
  | 'celeste'
  | 'valkyrie'
  | 'nc_nhan'
  | 'cn_nghiem';

export type SfxEventId =
  // Ball & Match
  | 'serve_light'
  | 'serve_jump'
  | 'receive_clean'
  | 'receive_heavy'
  | 'receive_mishit'
  | 'set_soft'
  | 'tip_soft'
  | 'roll_shot'
  | 'spike_normal'
  | 'spike_heavy'
  | 'spike_skill'
  | 'block_hit'
  | 'block_kill'
  | 'net_hit'
  | 'floor_in'
  | 'floor_out'
  | 'ball_out'
  | 'footstep'
  | 'shoe_squeak'
  | 'jump_light'
  | 'air_step'
  | 'dive_save'
  | 'shield_crack'
  | 'shield_shatter'
  | 'timing_perfect'
  | 'timing_bad'
  | 'particle_tick'
  // Referee, Score, Crowd & Rally
  | 'whistle_serve'
  | 'whistle_point'
  | 'whistle_match_end'
  | 'score_point'
  | 'score_lost'
  | 'score_set_point'
  | 'score_match_point'
  | 'crowd_cheer'
  | 'crowd_sigh'
  | 'rally_drum'
  // Skill 5-Stage & Exclusive Stingers
  | 'skill_windup'
  | 'skill_release'
  | 'skill_flight'
  | 'skill_impact'
  | 'skill_aftermath'
  | 'skill_stinger'
  // UI Cohesive Family
  | 'ui_click'
  | 'ui_hover'
  | 'ui_tab'
  | 'ui_open'
  | 'ui_close'
  | 'ui_confirm'
  | 'ui_back'
  | 'ui_error'
  | 'ui_reward'
  | 'ui_level_up'
  | 'ui_mail'
  | 'ui_equip'
  | 'ui_slider_tick'
  // Gacha & Voice log aliases
  | 'gacha_swoop'
  | 'gacha_impact'
  | 'gacha_shatter'
  | 'gacha_reveal'
  | 'kiai_voice';

export interface SfxEventSpec {
  bus: Exclude<AudioBusName, 'master'>;
  variants: number;
  priority: number; // 0..100 (higher wins voice cap & ducking)
  cooldownMs: number;
  duck?: {
    targetGain: number; // 0.40..0.60 => ducks music & ambience by 40%..60%
    holdSec: number;
    releaseSec?: number;
  };
}

export type VoiceTimbre = 'bright' | 'energetic' | 'cool' | 'fierce' | 'alto' | 'regal';

export interface CharacterVoiceProfile {
  characterId: string;
  basePitchHz: number;
  formantScale: number;
  breathiness: number;
  attackSharpness: number;
  timbre: VoiceTimbre;
}

export interface AudioMixerSettings {
  muted: boolean;
  volume: number; // Master 0..1
  sfxVolume: number; // Match & Skill SFX 0..1
  uiVolume: number; // UI & Menu feedback 0..1
  voiceVolume: number; // Kiai Formant Voice 0..1
  bgmVolume: number; // Music & Gym Ambience 0..1
  stereoPanEnabled: boolean;
}

export const SFX_EVENT_SPECS: Readonly<Record<SfxEventId, SfxEventSpec>> = {
  // Ball & Match
  serve_light: { bus: 'sfx', variants: 3, priority: 64, cooldownMs: 70 },
  serve_jump: {
    bus: 'sfx',
    variants: 3,
    priority: 76,
    cooldownMs: 75,
    duck: { targetGain: 0.56, holdSec: 0.14 },
  },
  receive_clean: { bus: 'sfx', variants: 3, priority: 62, cooldownMs: 65 },
  receive_heavy: { bus: 'sfx', variants: 3, priority: 70, cooldownMs: 65 },
  receive_mishit: { bus: 'sfx', variants: 3, priority: 65, cooldownMs: 65 },
  set_soft: { bus: 'sfx', variants: 3, priority: 58, cooldownMs: 60 },
  tip_soft: { bus: 'sfx', variants: 3, priority: 56, cooldownMs: 60 },
  roll_shot: { bus: 'sfx', variants: 3, priority: 64, cooldownMs: 65 },
  spike_normal: { bus: 'sfx', variants: 3, priority: 74, cooldownMs: 55 },
  spike_heavy: {
    bus: 'sfx',
    variants: 3,
    priority: 86,
    cooldownMs: 60,
    duck: { targetGain: 0.48, holdSec: 0.18 },
  },
  spike_skill: {
    bus: 'sfx',
    variants: 3,
    priority: 96,
    cooldownMs: 65,
    duck: { targetGain: 0.4, holdSec: 0.26 },
  },
  block_hit: { bus: 'sfx', variants: 3, priority: 72, cooldownMs: 65 },
  block_kill: {
    bus: 'sfx',
    variants: 3,
    priority: 88,
    cooldownMs: 75,
    duck: { targetGain: 0.46, holdSec: 0.2 },
  },
  net_hit: { bus: 'sfx', variants: 3, priority: 55, cooldownMs: 85 },
  floor_in: { bus: 'sfx', variants: 3, priority: 70, cooldownMs: 80 },
  floor_out: { bus: 'sfx', variants: 3, priority: 70, cooldownMs: 90 },
  ball_out: {
    bus: 'sfx',
    variants: 3,
    priority: 76,
    cooldownMs: 180,
    duck: { targetGain: 0.58, holdSec: 0.18 },
  },
  footstep: { bus: 'sfx', variants: 4, priority: 18, cooldownMs: 90 },
  shoe_squeak: { bus: 'sfx', variants: 4, priority: 30, cooldownMs: 140 },
  jump_light: { bus: 'sfx', variants: 3, priority: 34, cooldownMs: 95 },
  air_step: { bus: 'sfx', variants: 3, priority: 60, cooldownMs: 90 },
  dive_save: { bus: 'sfx', variants: 3, priority: 68, cooldownMs: 120 },
  shield_crack: { bus: 'sfx', variants: 3, priority: 72, cooldownMs: 75 },
  shield_shatter: {
    bus: 'sfx',
    variants: 3,
    priority: 89,
    cooldownMs: 100,
    duck: { targetGain: 0.45, holdSec: 0.22 },
  },
  timing_perfect: { bus: 'sfx', variants: 3, priority: 52, cooldownMs: 65 },
  timing_bad: { bus: 'sfx', variants: 3, priority: 44, cooldownMs: 65 },
  particle_tick: { bus: 'sfx', variants: 3, priority: 12, cooldownMs: 40 },

  // Referee, Score, Crowd & Rally
  whistle_serve: {
    bus: 'sfx',
    variants: 3,
    priority: 84,
    cooldownMs: 220,
    duck: { targetGain: 0.55, holdSec: 0.2 },
  },
  whistle_point: {
    bus: 'sfx',
    variants: 3,
    priority: 92,
    cooldownMs: 250,
    duck: { targetGain: 0.44, holdSec: 0.34 },
  },
  whistle_match_end: {
    bus: 'sfx',
    variants: 1,
    priority: 100,
    cooldownMs: 500,
    duck: { targetGain: 0.4, holdSec: 0.75 },
  },
  score_point: {
    bus: 'sfx',
    variants: 3,
    priority: 90,
    cooldownMs: 240,
    duck: { targetGain: 0.48, holdSec: 0.32 },
  },
  score_lost: {
    bus: 'sfx',
    variants: 3,
    priority: 88,
    cooldownMs: 240,
    duck: { targetGain: 0.52, holdSec: 0.28 },
  },
  score_set_point: {
    bus: 'sfx',
    variants: 1,
    priority: 95,
    cooldownMs: 400,
    duck: { targetGain: 0.44, holdSec: 0.45 },
  },
  score_match_point: {
    bus: 'sfx',
    variants: 1,
    priority: 98,
    cooldownMs: 400,
    duck: { targetGain: 0.4, holdSec: 0.58 },
  },
  crowd_cheer: { bus: 'ambience', variants: 3, priority: 66, cooldownMs: 260 },
  crowd_sigh: { bus: 'ambience', variants: 3, priority: 64, cooldownMs: 260 },
  rally_drum: { bus: 'ambience', variants: 3, priority: 38, cooldownMs: 110 },

  // 5-Stage Skill & Exclusive Stingers
  skill_windup: {
    bus: 'sfx',
    variants: 1,
    priority: 82,
    cooldownMs: 120,
    duck: { targetGain: 0.56, holdSec: 0.32 },
  },
  skill_release: { bus: 'sfx', variants: 3, priority: 86, cooldownMs: 80 },
  skill_flight: { bus: 'sfx', variants: 1, priority: 74, cooldownMs: 140 },
  skill_impact: {
    bus: 'sfx',
    variants: 3,
    priority: 96,
    cooldownMs: 70,
    duck: { targetGain: 0.42, holdSec: 0.28 },
  },
  skill_aftermath: { bus: 'sfx', variants: 3, priority: 62, cooldownMs: 90 },
  skill_stinger: {
    bus: 'sfx',
    variants: 1,
    priority: 99,
    cooldownMs: 320,
    duck: { targetGain: 0.4, holdSec: 0.65 },
  },

  // Cohesive UI Family
  ui_click: { bus: 'ui', variants: 3, priority: 50, cooldownMs: 30 },
  ui_hover: { bus: 'ui', variants: 3, priority: 24, cooldownMs: 45 },
  ui_tab: { bus: 'ui', variants: 3, priority: 48, cooldownMs: 35 },
  ui_open: { bus: 'ui', variants: 2, priority: 54, cooldownMs: 60 },
  ui_close: { bus: 'ui', variants: 2, priority: 52, cooldownMs: 60 },
  ui_confirm: { bus: 'ui', variants: 3, priority: 62, cooldownMs: 40 },
  ui_back: { bus: 'ui', variants: 3, priority: 46, cooldownMs: 40 },
  ui_error: { bus: 'ui', variants: 2, priority: 68, cooldownMs: 90 },
  ui_reward: {
    bus: 'ui',
    variants: 2,
    priority: 80,
    cooldownMs: 120,
    duck: { targetGain: 0.55, holdSec: 0.25 },
  },
  ui_level_up: {
    bus: 'ui',
    variants: 1,
    priority: 86,
    cooldownMs: 180,
    duck: { targetGain: 0.48, holdSec: 0.42 },
  },
  ui_mail: { bus: 'ui', variants: 2, priority: 72, cooldownMs: 100 },
  ui_equip: { bus: 'ui', variants: 2, priority: 58, cooldownMs: 50 },
  ui_slider_tick: { bus: 'ui', variants: 3, priority: 20, cooldownMs: 55 },

  // Gacha & Voice aliases for unified debug logging
  gacha_swoop: { bus: 'sfx', variants: 1, priority: 84, cooldownMs: 100 },
  gacha_impact: {
    bus: 'sfx',
    variants: 1,
    priority: 96,
    cooldownMs: 120,
    duck: { targetGain: 0.4, holdSec: 0.4 },
  },
  gacha_shatter: {
    bus: 'sfx',
    variants: 1,
    priority: 95,
    cooldownMs: 120,
    duck: { targetGain: 0.42, holdSec: 0.35 },
  },
  gacha_reveal: {
    bus: 'sfx',
    variants: 1,
    priority: 97,
    cooldownMs: 150,
    duck: { targetGain: 0.45, holdSec: 0.55 },
  },
  kiai_voice: { bus: 'voice', variants: 1, priority: 78, cooldownMs: 135 },
};

export const AUDIO_CONFIG = {
  defaults: {
    muted: false,
    volume: 0.8,
    sfxVolume: 0.9,
    uiVolume: 0.85,
    voiceVolume: 0.85,
    bgmVolume: 0.65,
    stereoPanEnabled: true,
  } satisfies AudioMixerSettings,

  voicePool: {
    mobileMaxVoices: 16,
    desktopMaxVoices: 32,
    randomPitchPct: 0.04, // +/- 4%
    randomGainDb: 1.5, // +/- 1.5 dB
    distanceAttenuationMax: 0.28, // up to -28% gain at far side of court
    debugLogSize: 12,
  },

  buses: {
    bgmBaseGain: 0.24,
    ambienceBaseGain: 0.072,
    ambienceMaxRallyMult: 2.35, // rally crowd swell cap
    rallyDrumStartCount: 6, // start subtle drum heartbeat from rally >= 6
    reverbSendSfx: 0.19,
    reverbSendVoice: 0.16,
    reverbDurationSec: 0.82,
    reverbDecay: 3.1,
    limiterThresholdDb: -5,
    limiterKneeDb: 8,
    limiterRatio: 14,
    limiterAttackSec: 0.0025,
    limiterReleaseSec: 0.11,
  },

  panning: {
    worldWidth: 1280,
    maxPan: 0.62,
  },

  ducking: {
    // 40% - 60% reduction => gain 0.40 - 0.60
    impactDuckGain: 0.48,
    impactDuckHoldSec: 0.16,
    impactDuckReleaseSec: 0.26,
    thunderDuckGain: 0.4,
    thunderDuckHoldSec: 0.24,
    hitStopDuckGain: 0.32,
  },

  throttles: {
    shoeSqueakMinGapSec: 0.14,
    footstepMinGapSec: 0.09,
    uiSliderTickMinGapSec: 0.055,
    uiGeneralMinGapSec: 0.025,
  },

  voiceGovernor: {
    maxConcurrentVoices: 2,
    globalMinGapMs: 135,
    perCharacterCooldownMs: 620,
    priorities: {
      spike_extreme: 100,
      skill: 95,
      spike: 80,
      block: 75,
      cheer: 70,
      dive: 65,
      air_step: 58,
      jump: 40,
      receive: 35,
    } satisfies Record<KiaiAction, number>,
  },

  // ZzFX 20-param arrays preserved for Gacha & crisp transient layers
  zzfxUi: {
    click: [0.42, 0.03, 740, 0.004, 0.018, 0.045, 0, 1.1, 14, 0, 180, 0.018, 0, 0, 0, 0, 0, 0.72, 0.01],
    hover: [0.22, 0.02, 880, 0.003, 0.008, 0.024, 0, 1.0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0.55, 0.006],
    confirm: [0.5, 0.02, 587, 0.005, 0.025, 0.085, 0, 1.0, 6, 0, 293, 0.03, 0, 0, 0, 0, 0, 0.78, 0.015],
    tab: [0.34, 0.04, 520, 0.003, 0.012, 0.036, 1, 1.0, 22, 0, 0, 0, 0, 0.04, 0, 0, 0, 0.65, 0.01],
    back: [0.36, 0.03, 460, 0.004, 0.015, 0.055, 0, 1.1, -18, 0, -110, 0.02, 0, 0, 0, 0, 0, 0.65, 0.01],
    open_modal: [0.38, 0.02, 340, 0.01, 0.028, 0.09, 0, 1.0, 32, 0, 140, 0.035, 0, 0.08, 0, 0, 0, 0.7, 0.02],
    close_modal: [0.34, 0.02, 520, 0.006, 0.02, 0.075, 0, 1.0, -28, 0, -120, 0.028, 0, 0.05, 0, 0, 0, 0.64, 0.015],
    error: [0.46, 0.02, 185, 0.005, 0.04, 0.11, 2, 1.6, -4, 0, -35, 0.04, 0, 0.15, 0, 0, 0, 0.7, 0.02],
    reward: [0.54, 0.02, 880, 0.006, 0.035, 0.14, 0, 1.0, 4, 0, 440, 0.045, 0.06, 0, 0, 0, 0, 0.82, 0.02],
    upgrade: [0.56, 0.02, 659, 0.008, 0.045, 0.19, 0, 1.0, 12, 0, 330, 0.055, 0.075, 0.03, 0, 0, 0, 0.85, 0.02],
    level_up: [0.58, 0.01, 523, 0.008, 0.05, 0.24, 0, 1.0, 16, 0, 523, 0.06, 0.08, 0.02, 0, 0, 0, 0.88, 0.02],
    mail: [0.46, 0.02, 784, 0.005, 0.025, 0.11, 0, 1.0, 6, 0, 392, 0.04, 0, 0, 0, 0, 0, 0.78, 0.015],
    equip: [0.48, 0.03, 490, 0.004, 0.02, 0.065, 1, 1.1, 18, 0, 220, 0.022, 0, 0.06, 0, 0, 0, 0.74, 0.012],
    slider_tick: [0.22, 0.05, 960, 0.002, 0.006, 0.018, 0, 1.0, 8, 0, 0, 0, 0, 0.02, 0, 0, 0, 0.5, 0.004],
  } satisfies Record<UiSfxKind, Array<number | undefined>>,

  zzfxTransients: {
    airStepPop: [0.52, 0.05, 320, 0.003, 0.025, 0.085, 0, 1.2, 48, 0, 210, 0.018, 0, 0.22, 0, 0, 0, 0.72, 0.015],
    shieldCrack: [0.58, 0.08, 1680, 0.002, 0.02, 0.095, 3, 1.6, -24, 0, 420, 0.015, 0, 0.65, 0, 0.08, 0, 0.74, 0.01],
    shieldShatter: [0.72, 0.08, 2150, 0.002, 0.05, 0.22, 3, 1.8, -18, 0, -520, 0.03, 0.045, 0.95, 0, 0.12, 0, 0.8, 0.02],
    perfectPing: [0.42, 0.02, 1175, 0.003, 0.022, 0.12, 0, 1.0, 2, 0, 588, 0.028, 0, 0, 0, 0, 0, 0.76, 0.015],
    lateTap: [0.36, 0.04, 155, 0.004, 0.02, 0.06, 1, 1.3, -18, 0, 0, 0, 0, 0.18, 0, 0, 0, 0.6, 0.01],
    lightningCrack: [0.68, 0.12, 1320, 0.002, 0.04, 0.2, 4, 2.2, -32, 4, 620, 0.02, 0.035, 1.1, 8, 0.14, 0, 0.82, 0.02],
    quickStripTick: [0.32, 0.04, 620, 0.002, 0.01, 0.035, 1, 1.0, 16, 0, 0, 0, 0, 0.04, 0, 0, 0, 0.62, 0.008],
    starSparkle: [0.44, 0.02, 1046, 0.004, 0.025, 0.14, 0, 1.0, 5, 0, 523, 0.03, 0, 0, 0, 0, 0, 0.78, 0.018],
  },
} as const;

// Maps character IDs and skill IDs to one of the 6 elemental audio roots
const CHARACTER_ELEMENT_MAP: Record<string, SkillAudioElement> = {
  nishikawa: 'lightning',
  akira: 'fire',
  celeste: 'star',
  valkyrie: 'shield',
  nc_nhan: 'fire',
  cn_nghiem: 'ice',
  hana: 'fire',
  sora: 'fire',
  kaede: 'fire',
  aoi: 'wind',
  nana: 'wind',
  hinata: 'wind',
  mio: 'star',
  tsubaki: 'star',
  shiori: 'star',
  yuki: 'ice',
  fuyumi: 'ice',
  kuroe: 'ice',
  rin: 'shield',
  kaya: 'shield',
  renka: 'shield',
};

export function resolveSkillAudioElement(
  characterId?: string | null,
  skillId?: string | null
): SkillAudioElement {
  const cKey = (characterId ?? '').toLowerCase();
  if (cKey && CHARACTER_ELEMENT_MAP[cKey]) {
    return CHARACTER_ELEMENT_MAP[cKey];
  }
  const sKey = (skillId ?? '').toLowerCase();
  if (sKey.includes('thunder') || sKey.includes('volt') || sKey.includes('lightning')) return 'lightning';
  if (sKey.includes('meteor') || sKey.includes('crimson') || sKey.includes('supernova') || sKey.includes('flame')) {
    return 'fire';
  }
  if (sKey.includes('wind') || sKey.includes('gust') || sKey.includes('gale') || sKey.includes('dash')) {
    return 'wind';
  }
  if (sKey.includes('ice') || sKey.includes('frost') || sKey.includes('crystal') || sKey.includes('chaos')) {
    return 'ice';
  }
  if (sKey.includes('wall') || sKey.includes('aegis') || sKey.includes('shield') || sKey.includes('guard')) {
    return 'shield';
  }
  return 'star';
}

export function resolveExclusiveStingerId(
  characterId?: string | null,
  rarity?: CharacterRarity
): ExclusiveStingerId | null {
  const key = (characterId ?? '').toLowerCase();
  if (
    key === 'nishikawa' ||
    key === 'akira' ||
    key === 'celeste' ||
    key === 'valkyrie' ||
    key === 'nc_nhan' ||
    key === 'cn_nghiem'
  ) {
    return key;
  }
  if (rarity === 'S+' || rarity === 'SS') {
    // Deterministic fallback for any future S+/SS character
    return rarity === 'SS' ? 'nc_nhan' : 'akira';
  }
  return null;
}

export function uiKindToSfxEventId(kind: UiSfxKind): SfxEventId {
  switch (kind) {
    case 'hover':
      return 'ui_hover';
    case 'confirm':
      return 'ui_confirm';
    case 'tab':
      return 'ui_tab';
    case 'back':
      return 'ui_back';
    case 'open_modal':
      return 'ui_open';
    case 'close_modal':
      return 'ui_close';
    case 'error':
      return 'ui_error';
    case 'reward':
      return 'ui_reward';
    case 'upgrade':
    case 'level_up':
      return 'ui_level_up';
    case 'mail':
      return 'ui_mail';
    case 'equip':
      return 'ui_equip';
    case 'slider_tick':
      return 'ui_slider_tick';
    case 'click':
    default:
      return 'ui_click';
  }
}

// Data-driven vocal profile catalog for named characters so each athlete has a distinctive Kiai voice
const VOICE_PROFILE_CATALOG: Record<string, Omit<CharacterVoiceProfile, 'characterId'>> = {
  hana: { basePitchHz: 308, formantScale: 1.06, breathiness: 0.15, attackSharpness: 1.15, timbre: 'energetic' },
  mio: { basePitchHz: 332, formantScale: 1.1, breathiness: 0.12, attackSharpness: 1.0, timbre: 'bright' },
  rin: { basePitchHz: 256, formantScale: 0.96, breathiness: 0.18, attackSharpness: 1.22, timbre: 'fierce' },
  sora: { basePitchHz: 268, formantScale: 0.98, breathiness: 0.16, attackSharpness: 1.25, timbre: 'fierce' },
  yuki: { basePitchHz: 294, formantScale: 1.03, breathiness: 0.22, attackSharpness: 0.92, timbre: 'cool' },
  kaya: { basePitchHz: 244, formantScale: 0.93, breathiness: 0.2, attackSharpness: 1.18, timbre: 'alto' },
  aoi: { basePitchHz: 318, formantScale: 1.07, breathiness: 0.14, attackSharpness: 1.12, timbre: 'bright' },
  nana: { basePitchHz: 342, formantScale: 1.12, breathiness: 0.13, attackSharpness: 1.04, timbre: 'energetic' },
  kuroe: { basePitchHz: 252, formantScale: 0.95, breathiness: 0.24, attackSharpness: 1.08, timbre: 'cool' },
  akira: { basePitchHz: 274, formantScale: 0.99, breathiness: 0.16, attackSharpness: 1.3, timbre: 'fierce' },
  celeste: { basePitchHz: 312, formantScale: 1.05, breathiness: 0.19, attackSharpness: 0.96, timbre: 'regal' },
  valkyrie: { basePitchHz: 248, formantScale: 0.94, breathiness: 0.15, attackSharpness: 1.28, timbre: 'regal' },
  nishikawa: { basePitchHz: 262, formantScale: 0.95, breathiness: 0.17, attackSharpness: 1.35, timbre: 'fierce' },
  nc_nhan: { basePitchHz: 266, formantScale: 0.97, breathiness: 0.16, attackSharpness: 1.32, timbre: 'fierce' },
  cn_nghiem: { basePitchHz: 288, formantScale: 1.02, breathiness: 0.18, attackSharpness: 1.14, timbre: 'cool' },
  kaede: { basePitchHz: 282, formantScale: 1.01, breathiness: 0.15, attackSharpness: 1.22, timbre: 'energetic' },
  hinata: { basePitchHz: 328, formantScale: 1.09, breathiness: 0.14, attackSharpness: 1.08, timbre: 'bright' },
  renka: { basePitchHz: 258, formantScale: 0.96, breathiness: 0.19, attackSharpness: 1.16, timbre: 'alto' },
  shiori: { basePitchHz: 296, formantScale: 1.03, breathiness: 0.21, attackSharpness: 1.05, timbre: 'cool' },
  tsubaki: { basePitchHz: 305, formantScale: 1.04, breathiness: 0.17, attackSharpness: 0.98, timbre: 'regal' },
  fuyumi: { basePitchHz: 264, formantScale: 0.97, breathiness: 0.22, attackSharpness: 1.1, timbre: 'cool' },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getCharacterVoiceProfile(
  characterId: string,
  role?: PlayerRole,
  rarity?: CharacterRarity
): CharacterVoiceProfile {
  const key = characterId.toLowerCase();
  const preset = VOICE_PROFILE_CATALOG[key];
  if (preset) {
    return { characterId, ...preset };
  }

  const h = hashString(key || 'default');
  const normA = (h % 1000) / 1000;
  const normB = ((h >>> 10) % 1000) / 1000;

  const roleBasePitch = role === 'S' ? 316 : role === 'MB' ? 256 : 284;
  const raritySharpness =
    rarity === 'SS' || rarity === 'S+' ? 1.28 : rarity === 'S' ? 1.18 : 1.05;

  const timbres: VoiceTimbre[] = ['bright', 'energetic', 'cool', 'fierce', 'alto', 'regal'];
  return {
    characterId,
    basePitchHz: Math.round(roleBasePitch + (normA - 0.5) * 44),
    formantScale: Number((0.95 + normB * 0.15).toFixed(3)),
    breathiness: Number((0.12 + normA * 0.12).toFixed(3)),
    attackSharpness: Number((raritySharpness + (normB - 0.5) * 0.15).toFixed(3)),
    timbre: timbres[h % timbres.length],
  };
}

/**
 * Converts a court world X coordinate into a stereo pan value (-maxPan..+maxPan).
 */
export function worldXToStereoPan(worldX?: number): number {
  if (typeof worldX !== 'number' || !Number.isFinite(worldX)) return 0;
  const norm = (worldX / AUDIO_CONFIG.panning.worldWidth) * 2 - 1;
  return Math.max(-1, Math.min(1, norm)) * AUDIO_CONFIG.panning.maxPan;
}

/**
 * Computes gentle distance attenuation (1.0 near camera focus -> 1 - maxAtten at far side).
 */
export function computeDistanceAttenuation(worldX?: number, cameraCenterX: number = 640): number {
  if (typeof worldX !== 'number' || !Number.isFinite(worldX)) return 1.0;
  const distNorm = Math.min(1, Math.abs(worldX - cameraCenterX) / (AUDIO_CONFIG.panning.worldWidth * 0.65));
  return 1 - distNorm * AUDIO_CONFIG.voicePool.distanceAttenuationMax;
}
