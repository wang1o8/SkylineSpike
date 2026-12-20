import { ALL_PLAYABLE_CHARACTERS } from './characters';
import type { CharacterRarity, GachaPullBatchResult, GachaPullResultItem } from './types';

// Toggleable debug flag exposing F3 / Recruit rarity reveal preview buttons (Preview C / B / A / S / S+)
export const DEBUG = true;
export const REVEAL_DEBUG = DEBUG;

export interface RevealDebugLayers {
  silhouette: boolean;
  halo: boolean;
  flash: boolean;
}

export const DEFAULT_REVEAL_DEBUG_LAYERS: RevealDebugLayers = {
  silhouette: true,
  halo: true,
  flash: true,
};

export interface RarityImpactConfig {
  durationSec: number;
  ballScale: number;
  ballSpinSpeed: number;
  shakeAmpPx: number;
  shakeDurationMs: number;
  hitStopMs: number;
  slowMoSec: number;
  silenceBeforeHitSec: number;
  afterimageCount: number;
  glassCrackCount: number;
  glassShardCount: number;
  cutInSweepSec: number;
  cutInHoldSec: number;
  cutInTiltDeg: number;
  impactVolume: number;
}

export interface RarityCardRevealConfig {
  durationSec: number;
  silhouetteDurationSec: number;
  flashDurationSec: number;
  flashAlpha: number;
  jumpFromTop: boolean;
  jumpDropPx: number;
  jumpDurationSec: number;
  rayCount: number;
  rayRotSpeed: number;
  starCount: number;
  starStartSec: number;
  starIntervalSec: number;
  infoStaggerSec: number;
  immediateInfo: boolean;
  chimeNotes: number;
  chimeTailSec: number;
  revealVolume: number;
}

export interface RarityRevealPalette {
  core: string;
  glow: string;
  trail: string;
  rayA: string;
  rayB: string;
  bgTop: string;
  bgBottom: string;
  label: string;
}

export interface RarityRevealConfigEntry {
  impact: RarityImpactConfig;
  reveal: RarityCardRevealConfig;
  palette: RarityRevealPalette;
}

/**
 * Centralized tuning table for Gacha Recruitment Reveal animations & WebAudio SFX.
 * Lower tiers (C/B) are fast and crisp; higher tiers (S/S+) build suspense with hit-stops,
 * slow-motion, court shockwaves, shattered glass, and diagonal cut-ins.
 */
