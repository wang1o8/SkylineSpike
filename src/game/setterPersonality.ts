import type { SetStyle } from './types';

// Setter Personality system inspired by The Spike Cross:
// Each Setter has a signature setting habit (high net-hugger, fast MB conductor,
// deep 3m pipe architect, or deceptive 2nd-touch dumper) so players read their own
// Setter's rhythm when timing their spike approach.

export type SetterPersonalityId = 'high_net' | 'quick_mb' | 'deep_pipe' | 'tricky_dump';

export interface SetterPersonalityProfile {
  id: SetterPersonalityId;
  name: string;
  calloutLabel: string;
  calloutColor: string;
  /** Horizontal shift from default target X (positive = closer to net, negative = deeper toward 3m line). */
  targetNetShiftPx: number;
  /** Flight time delta in seconds (positive = loftier high arc, negative = faster tempo). */
  arcTimeDeltaSec: number;
  /** Target apex height delta in px (negative = higher Y on canvas, positive = lower tighter set). */
  targetHeightDeltaPx: number;
  /** Additive AI score weights per SetStyle so each Setter visibly favors their signature tempo. */
  styleWeights: Record<SetStyle, number>;
  /** Extra probability (0..1) that an AI Setter sneaks a 2nd-touch Setter Dump when front gap is open. */
  dumpChanceBonus: number;
}

export const SETTER_PERSONALITIES: Readonly<Record<SetterPersonalityId, SetterPersonalityProfile>> = {
  high_net: {
    id: 'high_net',
    name: 'Chuyền Cao Sát Lưới',
    calloutLabel: 'HIGH SET!',
    calloutColor: '#FFE066',
    targetNetShiftPx: 34,
    arcTimeDeltaSec: 0.14,
    targetHeightDeltaPx: -34,
    styleWeights: { open: 28, quick: -6, pipe: -8, fast: 4 },
    dumpChanceBonus: 0.04,
  },
  quick_mb: {
    id: 'quick_mb',
    name: 'Chuyền Nhanh MB',
    calloutLabel: 'QUICK TEMPO!',
    calloutColor: '#38D9FF',
    targetNetShiftPx: 18,
    arcTimeDeltaSec: -0.11,
    targetHeightDeltaPx: 16,
    styleWeights: { open: -6, quick: 34, pipe: -4, fast: 20 },
    dumpChanceBonus: 0.08,
  },
  deep_pipe: {
    id: 'deep_pipe',
    name: 'Chuyền Sâu Vạch 3m',
    calloutLabel: '3M PIPE SET!',
    calloutColor: '#A78BFA',
    targetNetShiftPx: -48,
    arcTimeDeltaSec: 0.06,
    targetHeightDeltaPx: -12,
    styleWeights: { open: 6, quick: -10, pipe: 34, fast: 6 },
    dumpChanceBonus: 0.02,
  },
  tricky_dump: {
    id: 'tricky_dump',
    name: 'Chuyền Bẫy Bước 2',
    calloutLabel: 'TRICKY SET!',
    calloutColor: '#FF6B93',
    targetNetShiftPx: 24,
    arcTimeDeltaSec: -0.04,
    targetHeightDeltaPx: -4,
    styleWeights: { open: 4, quick: 14, pipe: 8, fast: 26 },
    dumpChanceBonus: 0.34,
  },
};

export const SETTER_CHARACTER_PERSONALITY_MAP: Readonly<Record<string, SetterPersonalityId>> = {
  // High-Arc Net-Huggers
  mio: 'high_net',
  tsubaki: 'high_net',
  hinata: 'high_net',
  // Quick-Tempo MB Conductors
  haru: 'quick_mb',
  sena: 'quick_mb',
  // Deep 3m Pipe Architects
  yuki: 'deep_pipe',
  celeste: 'deep_pipe',
  // Deceptive 2nd-Touch Dumpers
  nana: 'tricky_dump',
  cn_nghiem: 'tricky_dump',
};

export function getSetterPersonalityId(characterId?: string | null): SetterPersonalityId {
  if (!characterId) return 'high_net';
  return SETTER_CHARACTER_PERSONALITY_MAP[characterId] ?? 'high_net';
}

export function getSetterPersonality(characterId?: string | null): SetterPersonalityProfile {
  return SETTER_PERSONALITIES[getSetterPersonalityId(characterId)];
}