export const REVEAL_CONFIG: {
  maxParticles: number;
  quickStripPerCardSec: number;
  rarities: Record<CharacterRarity, RarityRevealConfigEntry>;
} = {
  maxParticles: 150,
  quickStripPerCardSec: 0.4,
  rarities: {
    C: {
      impact: {
        durationSec: 0.9,
        ballScale: 1.0,
        ballSpinSpeed: 6,
        shakeAmpPx: 0,
        shakeDurationMs: 0,
        hitStopMs: 0,
        slowMoSec: 0,
        silenceBeforeHitSec: 0,
        afterimageCount: 0,
        glassCrackCount: 0,
        glassShardCount: 0,
        cutInSweepSec: 0,
        cutInHoldSec: 0,
        cutInTiltDeg: 0,
        impactVolume: 0.42,
      },
      reveal: {
        durationSec: 0.5,
        silhouetteDurationSec: 0.08,
        flashDurationSec: 0,
        flashAlpha: 0,
        jumpFromTop: false,
        jumpDropPx: 0,
        jumpDurationSec: 0,
        rayCount: 8,
        rayRotSpeed: 0.14,
        starCount: 1,
        starStartSec: 0.14,
        starIntervalSec: 0.08,
        infoStaggerSec: 0,
        immediateInfo: true,
        chimeNotes: 1,
        chimeTailSec: 0.38,
        revealVolume: 0.45,
      },
      palette: {
        core: '#EEF4FA',
        glow: '#7C90AB',
        trail: '#A6B8CE',
        rayA: 'rgba(176, 196, 222, 0.34)',
        rayB: 'rgba(124, 144, 171, 0.16)',
        bgTop: '#192336',
        bgBottom: '#293852',
        label: 'Hạng C · Cơ Bản',
      },
    },
    B: {
      impact: {
        durationSec: 0.92,
        ballScale: 1.05,
        ballSpinSpeed: 8,
        shakeAmpPx: 0,
        shakeDurationMs: 0,
        hitStopMs: 0,
        slowMoSec: 0,
        silenceBeforeHitSec: 0,
        afterimageCount: 0,
        glassCrackCount: 0,
        glassShardCount: 0,
        cutInSweepSec: 0,
        cutInHoldSec: 0,
        cutInTiltDeg: 0,
        impactVolume: 0.5,
      },
      reveal: {
        durationSec: 0.5,
        silhouetteDurationSec: 0.1,
        flashDurationSec: 0,
        flashAlpha: 0,
        jumpFromTop: false,
        jumpDropPx: 0,
        jumpDurationSec: 0,
        rayCount: 8,
        rayRotSpeed: 0.16,
        starCount: 2,
        starStartSec: 0.14,
        starIntervalSec: 0.09,
        infoStaggerSec: 0,
        immediateInfo: true,
        chimeNotes: 2,
        chimeTailSec: 0.5,
        revealVolume: 0.52,
      },
      palette: {
        core: '#DCFFF0',
        glow: '#33AF7D',
        trail: '#64DFAC',
        rayA: 'rgba(100, 223, 172, 0.38)',
        rayB: 'rgba(51, 175, 125, 0.18)',
        bgTop: '#122926',
        bgBottom: '#1F4942',
        label: 'Hạng B · Triển Vọng',
      },
    },
    A: {
      impact: {
        durationSec: 1.5,
        ballScale: 1.25,
        ballSpinSpeed: 16,
        shakeAmpPx: 4,
        shakeDurationMs: 150,
        hitStopMs: 0,
        slowMoSec: 0,
        silenceBeforeHitSec: 0,
        afterimageCount: 5,
        glassCrackCount: 0,
        glassShardCount: 0,
        cutInSweepSec: 0,
        cutInHoldSec: 0,
        cutInTiltDeg: 0,
        impactVolume: 0.68,
      },
      reveal: {
        durationSec: 0.9,
        silhouetteDurationSec: 0.24,
        flashDurationSec: 0.09,
        flashAlpha: 0.52,
        jumpFromTop: false,
        jumpDropPx: 0,
        jumpDurationSec: 0,
        rayCount: 8,
        rayRotSpeed: 0.2,
        starCount: 3,
        starStartSec: 0.28,
        starIntervalSec: 0.12,
        infoStaggerSec: 0.1,
        immediateInfo: false,
        chimeNotes: 3,
        chimeTailSec: 0.72,
        revealVolume: 0.64,
      },
      palette: {
        core: '#E4F3FF',
        glow: '#428BFF',
        trail: '#7CC0FF',
        rayA: 'rgba(124, 192, 255, 0.44)',
        rayB: 'rgba(66, 139, 255, 0.2)',
        bgTop: '#132342',
        bgBottom: '#224276',
        label: 'Hạng A · Tinh Anh',
      },
    },
    S: {
      impact: {
        durationSec: 2.4,
        ballScale: 2.0,
        ballSpinSpeed: 28,
        shakeAmpPx: 10,
        shakeDurationMs: 300,
        hitStopMs: 80,
        slowMoSec: 0.15,
        silenceBeforeHitSec: 0,
        afterimageCount: 5,
        glassCrackCount: 0,
        glassShardCount: 0,
        cutInSweepSec: 0,
        cutInHoldSec: 0,
        cutInTiltDeg: 0,
        impactVolume: 0.86,
      },
      reveal: {
        durationSec: 1.5,
        silhouetteDurationSec: 0.36,
        flashDurationSec: 0.1,
        flashAlpha: 0.78,
        jumpFromTop: true,
        jumpDropPx: 210,
        jumpDurationSec: 0.44,
        rayCount: 12,
        rayRotSpeed: 0.25,
        starCount: 4,
        starStartSec: 0.45,
        starIntervalSec: 0.13,
        infoStaggerSec: 0.1,
        immediateInfo: false,
        chimeNotes: 3,
        chimeTailSec: 1.1,
        revealVolume: 0.78,
      },
      palette: {
        core: '#FFF9D8',
        glow: '#F4B840',
        trail: '#FFE07A',
        rayA: 'rgba(255, 224, 122, 0.52)',
        rayB: 'rgba(244, 184, 64, 0.24)',
        bgTop: '#2B1F11',
        bgBottom: '#5A3D17',
        label: 'Hạng S · Ngôi Sao',
      },
    },
    'S+': {
      impact: {
        durationSec: 3.6,
        ballScale: 2.15,
        ballSpinSpeed: 34,
        shakeAmpPx: 16,
        shakeDurationMs: 500,
        hitStopMs: 120,
        slowMoSec: 0.14,
        silenceBeforeHitSec: 0.4,
        afterimageCount: 6,
        glassCrackCount: 18,
        glassShardCount: 36,
        cutInSweepSec: 0.6,
        cutInHoldSec: 0.4,
        cutInTiltDeg: 12,
        impactVolume: 1.0,
      },
      reveal: {
        durationSec: 1.5,
        silhouetteDurationSec: 0.44,
        flashDurationSec: 0.115,
        flashAlpha: 0.9,
        jumpFromTop: true,
        jumpDropPx: 245,
        jumpDurationSec: 0.48,
        rayCount: 16,
        rayRotSpeed: 0.3,
        starCount: 5,
        starStartSec: 0.48,
        starIntervalSec: 0.13,
        infoStaggerSec: 0.1,
        immediateInfo: false,
        chimeNotes: 4,
        chimeTailSec: 1.85,
        revealVolume: 0.9,
      },
      palette: {
        core: '#FFF3F7',
        glow: '#FF4F7B',
        trail: '#F4C96B',
        rayA: 'rgba(255, 118, 162, 0.56)',
        rayB: 'rgba(244, 201, 107, 0.28)',
        bgTop: '#230F21',
        bgBottom: '#55193B',
        label: 'Hạng S+ · Huyền Thoại',
      },
    },
    SS: {
      impact: {
        durationSec: 3.9,
        ballScale: 2.3,
        ballSpinSpeed: 38,
        shakeAmpPx: 20,
        shakeDurationMs: 560,
        hitStopMs: 140,
        slowMoSec: 0.16,
        silenceBeforeHitSec: 0.45,
        afterimageCount: 7,
        glassCrackCount: 22,
        glassShardCount: 44,
        cutInSweepSec: 0.65,
        cutInHoldSec: 0.45,
        cutInTiltDeg: 14,
        impactVolume: 1.0,
      },
      reveal: {
        durationSec: 1.65,
        silhouetteDurationSec: 0.48,
        flashDurationSec: 0.13,
        flashAlpha: 0.94,
        jumpFromTop: true,
        jumpDropPx: 260,
        jumpDurationSec: 0.5,
        rayCount: 20,
        rayRotSpeed: 0.34,
        starCount: 6,
        starStartSec: 0.48,
        starIntervalSec: 0.12,
        infoStaggerSec: 0.1,
        immediateInfo: false,
        chimeNotes: 5,
        chimeTailSec: 2.1,
        revealVolume: 0.95,
      },
      palette: {
        core: '#FFF1F2',
        glow: '#E11D48',
        trail: '#FFD66B',
        rayA: 'rgba(225, 29, 72, 0.64)',
        rayB: 'rgba(255, 214, 107, 0.36)',
        bgTop: '#16060B',
        bgBottom: '#4A0E1F',
        label: 'Hạng SS · Thực Thể Đa Vũ Trụ',
      },
    },
  },
};

/**
 * Builds a deterministic synthetic GachaPullBatchResult for F3 / Debug rarity reveal previews
 * without touching save state or spending currencies.
 */
export function buildPreviewBatchForRarity(
  rarity: CharacterRarity,
  count: 1 | 10 = 1
): GachaPullBatchResult {
  const tierChars = ALL_PLAYABLE_CHARACTERS.filter((c) => (c.rarity ?? 'A') === rarity);
  const leadChar = tierChars[0] ?? ALL_PLAYABLE_CHARACTERS[0];
  const lowC = ALL_PLAYABLE_CHARACTERS.filter((c) => c.rarity === 'C');
  const lowB = ALL_PLAYABLE_CHARACTERS.filter((c) => c.rarity === 'B');
  const midA = ALL_PLAYABLE_CHARACTERS.filter((c) => c.rarity === 'A');

  const results: GachaPullResultItem[] = [];
  if (count === 1) {
    results.push({
      characterId: leadChar.id,
      character: leadChar,
      rarity,
      isNew: true,
      isDuplicate: false,
      isFeatured: true,
      fragmentsGained: 0,
      triggeredPity: 'none',
    });
  } else {
    // Realistic 10-pull mix: several C/B cards (quick-strip) + A/target highest card
    for (let i = 0; i < 9; i++) {
      const pool = i % 3 === 0 ? lowB : i % 5 === 4 ? midA : lowC;
      const ch = pool[i % Math.max(1, pool.length)] ?? leadChar;
      const r: CharacterRarity = (ch.rarity as CharacterRarity) ?? 'C';
      const isNewCard = i === 2;
      results.push({
        characterId: ch.id,
        character: ch,
        rarity: r,
        isNew: isNewCard,
        isDuplicate: !isNewCard,
        isFeatured: false,
        fragmentsGained: isNewCard ? 0 : 10,
        triggeredPity: 'none',
      });
    }
    results.push({
      characterId: leadChar.id,
      character: leadChar,
      rarity,
      isNew: true,
      isDuplicate: false,
      isFeatured: true,
      fragmentsGained: 0,
      triggeredPity: 'none',
    });
  }

  return {
    ok: true,
    bannerId:
      rarity === 'SS'
        ? 'multiverse_paradox'
        : rarity === 'S+'
          ? 'starlight_legends'
          : 'midori_wind',
    count,
    results,
    highestRarity: rarity,
    gemsSpent: 0,
    coinsSpent: 0,
    ticketsSpent: 0,
    bonusFragmentsTotal: 0,
    ticketMilestoneClaimed: false,
  };
}
