import type {
  ExclusiveStingerId,
  SkillAudioElement,
} from './audioConfig';

// Pre-baked Procedural SFX Buffer Bank (OfflineAudioContext + pure PCM fallback).
// Every SFX variant is rendered ONCE into an AudioBuffer and cached in memory.
// At runtime, playback ONLY creates lightweight AudioBufferSourceNode instances —
// zero on-demand oscillator/filter graph synthesis during hot 60fps gameplay.

export const SFX_BANK_SAMPLE_RATE = 32000;

export interface SfxBankStats {
  totalBuffers: number;
  totalSamples: number;
  estimatedBytes: number;
  estimatedKB: number;
  estimatedMB: number;
  isWarmedUp: boolean;
  usedOfflineContext: boolean;
}

type OfflineRecipe = (ctx: OfflineAudioContext, noiseBuf: AudioBuffer) => void;

const ELEMENTS: readonly SkillAudioElement[] = [
  'fire',
  'wind',
  'lightning',
  'ice',
  'star',
  'shield',
];

const EXCLUSIVE_STINGERS: readonly ExclusiveStingerId[] = [
  'nishikawa',
  'akira',
  'celeste',
  'valkyrie',
  'nc_nhan',
  'cn_nghiem',
];

// Deterministic PRNG so each variant index produces a distinct, reproducible timbre
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSeededNoiseBuffer(
  ctx: BaseAudioContext,
  durationSec: number,
  seed: number,
  pinkWeighted: boolean = false
): AudioBuffer {
  const len = Math.max(64, Math.ceil(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const out = buf.getChannelData(0);
  const rand = mulberry32(seed);
  if (!pinkWeighted) {
    for (let i = 0; i < len; i++) out[i] = rand() * 2 - 1;
    return buf;
  }
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.996 * b0 + w * 0.032;
    b1 = 0.984 * b1 + w * 0.036;
    b2 = 0.945 * b2 + w * 0.052;
    out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.018) * 1.35));
  }
  return buf;
}

// Helper primitives used inside OfflineAudioContext recipes
function addSweepTone(
  ctx: OfflineAudioContext,
  type: OscillatorType,
  startHz: number,
  endHz: number,
  startTime: number,
  durSec: number,
  peakGain: number,
  options?: { attackSec?: number; lowpassHz?: number; highpassHz?: number; dest?: AudioNode }
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t0 = Math.max(0, startTime);
  const atk = Math.min(durSec * 0.45, options?.attackSec ?? 0.004);
  osc.frequency.setValueAtTime(Math.max(20, startHz), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), t0 + durSec);

  gain.gain.setValueAtTime(0.0005, t0);
  gain.gain.linearRampToValueAtTime(Math.max(0.001, peakGain), t0 + atk);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + durSec);

  let tail: AudioNode = osc;
  if (options?.highpassHz) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(options.highpassHz, t0);
    tail.connect(hp);
    tail = hp;
  }
  if (options?.lowpassHz) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(options.lowpassHz, t0);
    tail.connect(lp);
    tail = lp;
  }
  tail.connect(gain);
  gain.connect(options?.dest ?? ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durSec + 0.01);
}

function addFilteredNoise(
  ctx: OfflineAudioContext,
  noiseBuf: AudioBuffer,
  filterType: BiquadFilterType,
  startHz: number,
  endHz: number,
  q: number,
  startTime: number,
  durSec: number,
  peakGain: number,
  options?: { attackSec?: number; dest?: AudioNode }
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const flt = ctx.createBiquadFilter();
  flt.type = filterType;
  const t0 = Math.max(0, startTime);
  const atk = Math.min(durSec * 0.45, options?.attackSec ?? 0.005);
  flt.frequency.setValueAtTime(Math.max(40, startHz), t0);
  if (Math.abs(endHz - startHz) > 1) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t0 + durSec);
  }
  flt.Q.setValueAtTime(q, t0);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0005, t0);
  gain.gain.linearRampToValueAtTime(Math.max(0.001, peakGain), t0 + atk);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + durSec);

  src.connect(flt);
  flt.connect(gain);
  gain.connect(options?.dest ?? ctx.destination);
  src.start(t0);
  src.stop(t0 + durSec + 0.01);
}

/**
 * Synthesizes authentic Mikasa-style hollow leather volleyball acoustics:
 * dual bladder cavity modes (~185Hz fundamental + ~420Hz air overtone)
 * plus an ultra-crisp 1.2ms palm/forearm leather slap transient.
 */
function addVolleyballBody(
  ctx: OfflineAudioContext,
  noiseBuf: AudioBuffer,
  opts: {
    det: number;
    cavityGain: number;
    slapGain: number;
    fundamentalHz?: number;
    overtoneHz?: number;
    durSec?: number;
    slapCenterHz?: number;
  }
): void {
  const f0 = (opts.fundamentalHz ?? 188) * opts.det;
  const f1 = (opts.overtoneHz ?? 420) * opts.det;
  const dur = opts.durSec ?? 0.13;
  // Hollow bladder fundamental pitch drop
  addSweepTone(ctx, 'sine', f0, f0 * 0.48, 0, dur, opts.cavityGain, {
    attackSec: 0.0018,
    lowpassHz: 1100,
  });
  // Secondary air-chamber hollow ring (gives volleyball its recognizable "boing/pop" timbre)
  addSweepTone(ctx, 'triangle', f1, f1 * 0.62, 0, dur * 0.56, opts.cavityGain * 0.44, {
    attackSec: 0.0015,
    lowpassHz: 1850,
  });
  // Ultra-tight palm-on-leather slap transient
  addFilteredNoise(
    ctx,
    noiseBuf,
    'bandpass',
    (opts.slapCenterHz ?? 2650) * opts.det,
    (opts.slapCenterHz ?? 2650) * 0.48 * opts.det,
    1.15,
    0,
    Math.min(0.055, dur * 0.45),
    opts.slapGain,
    { attackSec: 0.0012 }
  );
}

/**
 * Adds short Japanese high-school gymnasium early reflections (+18ms & +37ms)
 * so hard spikes, serves, digs, and kill blocks sit naturally in an indoor court.
 */
function addGymEarlyReflections(
  ctx: OfflineAudioContext,
  noiseBuf: AudioBuffer,
  det: number,
  amount: number
): void {
  if (amount <= 0.01) return;
  addFilteredNoise(ctx, noiseBuf, 'bandpass', 1120 * det, 680 * det, 1.35, 0.018, 0.075, amount * 0.24, {
    attackSec: 0.006,
  });
  addFilteredNoise(ctx, noiseBuf, 'lowpass', 780 * det, 420 * det, 1.1, 0.037, 0.11, amount * 0.16, {
    attackSec: 0.01,
  });
}

interface RecipeDescriptor {
  key: string;
  durationSec: number;
  channels?: 1 | 2;
  seed: number;
  pinkNoise?: boolean;
  recipe: OfflineRecipe;
}

/**
 * Builds the complete declarative registry of all pre-baked SFX recipes.
 */
function buildRecipeCatalog(): RecipeDescriptor[] {
  const list: RecipeDescriptor[] = [];
  const push = (
    key: string,
    durationSec: number,
    seed: number,
    recipe: OfflineRecipe,
    opts?: { channels?: 1 | 2; pinkNoise?: boolean }
  ) => {
    list.push({
      key,
      durationSec,
      seed,
      recipe,
      channels: opts?.channels ?? 1,
      pinkNoise: opts?.pinkNoise ?? false,
    });
  };

  // =========================================================================
  // 1. BALL & MATCH SFX (all major hits have >= 3 distinct baked variants)
  // =========================================================================

  // Serve Light (underhand / float) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`serve_light:${v}`, 0.21, 101 + v * 17, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.46,
        slapGain: 0.36,
        fundamentalHz: 196,
        overtoneHz: 435,
        durSec: 0.14,
        slapCenterHz: 2250,
      });
      addGymEarlyReflections(ctx, n, det, 0.48);
    });
  }

  // Serve Jump (power jump serve) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`serve_jump:${v}`, 0.3, 121 + v * 19, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.62,
        slapGain: 0.6,
        fundamentalHz: 235,
        overtoneHz: 490,
        durSec: 0.19,
        slapCenterHz: 2850,
      });
      addSweepTone(ctx, 'sine', 118 * det, 36, 0, 0.23, 0.52);
      addFilteredNoise(ctx, n, 'highpass', 1450, 3400, 1.05, 0.012, 0.17, 0.28);
      addGymEarlyReflections(ctx, n, det, 0.85);
    });
  }

  // Receive Clean (solid cushioned forearm pass) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`receive_clean:${v}`, 0.17, 141 + v * 13, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.48,
        slapGain: 0.24,
        fundamentalHz: 168,
        overtoneHz: 370,
        durSec: 0.125,
        slapCenterHz: 1250,
      });
      addGymEarlyReflections(ctx, n, det, 0.35);
    });
  }

  // Receive Heavy (high-velocity spike dig on forearms, 110+ km/h) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`receive_heavy:${v}`, 0.24, 151 + v * 17, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.62,
        slapGain: 0.44,
        fundamentalHz: 154,
        overtoneHz: 355,
        durSec: 0.17,
        slapCenterHz: 1780,
      });
      addSweepTone(ctx, 'sine', 104 * det, 44, 0, 0.16, 0.46, { lowpassHz: 420 });
      addGymEarlyReflections(ctx, n, det, 0.72);
    });
  }

  // Receive Mishit (off-arm / bad timing / hollow slap) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.94 + v * 0.06;
    push(`receive_mishit:${v}`, 0.19, 161 + v * 23, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 245 * det, 98 * det, 0, 0.11, 0.36, { lowpassHz: 1400 });
      addSweepTone(ctx, 'sawtooth', 142 * det, 68 * det, 0.012, 0.13, 0.18, { lowpassHz: 540 });
      addFilteredNoise(ctx, n, 'bandpass', 1520 * det, 700, 2.5, 0, 0.09, 0.34);
      addGymEarlyReflections(ctx, n, det, 0.3);
    });
  }

  // Set Soft (crisp double fingertip pop + subtle bladder ring) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.97 + v * 0.03;
    push(`set_soft:${v}`, 0.13, 181 + v * 11, (ctx, n) => {
      addSweepTone(ctx, 'sine', 268 * det, 152 * det, 0, 0.065, 0.34);
      addSweepTone(ctx, 'sine', 362 * det, 224 * det, 0.015, 0.058, 0.24);
      addFilteredNoise(ctx, n, 'bandpass', 1820 * det, 1260, 2.3, 0, 0.038, 0.2, { attackSec: 0.0015 });
    });
  }

  // Tip Soft (delicate feint push) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`tip_soft:${v}`, 0.11, 201 + v * 11, (ctx, n) => {
      addSweepTone(ctx, 'sine', 345 * det, 212 * det, 0, 0.068, 0.29);
      addFilteredNoise(ctx, n, 'bandpass', 2020 * det, 1340, 2.6, 0, 0.034, 0.18);
    });
  }

  // Roll Shot (topspin brush) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`roll_shot:${v}`, 0.18, 221 + v * 13, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.4,
        slapGain: 0.32,
        fundamentalHz: 215,
        overtoneHz: 455,
        durSec: 0.12,
        slapCenterHz: 2300,
      });
      addGymEarlyReflections(ctx, n, det, 0.38);
    });
  }

  // Spike Normal (Tier 1: Hollow Bladder Thump + Sharp Leather Slap + Light Wind + Gym Slapback) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`spike_normal:${v}`, 0.23, 241 + v * 19, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.56,
        slapGain: 0.5,
        fundamentalHz: 212,
        overtoneHz: 465,
        durSec: 0.15,
        slapCenterHz: 2450,
      });
      // Crisp air cut
      addFilteredNoise(ctx, n, 'bandpass', 980, 2550 * det, 1.1, 0.008, 0.12, 0.23);
      addGymEarlyReflections(ctx, n, det, 0.68);
    });
  }

  // Spike Heavy / Perfect Spike (Tier 2: Explosive Cannon Thump + Palm Crack + Hollow Snap + Gym Tail) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`spike_heavy:${v}`, 0.3, 261 + v * 23, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.66,
        slapGain: 0.66,
        fundamentalHz: 242,
        overtoneHz: 515,
        durSec: 0.2,
        slapCenterHz: 3050,
      });
      // Deep sub-bass punch
      addSweepTone(ctx, 'triangle', 195 * det, 42 * det, 0, 0.22, 0.58);
      addSweepTone(ctx, 'sine', 112 * det, 34, 0, 0.23, 0.54);
      // Fast wind whip + harmonic ring
      addFilteredNoise(ctx, n, 'bandpass', 1280, 3850 * det, 0.85, 0.01, 0.19, 0.36);
      addSweepTone(ctx, 'sine', 1080 * det, 1680 * det, 0, 0.085, 0.15);
      addGymEarlyReflections(ctx, n, det, 1.0);
    });
  }

  // Spike Skill (Tier 3: Sub-Bass Cannon + Hyper Palm Crack + Explosive Rip + Coliseum Echo) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`spike_skill:${v}`, 0.38, 281 + v * 29, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.68,
        slapGain: 0.7,
        fundamentalHz: 256,
        overtoneHz: 540,
        durSec: 0.24,
        slapCenterHz: 3350,
      });
      // Sub-bass body impact
      addSweepTone(ctx, 'sawtooth', 300 * det, 34, 0, 0.29, 0.46, { lowpassHz: 600 });
      addSweepTone(ctx, 'sine', 94 * det, 29, 0, 0.31, 0.56);
      // High-velocity air rip
      addFilteredNoise(ctx, n, 'highpass', 1550, 4700, 0.9, 0.012, 0.24, 0.38);
      addSweepTone(ctx, 'sine', 1360 * det, 2500 * det, 0, 0.13, 0.19);
      addGymEarlyReflections(ctx, n, det, 1.15);
    });
  }

  // Block Hit (solid double-hand roof contact + hollow rebound) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`block_hit:${v}`, 0.2, 301 + v * 17, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.54,
        slapGain: 0.42,
        fundamentalHz: 158,
        overtoneHz: 365,
        durSec: 0.145,
        slapCenterHz: 1550,
      });
      addSweepTone(ctx, 'square', 114 * det, 50 * det, 0, 0.12, 0.24, { lowpassHz: 460 });
      addGymEarlyReflections(ctx, n, det, 0.65);
    });
  }

  // Block Kill (stiff SHUT DOWN roof wall + deep slam punch + gym slapback) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`block_kill:${v}`, 0.29, 321 + v * 19, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.64,
        slapGain: 0.56,
        fundamentalHz: 168,
        overtoneHz: 390,
        durSec: 0.18,
        slapCenterHz: 2150,
      });
      addSweepTone(ctx, 'square', 175 * det, 42, 0, 0.21, 0.46, { lowpassHz: 520 });
      addSweepTone(ctx, 'sine', 92 * det, 32, 0, 0.24, 0.58);
      addSweepTone(ctx, 'sine', 820 * det, 1320 * det, 0, 0.11, 0.16);
      addGymEarlyReflections(ctx, n, det, 1.05);
    });
  }

  // Net Hit (wire tension cord twang + crisp nylon mesh flutter) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.94 + v * 0.06;
    push(`net_hit:${v}`, 0.21, 341 + v * 13, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 355 * det, 152 * det, 0, 0.085, 0.28);
      addSweepTone(ctx, 'sine', 540 * det, 310 * det, 0.008, 0.12, 0.14);
      addFilteredNoise(ctx, n, 'bandpass', 690 * det, 390, 2.2, 0, 0.16, 0.36);
      addFilteredNoise(ctx, n, 'bandpass', 1420 * det, 920, 2.8, 0.02, 0.11, 0.16);
    });
  }

  // Floor In (crisp resonant indoor maple court bounce) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`floor_in:${v}`, 0.24, 361 + v * 17, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 178 * det, 42, 0, 0.2, 0.58);
      addSweepTone(ctx, 'sine', 310 * det, 115 * det, 0, 0.07, 0.22);
      addFilteredNoise(ctx, n, 'bandpass', 1050 * det, 520, 1.5, 0, 0.085, 0.34);
    });
  }

  // Floor Out (dull rubber/mat thud outside boundary lines) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`floor_out:${v}`, 0.2, 381 + v * 19, (ctx, n) => {
      addSweepTone(ctx, 'sine', 112 * det, 38, 0, 0.16, 0.44, { lowpassHz: 340 });
      addFilteredNoise(ctx, n, 'lowpass', 460 * det, 180, 1.2, 0, 0.09, 0.28);
    });
  }

  // Ball Out (distinct low 2-tone out-of-bounds cue) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.98 + v * 0.02;
    push(`ball_out:${v}`, 0.28, 401 + v * 13, (ctx) => {
      addSweepTone(ctx, 'triangle', 310 * det, 240 * det, 0, 0.11, 0.24, { lowpassHz: 1100 });
      addSweepTone(ctx, 'triangle', 220 * det, 165 * det, 0.1, 0.16, 0.28, { lowpassHz: 950 });
    });
  }

  // Footstep (light sneaker tap on court - 4 variants, 90ms cooldown)
  for (let v = 0; v < 4; v++) {
    const det = 0.93 + v * 0.05;
    push(`footstep:${v}`, 0.07, 421 + v * 11, (ctx, n) => {
      addSweepTone(ctx, 'sine', 128 * det, 56 * det, 0, 0.045, 0.22);
      addFilteredNoise(ctx, n, 'bandpass', 920 * det, 540, 2.0, 0, 0.035, 0.16);
    });
  }

  // Shoe Squeak (smoother dual-formant rubber-on-maple chirp — warm & non-fatiguing - 4 variants)
  for (let v = 0; v < 4; v++) {
    const det = 0.92 + v * 0.055;
    push(`shoe_squeak:${v}`, 0.1, 441 + v * 17, (ctx, n) => {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1920 * det, 0);
      osc.frequency.exponentialRampToValueAtTime(2880 * det, 0.036);
      osc.frequency.exponentialRampToValueAtTime(2150 * det, 0.088);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2420 * det, 0);
      bp.Q.setValueAtTime(3.6, 0);
      g.gain.setValueAtTime(0.0005, 0);
      g.gain.linearRampToValueAtTime(0.18, 0.014);
      g.gain.exponentialRampToValueAtTime(0.0005, 0.092);
      osc.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      osc.start(0);
      osc.stop(0.096);
      addFilteredNoise(ctx, n, 'bandpass', 2450 * det, 1750 * det, 3.4, 0.004, 0.065, 0.08);
    });
  }

  // Jump Light - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`jump_light:${v}`, 0.13, 461 + v * 13, (ctx, n) => {
      addSweepTone(ctx, 'sine', 195 * det, 440 * det, 0, 0.1, 0.22);
      addFilteredNoise(ctx, n, 'bandpass', 1450 * det, 2200 * det, 1.5, 0, 0.08, 0.14);
    });
  }

  // Air Step (double-jump mid-air pop) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`air_step:${v}`, 0.15, 481 + v * 17, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 320 * det, 920 * det, 0, 0.11, 0.34);
      addFilteredNoise(ctx, n, 'bandpass', 2200 * det, 3600 * det, 1.2, 0, 0.095, 0.32);
    });
  }

  // Dive Save (knee-pad thump + smooth fabric hardwood slide + cushioned leather pop) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.95 + v * 0.05;
    push(`dive_save:${v}`, 0.3, 501 + v * 19, (ctx, n) => {
      addVolleyballBody(ctx, n, {
        det,
        cavityGain: 0.42,
        slapGain: 0.28,
        fundamentalHz: 150,
        overtoneHz: 340,
        durSec: 0.12,
        slapCenterHz: 1450,
      });
      addSweepTone(ctx, 'sine', 132 * det, 44, 0.01, 0.14, 0.44);
      addFilteredNoise(ctx, n, 'bandpass', 1520 * det, 520, 1.25, 0.015, 0.25, 0.34, { attackSec: 0.018 });
      addGymEarlyReflections(ctx, n, det, 0.48);
    });
  }

  // Shield Crack & Shield Shatter - 3 variants each
  for (let v = 0; v < 3; v++) {
    const det = 0.94 + v * 0.06;
    push(`shield_crack:${v}`, 0.14, 521 + v * 13, (ctx, n) => {
      addFilteredNoise(ctx, n, 'highpass', 2400 * det, 4200 * det, 1.8, 0, 0.09, 0.42, { attackSec: 0.002 });
      addSweepTone(ctx, 'triangle', 1750 * det, 980 * det, 0, 0.07, 0.22);
    });
    push(`shield_shatter:${v}`, 0.32, 541 + v * 17, (ctx, n) => {
      addFilteredNoise(ctx, n, 'highpass', 2800 * det, 5200 * det, 1.4, 0, 0.24, 0.56, { attackSec: 0.002 });
      [2150, 2980, 3860, 4720].forEach((hz, idx) => {
        addSweepTone(ctx, 'sine', hz * det, hz * 0.86 * det, idx * 0.026, 0.16, 0.2);
      });
      addSweepTone(ctx, 'square', 220 * det, 55, 0, 0.16, 0.26, { lowpassHz: 600 });
    });
  }

  // Timing Perfect & Timing Bad - 3 variants each
  for (let v = 0; v < 3; v++) {
    const det = 0.98 + v * 0.02;
    push(`timing_perfect:${v}`, 0.16, 561 + v * 11, (ctx) => {
      addSweepTone(ctx, 'sine', 1174.66 * det, 1174.66 * det, 0, 0.1, 0.26);
      addSweepTone(ctx, 'sine', 1760.0 * det, 1760.0 * det, 0.028, 0.12, 0.22);
    });
    push(`timing_bad:${v}`, 0.1, 581 + v * 11, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 165 * det, 108 * det, 0, 0.08, 0.26, { lowpassHz: 480 });
      addFilteredNoise(ctx, n, 'lowpass', 520, 240, 1.2, 0, 0.05, 0.14);
    });
  }

  // Micro Particle Tick (40ms cooldown) - 3 variants
  for (let v = 0; v < 3; v++) {
    const det = 0.92 + v * 0.08;
    push(`particle_tick:${v}`, 0.045, 601 + v * 7, (ctx, n) => {
      addSweepTone(ctx, 'sine', 1850 * det, 2400 * det, 0, 0.032, 0.12);
      addFilteredNoise(ctx, n, 'highpass', 4200, 6200, 1.5, 0, 0.025, 0.08);
    });
  }

  // =========================================================================
  // 2. REFEREE WHISTLE, SCORING, CROWD & RALLY DRUM
  // =========================================================================

  const bakeWhistleBlast = (
    ctx: OfflineAudioContext,
    offset: number,
    dur: number,
    freqHz: number,
    gainPeak: number
  ) => {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, offset);
    lfo.frequency.setValueAtTime(34, offset);
    lfoG.gain.setValueAtTime(115, offset);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    g.gain.setValueAtTime(0.0005, offset);
    g.gain.linearRampToValueAtTime(gainPeak, offset + 0.018);
    g.gain.setValueAtTime(gainPeak * 0.9, offset + Math.max(0.03, dur - 0.065));
    g.gain.exponentialRampToValueAtTime(0.0005, offset + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    lfo.start(offset);
    osc.start(offset);
    lfo.stop(offset + dur + 0.01);
    osc.stop(offset + dur + 0.01);
  };

  for (let v = 0; v < 3; v++) {
    const fOff = (v - 1) * 45;
    push(`whistle_serve:${v}`, 0.2, 621 + v * 7, (ctx) => {
      bakeWhistleBlast(ctx, 0, 0.17, 2760 + fOff, 0.28);
    });
    push(`whistle_point:${v}`, 0.32, 641 + v * 7, (ctx) => {
      bakeWhistleBlast(ctx, 0, 0.28, 2680 + fOff, 0.32);
    });
  }
  push('whistle_match_end:0', 0.92, 661, (ctx) => {
    bakeWhistleBlast(ctx, 0, 0.16, 2680, 0.28);
    bakeWhistleBlast(ctx, 0.22, 0.16, 2680, 0.28);
    bakeWhistleBlast(ctx, 0.44, 0.44, 2740, 0.34);
  });

  // Score Point (bright uplifting 3-note chime) - 3 variants
  for (let v = 0; v < 3; v++) {
    const chords = [
      [523.25, 659.25, 783.99],
      [587.33, 739.99, 880.0],
      [523.25, 659.25, 1046.5],
    ];
    const notes = chords[v];
    push(`score_point:${v}`, 0.46, 681 + v * 11, (ctx) => {
      notes.forEach((hz, idx) => {
        addSweepTone(ctx, 'triangle', hz, hz, idx * 0.075, 0.26, 0.32, { attackSec: 0.008 });
        addSweepTone(ctx, 'sine', hz * 2, hz * 2, idx * 0.075, 0.18, 0.1, { attackSec: 0.006 });
      });
    });
  }

  // Score Lost (muted descending 2-note interval) - 3 variants
  for (let v = 0; v < 3; v++) {
    const pairs = [
      [392.0, 329.63],
      [369.99, 293.66],
      [392.0, 311.13],
    ];
    const notes = pairs[v];
    push(`score_lost:${v}`, 0.4, 701 + v * 11, (ctx) => {
      notes.forEach((hz, idx) => {
        addSweepTone(ctx, 'triangle', hz, hz * 0.98, idx * 0.1, 0.24, 0.26, { lowpassHz: 1400 });
      });
    });
  }

  // Set Point (tense rising harmonic pulse)
  push('score_set_point:0', 0.64, 721, (ctx) => {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((hz, idx) => {
      addSweepTone(ctx, 'triangle', hz, hz, idx * 0.085, 0.3, 0.28, { attackSec: 0.01 });
    });
    addSweepTone(ctx, 'sine', 110, 110, 0, 0.56, 0.24);
  });

  // Match Point (dramatic stadium brass-bell tension cue)
  push('score_match_point:0', 0.84, 731, (ctx, n) => {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((hz, idx) => {
      addSweepTone(ctx, 'sawtooth', hz, hz, idx * 0.075, 0.38, 0.16, { lowpassHz: 2200, attackSec: 0.012 });
      addSweepTone(ctx, 'triangle', hz, hz, idx * 0.075, 0.42, 0.26, { attackSec: 0.01 });
    });
    addSweepTone(ctx, 'sine', 98, 65.41, 0, 0.72, 0.34);
    addFilteredNoise(ctx, n, 'bandpass', 1800, 3400, 1.4, 0.2, 0.4, 0.12);
  });

  // Crowd Cheer (3 variants - bright stadium roar swell)
  for (let v = 0; v < 3; v++) {
    const det = 0.94 + v * 0.06;
    push(
      `crowd_cheer:${v}`,
      1.15,
      741 + v * 23,
      (ctx, n) => {
        addFilteredNoise(ctx, n, 'bandpass', 820 * det, 1680 * det, 0.85, 0, 1.05, 0.52, {
          attackSec: 0.13,
        });
        addFilteredNoise(ctx, n, 'bandpass', 1950 * det, 1250 * det, 1.2, 0.08, 0.95, 0.24, {
          attackSec: 0.15,
        });
      },
      { pinkNoise: true }
    );
  }

  // Crowd Sigh / Gasp (3 variants - descending collective "ohhh..." groan on miss/out)
  for (let v = 0; v < 3; v++) {
    const det = 0.94 + v * 0.06;
    push(
      `crowd_sigh:${v}`,
      0.95,
      761 + v * 23,
      (ctx, n) => {
        addFilteredNoise(ctx, n, 'bandpass', 1120 * det, 440 * det, 1.45, 0, 0.88, 0.44, {
          attackSec: 0.09,
        });
        addFilteredNoise(ctx, n, 'bandpass', 640 * det, 290 * det, 2.2, 0.06, 0.8, 0.26, {
          attackSec: 0.12,
        });
      },
      { pinkNoise: true }
    );
  }

  // Rally Drum Heartbeat (3 variants - tight stadium taiko/kick pulse for rally >= 6)
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`rally_drum:${v}`, 0.2, 781 + v * 13, (ctx, n) => {
      addSweepTone(ctx, 'sine', 118 * det, 44, 0, 0.16, 0.56);
      addSweepTone(ctx, 'triangle', 175 * det, 64, 0, 0.1, 0.26, { lowpassHz: 420 });
      addFilteredNoise(ctx, n, 'bandpass', 580 * det, 280, 1.6, 0, 0.055, 0.2);
    });
  }

  // =========================================================================
  // 3. 5-STAGE ELEMENTAL SKILL SFX (6 elements x 5 stages + tier layers)
  // =========================================================================
  ELEMENTS.forEach((el, elIdx) => {
    const seedBase = 1000 + elIdx * 100;

    // Stage 1: WINDUP (0.6s rising pitch charge; playbackRate scales to match windup duration)
    push(`skill_windup:${el}:0`, 0.6, seedBase + 1, (ctx, n) => {
      if (el === 'fire') {
        addSweepTone(ctx, 'sawtooth', 140, 480, 0, 0.56, 0.28, { lowpassHz: 1500, attackSec: 0.12 });
        addFilteredNoise(ctx, n, 'bandpass', 360, 1850, 1.2, 0, 0.55, 0.34, { attackSec: 0.14 });
      } else if (el === 'wind') {
        addFilteredNoise(ctx, n, 'bandpass', 480, 2900, 1.6, 0, 0.56, 0.44, { attackSec: 0.16 });
        addSweepTone(ctx, 'sine', 260, 740, 0, 0.55, 0.22, { attackSec: 0.12 });
      } else if (el === 'lightning') {
        [0, 0.12, 0.24, 0.36, 0.46].forEach((t, step) => {
          const f = 320 * Math.pow(1.28, step);
          addSweepTone(ctx, 'sawtooth', f, f * 1.18, t, 0.11, 0.24, { lowpassHz: 2600 });
        });
        addFilteredNoise(ctx, n, 'highpass', 2400, 4800, 1.4, 0.05, 0.5, 0.22, { attackSec: 0.1 });
      } else if (el === 'ice') {
        addSweepTone(ctx, 'sine', 740, 1980, 0, 0.55, 0.24, { attackSec: 0.1 });
        addSweepTone(ctx, 'triangle', 1110, 2640, 0.08, 0.46, 0.16, { attackSec: 0.1 });
        addFilteredNoise(ctx, n, 'highpass', 3200, 6200, 2.2, 0, 0.52, 0.18, { attackSec: 0.12 });
      } else if (el === 'star') {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) => {
          addSweepTone(ctx, 'sine', hz, hz * 1.03, i * 0.095, 0.22, 0.22, { attackSec: 0.015 });
        });
      } else {
        // shield
        addSweepTone(ctx, 'triangle', 150, 360, 0, 0.55, 0.34, { lowpassHz: 1100, attackSec: 0.12 });
        addSweepTone(ctx, 'sine', 300, 600, 0.06, 0.48, 0.22, { attackSec: 0.1 });
      }
    });

    // Stage 2: RELEASE (3 variants, sharp crisp launch)
    for (let v = 0; v < 3; v++) {
      const det = 0.96 + v * 0.04;
      push(`skill_release:${el}:${v}`, 0.22, seedBase + 10 + v * 5, (ctx, n) => {
        if (el === 'fire') {
          addSweepTone(ctx, 'sawtooth', 420 * det, 140, 0, 0.18, 0.38, { lowpassHz: 1900 });
          addFilteredNoise(ctx, n, 'bandpass', 1800 * det, 640, 0.9, 0, 0.19, 0.46, { attackSec: 0.002 });
        } else if (el === 'wind') {
          addFilteredNoise(ctx, n, 'bandpass', 2800 * det, 900, 1.3, 0, 0.2, 0.48, { attackSec: 0.003 });
          addSweepTone(ctx, 'sine', 880 * det, 360 * det, 0, 0.16, 0.24);
        } else if (el === 'lightning') {
          addSweepTone(ctx, 'sawtooth', 1480 * det, 380 * det, 0, 0.12, 0.34, { lowpassHz: 3400 });
          addSweepTone(ctx, 'square', 680 * det, 220 * det, 0.02, 0.14, 0.22, { lowpassHz: 1800 });
          addFilteredNoise(ctx, n, 'highpass', 3000, 5400, 1.2, 0, 0.14, 0.36, { attackSec: 0.001 });
        } else if (el === 'ice') {
          addSweepTone(ctx, 'sine', 2480 * det, 1620 * det, 0, 0.16, 0.28);
          addSweepTone(ctx, 'triangle', 1860 * det, 2940 * det, 0.01, 0.15, 0.22);
          addFilteredNoise(ctx, n, 'highpass', 3800, 6500, 2.0, 0, 0.12, 0.26);
        } else if (el === 'star') {
          addSweepTone(ctx, 'sine', 1046.5 * det, 1567.98 * det, 0, 0.16, 0.3);
          addSweepTone(ctx, 'triangle', 1567.98 * det, 2093 * det, 0.025, 0.16, 0.24);
        } else {
          // shield
          addSweepTone(ctx, 'triangle', 420 * det, 210 * det, 0, 0.18, 0.38);
          addSweepTone(ctx, 'sine', 840 * det, 630 * det, 0, 0.17, 0.26);
        }
      });
    }

    // Stage 3: FLIGHT (0.48s aerodynamic / elemental trail with subtle Doppler contour)
    push(`skill_flight:${el}:0`, 0.48, seedBase + 30, (ctx, n) => {
      if (el === 'fire') {
        addFilteredNoise(ctx, n, 'bandpass', 1450, 520, 1.0, 0, 0.45, 0.38, { attackSec: 0.05 });
        addSweepTone(ctx, 'sawtooth', 260, 135, 0, 0.42, 0.18, { lowpassHz: 950, attackSec: 0.04 });
      } else if (el === 'wind') {
        addFilteredNoise(ctx, n, 'bandpass', 2400, 680, 1.5, 0, 0.46, 0.46, { attackSec: 0.04 });
        addSweepTone(ctx, 'sine', 640, 280, 0, 0.42, 0.16, { attackSec: 0.05 });
      } else if (el === 'lightning') {
        addFilteredNoise(ctx, n, 'bandpass', 3600, 1400, 1.3, 0, 0.42, 0.34, { attackSec: 0.02 });
        addSweepTone(ctx, 'sawtooth', 920, 420, 0, 0.4, 0.16, { lowpassHz: 2400, attackSec: 0.03 });
      } else if (el === 'ice') {
        addFilteredNoise(ctx, n, 'highpass', 3400, 1900, 1.8, 0, 0.44, 0.28, { attackSec: 0.04 });
        addSweepTone(ctx, 'sine', 1920, 1180, 0, 0.4, 0.18, { attackSec: 0.04 });
      } else if (el === 'star') {
        addFilteredNoise(ctx, n, 'bandpass', 2600, 1200, 1.6, 0, 0.42, 0.24, { attackSec: 0.04 });
        addSweepTone(ctx, 'sine', 1320, 880, 0, 0.4, 0.2, { attackSec: 0.04 });
      } else {
        addFilteredNoise(ctx, n, 'bandpass', 1100, 460, 1.3, 0, 0.42, 0.3, { attackSec: 0.04 });
        addSweepTone(ctx, 'triangle', 360, 195, 0, 0.4, 0.2, { attackSec: 0.04 });
      }
    });

    // Stage 4: IMPACT STAMP (3 variants, signature crisp elemental explosion/stamp)
    for (let v = 0; v < 3; v++) {
      const det = 0.95 + v * 0.05;
      push(`skill_impact:${el}:${v}`, 0.38, seedBase + 40 + v * 7, (ctx, n) => {
        // Common punchy sub foundation
        addSweepTone(ctx, 'sine', 115 * det, 32, 0, 0.32, 0.56);
        if (el === 'fire') {
          // Fiery crackle blast
          addSweepTone(ctx, 'sawtooth', 290 * det, 44, 0, 0.3, 0.44, { lowpassHz: 920 });
          addFilteredNoise(ctx, n, 'bandpass', 1950 * det, 420, 0.75, 0, 0.32, 0.56, { attackSec: 0.002 });
          addFilteredNoise(ctx, n, 'highpass', 3200, 1800, 1.2, 0.03, 0.26, 0.28);
        } else if (el === 'wind') {
          // Sonic gale burst
          addSweepTone(ctx, 'triangle', 340 * det, 64, 0, 0.24, 0.42);
          addFilteredNoise(ctx, n, 'bandpass', 3200 * det, 520, 0.9, 0, 0.34, 0.6, { attackSec: 0.002 });
        } else if (el === 'lightning') {
          // Stepped zap + deep thunder thump
          addSweepTone(ctx, 'sawtooth', 2200 * det, 480 * det, 0, 0.075, 0.4, { lowpassHz: 4200 });
          addSweepTone(ctx, 'sawtooth', 1350 * det, 210 * det, 0.055, 0.11, 0.36, { lowpassHz: 3200 });
          addSweepTone(ctx, 'triangle', 195 * det, 34, 0, 0.34, 0.58);
          addFilteredNoise(ctx, n, 'highpass', 2600, 5200, 0.95, 0, 0.22, 0.52, { attackSec: 0.001 });
        } else if (el === 'ice') {
          // Glass fracture + crystalline bell
          addFilteredNoise(ctx, n, 'highpass', 3200 * det, 6200, 1.4, 0, 0.24, 0.52, { attackSec: 0.001 });
          [2093, 2793.8, 3520].forEach((hz, idx) => {
            addSweepTone(ctx, 'sine', hz * det, hz * 0.96 * det, idx * 0.018, 0.3, 0.24);
          });
        } else if (el === 'star') {
          // Bell burst + bright chord
          [880, 1108.73, 1318.51, 1760].forEach((hz, idx) => {
            addSweepTone(ctx, 'sine', hz * det, hz * det, idx * 0.014, 0.32, 0.24);
          });
          addFilteredNoise(ctx, n, 'highpass', 3400, 5800, 1.5, 0, 0.18, 0.3);
        } else {
          // Shield: resonant metallic clang
          [340, 512, 816, 1280].forEach((hz, idx) => {
            addSweepTone(ctx, idx % 2 === 0 ? 'triangle' : 'sine', hz * det, hz * 0.94 * det, 0, 0.34, 0.26);
          });
          addFilteredNoise(ctx, n, 'bandpass', 1800, 900, 1.2, 0, 0.15, 0.42, { attackSec: 0.002 });
        }
      });
    }

    // Stage 5: AFTERMATH (3 variants, strictly <= 0.4s: embers / gust / zap fizz / crystal / star / ring)
    for (let v = 0; v < 3; v++) {
      const det = 0.95 + v * 0.05;
      push(`skill_aftermath:${el}:${v}`, 0.36, seedBase + 70 + v * 7, (ctx, n) => {
        if (el === 'fire') {
          [0, 0.07, 0.14, 0.22].forEach((t, i) => {
            addFilteredNoise(ctx, n, 'highpass', 3200 + i * 500, 2200, 2.2, t, 0.06, 0.24 - i * 0.04);
          });
        } else if (el === 'wind') {
          addFilteredNoise(ctx, n, 'bandpass', 1600 * det, 540, 1.5, 0, 0.34, 0.26, { attackSec: 0.03 });
        } else if (el === 'lightning') {
          [0, 0.06, 0.13, 0.21].forEach((t, i) => {
            addSweepTone(ctx, 'sawtooth', (1900 - i * 260) * det, 920 * det, t, 0.045, 0.16, { lowpassHz: 3400 });
          });
        } else if (el === 'ice') {
          [2637, 3136, 3951].forEach((hz, i) => {
            addSweepTone(ctx, 'sine', hz * det, hz * det, i * 0.055, 0.18, 0.14);
          });
        } else if (el === 'star') {
          [1318.5, 1567.98, 2093, 2637].forEach((hz, i) => {
            addSweepTone(ctx, 'sine', hz * det, hz * det, i * 0.05, 0.17, 0.14);
          });
        } else {
          addSweepTone(ctx, 'sine', 640 * det, 610 * det, 0, 0.34, 0.22);
          addSweepTone(ctx, 'triangle', 960 * det, 920 * det, 0, 0.28, 0.12);
        }
      });
    }
  });

  // Tier Additive Layers (B color layer, A/S sub + harmonic shimmer)
  push('skill_tier_b:0', 0.22, 1801, (ctx) => {
    addSweepTone(ctx, 'triangle', 523.25, 783.99, 0, 0.18, 0.2);
  });
  push('skill_tier_as:0', 0.34, 1811, (ctx) => {
    addSweepTone(ctx, 'sine', 82.41, 41.2, 0, 0.28, 0.34);
    addSweepTone(ctx, 'sine', 1046.5, 1567.98, 0.01, 0.26, 0.22);
    addSweepTone(ctx, 'triangle', 1567.98, 2093.0, 0.04, 0.26, 0.18);
  });

  // =========================================================================
  // 4. EXCLUSIVE S+ / SS CHARACTER STINGERS (each <= 1.15s, 100% unique)
  // =========================================================================

  // Nishikawa (S+ Lightning): stepped high-voltage power fifth + thunder sub-drop (0.95s)
  push('stinger_nishikawa:0', 0.95, 1901, (ctx, n) => {
    const riff = [
      { t: 0.0, hz: 293.66, d: 0.12 },
      { t: 0.09, hz: 440.0, d: 0.14 },
      { t: 0.18, hz: 587.33, d: 0.18 },
      { t: 0.28, hz: 880.0, d: 0.45 },
    ];
    for (const r of riff) {
      addSweepTone(ctx, 'sawtooth', r.hz, r.hz * 1.01, r.t, r.d, 0.22, { lowpassHz: 2900 });
      addSweepTone(ctx, 'square', r.hz * 0.5, r.hz * 0.5, r.t, r.d, 0.12, { lowpassHz: 1100 });
    }
    addSweepTone(ctx, 'sine', 110, 32, 0.26, 0.58, 0.52);
    addFilteredNoise(ctx, n, 'highpass', 2800, 5600, 1.1, 0.24, 0.32, 0.36);
  });

  // Akira (S+ Fire): syncopated supernova major-minor blaze + flare sweep (1.02s)
  push('stinger_akira:0', 1.02, 1911, (ctx, n) => {
    const hits = [
      { t: 0.0, hz: 329.63, d: 0.16 },
      { t: 0.11, hz: 415.3, d: 0.18 },
      { t: 0.24, hz: 493.88, d: 0.24 },
      { t: 0.34, hz: 659.25, d: 0.56 },
    ];
    for (const h of hits) {
      addSweepTone(ctx, 'sawtooth', h.hz, h.hz * 0.99, h.t, h.d, 0.2, { lowpassHz: 2100 });
      addSweepTone(ctx, 'triangle', h.hz * 2, h.hz * 2, h.t, h.d * 0.8, 0.14);
    }
    addSweepTone(ctx, 'sine', 130.81, 46, 0.32, 0.55, 0.44);
    addFilteredNoise(ctx, n, 'bandpass', 1200, 2800, 0.9, 0.04, 0.45, 0.32);
  });

  // Celeste (S+ Star): ethereal celesta major-9 descending/ascending starlight cascade (1.08s)
  push('stinger_celeste:0', 1.08, 1921, (ctx) => {
    const arp = [659.25, 783.99, 987.77, 1174.66, 1479.98, 1975.53];
    arp.forEach((hz, idx) => {
      addSweepTone(ctx, 'sine', hz, hz, idx * 0.075, 0.48, 0.24, { attackSec: 0.006 });
      addSweepTone(ctx, 'triangle', hz * 2, hz * 2, idx * 0.075 + 0.01, 0.28, 0.09);
    });
    addSweepTone(ctx, 'sine', 246.94, 246.94, 0.05, 0.82, 0.2);
  });

  // Valkyrie (S+ Shield): heroic Nordic brass fifth + resonant Polaris iron gong (1.05s)
  push('stinger_valkyrie:0', 1.05, 1931, (ctx, n) => {
    const brass = [
      { t: 0.0, hz: 220.0, d: 0.45 },
      { t: 0.0, hz: 329.63, d: 0.45 },
      { t: 0.22, hz: 293.66, d: 0.72 },
      { t: 0.22, hz: 440.0, d: 0.72 },
      { t: 0.22, hz: 659.25, d: 0.65 },
    ];
    for (const b of brass) {
      addSweepTone(ctx, 'sawtooth', b.hz, b.hz, b.t, b.d, 0.15, { lowpassHz: 1550, attackSec: 0.025 });
      addSweepTone(ctx, 'triangle', b.hz, b.hz, b.t, b.d, 0.18, { attackSec: 0.02 });
    }
    // Resonant metallic gong partials
    [510, 765, 1180].forEach((hz) => {
      addSweepTone(ctx, 'sine', hz, hz * 0.97, 0.22, 0.62, 0.14);
    });
    addFilteredNoise(ctx, n, 'bandpass', 1400, 620, 1.5, 0.22, 0.22, 0.22);
  });

  // NC_Nhan (SS Crimson Execution): dark Phrygian slash + double sub pulse + phantom wind (1.12s)
  push('stinger_nc_nhan:0', 1.12, 1941, (ctx, n) => {
    const motif = [
      { t: 0.0, hz: 246.94, d: 0.15 },
      { t: 0.12, hz: 261.63, d: 0.14 }, // Phrygian b2 tension!
      { t: 0.24, hz: 369.99, d: 0.2 },
      { t: 0.36, hz: 493.88, d: 0.62 },
    ];
    for (const m of motif) {
      addSweepTone(ctx, 'sawtooth', m.hz, m.hz * 0.985, m.t, m.d, 0.22, { lowpassHz: 2400 });
      addSweepTone(ctx, 'triangle', m.hz * 0.5, m.hz * 0.5, m.t, m.d, 0.18);
    }
    // Double sub heartbeat impact
    addSweepTone(ctx, 'sine', 92, 30, 0.0, 0.24, 0.48);
    addSweepTone(ctx, 'sine', 105, 28, 0.34, 0.62, 0.56);
    addFilteredNoise(ctx, n, 'bandpass', 3200, 720, 1.0, 0.22, 0.48, 0.34);
  });

  // CN_Nghiem (SS Multiverse Tempo): crystalline Lydian bell cascade + chaotic pitch warp (1.1s)
  push('stinger_cn_nghiem:0', 1.1, 1951, (ctx, n) => {
    // Lydian #4 signature motif (F#5 over C)
    const bells = [523.25, 739.99, 987.77, 1174.66, 1479.98, 2093.0];
    bells.forEach((hz, idx) => {
      const t = idx * 0.068;
      addSweepTone(ctx, 'sine', hz, hz * (idx % 2 === 0 ? 1.02 : 0.99), t, 0.44, 0.22, {
        attackSec: 0.004,
      });
      addSweepTone(ctx, 'triangle', hz * 1.5, hz * 1.5, t, 0.24, 0.1);
    });
    addSweepTone(ctx, 'sine', 130.81, 196.0, 0.02, 0.72, 0.24);
    addFilteredNoise(ctx, n, 'highpass', 4200, 6800, 2.0, 0.1, 0.42, 0.16);
  });

  // =========================================================================
  // 5. COHESIVE UI SOUND FAMILY (warm glassy-marimba / crisp tactile family)
  // =========================================================================

  // ui_click (3v)
  for (let v = 0; v < 3; v++) {
    const det = 0.97 + v * 0.03;
    push(`ui_click:${v}`, 0.075, 2101 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 784 * det, 1046.5 * det, 0, 0.048, 0.34, { attackSec: 0.003 });
      addSweepTone(ctx, 'triangle', 1568 * det, 1318 * det, 0, 0.032, 0.14, { attackSec: 0.002 });
    });
  }

  // ui_hover (3v - very light, whisper-soft tactile tick)
  for (let v = 0; v < 3; v++) {
    const det = 0.97 + v * 0.03;
    push(`ui_hover:${v}`, 0.045, 2121 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 987.77 * det, 1174.66 * det, 0, 0.03, 0.14, { attackSec: 0.002 });
    });
  }

  // ui_tab (3v - smooth brushed page switch)
  for (let v = 0; v < 3; v++) {
    const det = 0.97 + v * 0.03;
    push(`ui_tab:${v}`, 0.085, 2141 + v * 7, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 587.33 * det, 783.99 * det, 0, 0.06, 0.26, { attackSec: 0.003 });
      addFilteredNoise(ctx, n, 'bandpass', 2200 * det, 3200, 2.0, 0, 0.04, 0.1);
    });
  }

  // ui_open & ui_close (2v each - soft ascending/descending glass swoop)
  for (let v = 0; v < 2; v++) {
    const det = 0.98 + v * 0.04;
    push(`ui_open:${v}`, 0.14, 2161 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 440 * det, 659.25 * det, 0, 0.09, 0.24, { attackSec: 0.008 });
      addSweepTone(ctx, 'sine', 659.25 * det, 880 * det, 0.035, 0.09, 0.2, { attackSec: 0.008 });
    });
    push(`ui_close:${v}`, 0.13, 2181 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 659.25 * det, 440 * det, 0, 0.085, 0.22, { attackSec: 0.006 });
      addSweepTone(ctx, 'sine', 493.88 * det, 329.63 * det, 0.03, 0.085, 0.16, { attackSec: 0.006 });
    });
  }

  // ui_confirm (3v - crisp positive 2-note interval)
  for (let v = 0; v < 3; v++) {
    const det = 0.98 + v * 0.02;
    push(`ui_confirm:${v}`, 0.16, 2201 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 659.25 * det, 659.25 * det, 0, 0.075, 0.28, { attackSec: 0.004 });
      addSweepTone(ctx, 'sine', 987.77 * det, 987.77 * det, 0.042, 0.11, 0.32, { attackSec: 0.004 });
    });
  }

  // ui_back (3v - gentle downward release)
  for (let v = 0; v < 3; v++) {
    const det = 0.98 + v * 0.02;
    push(`ui_back:${v}`, 0.11, 2221 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 587.33 * det, 440 * det, 0, 0.085, 0.24, { attackSec: 0.004 });
    });
  }

  // ui_error (2v - polite soft low double-buzz, never harsh)
  for (let v = 0; v < 2; v++) {
    const det = 0.97 + v * 0.05;
    push(`ui_error:${v}`, 0.2, 2241 + v * 7, (ctx) => {
      addSweepTone(ctx, 'triangle', 220 * det, 185 * det, 0, 0.08, 0.3, { lowpassHz: 720 });
      addSweepTone(ctx, 'triangle', 185 * det, 146.83 * det, 0.085, 0.1, 0.32, { lowpassHz: 680 });
    });
  }

  // ui_reward (2v - sparkling 3-note treasure chime)
  for (let v = 0; v < 2; v++) {
    const det = 0.99 + v * 0.02;
    push(`ui_reward:${v}`, 0.36, 2261 + v * 7, (ctx) => {
      [783.99, 987.77, 1174.66, 1567.98].forEach((hz, idx) => {
        addSweepTone(ctx, 'sine', hz * det, hz * det, idx * 0.052, 0.2, 0.26, { attackSec: 0.005 });
      });
    });
  }

  // ui_level_up (1v - heroic 4-note progression fanfare)
  push('ui_level_up:0', 0.56, 2281, (ctx) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((hz, idx) => {
      addSweepTone(ctx, 'triangle', hz, hz, idx * 0.068, 0.26, 0.28, { attackSec: 0.006 });
      addSweepTone(ctx, 'sine', hz * 2, hz * 2, idx * 0.068, 0.18, 0.11);
    });
  });

  // ui_mail (2v - warm two-chime envelope notification)
  for (let v = 0; v < 2; v++) {
    const det = 0.99 + v * 0.02;
    push(`ui_mail:${v}`, 0.26, 2301 + v * 7, (ctx) => {
      addSweepTone(ctx, 'sine', 880 * det, 880 * det, 0, 0.12, 0.28, { attackSec: 0.004 });
      addSweepTone(ctx, 'sine', 1318.51 * det, 1318.51 * det, 0.072, 0.17, 0.3, { attackSec: 0.004 });
    });
  }

  // ui_equip (2v - crisp snap + lock chime)
  for (let v = 0; v < 2; v++) {
    const det = 0.98 + v * 0.04;
    push(`ui_equip:${v}`, 0.13, 2321 + v * 7, (ctx, n) => {
      addSweepTone(ctx, 'triangle', 520 * det, 880 * det, 0, 0.08, 0.28, { attackSec: 0.003 });
      addFilteredNoise(ctx, n, 'bandpass', 2400, 1400, 2.0, 0, 0.035, 0.12);
    });
  }

  // ui_slider_tick (3v - micro tick)
  for (let v = 0; v < 3; v++) {
    const det = 0.96 + v * 0.04;
    push(`ui_slider_tick:${v}`, 0.032, 2341 + v * 5, (ctx) => {
      addSweepTone(ctx, 'sine', 1080 * det, 1220 * det, 0, 0.022, 0.14, { attackSec: 0.0015 });
    });
  }

  return list;
}

/**
 * Builds a seamless 3.2s stereo gymnasium crowd ambience bed with equal-power overlap-add
 * crossfade across the loop boundary so looping NEVER clicks or reveals a seam.
 */
export function buildSeamlessCrowdLoopBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const durSec = 3.2;
  const len = Math.floor(sr * durSec);
  const fadeLen = Math.floor(sr * 0.45);
  const buf = ctx.createBuffer(2, len, sr);

  for (let ch = 0; ch < 2; ch++) {
    const rand = mulberry32(9001 + ch * 1337);
    const totalLen = len + fadeLen;
    const raw = new Float32Array(totalLen);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let lp = 0;
    for (let i = 0; i < totalLen; i++) {
      const w = rand() * 2 - 1;
      b0 = 0.996 * b0 + w * 0.03;
      b1 = 0.985 * b1 + w * 0.034;
      b2 = 0.942 * b2 + w * 0.05;
      const pink = (b0 + b1 + b2 + w * 0.015) * 1.25;
      // Warm gymnasium resonance damping
      lp = lp * 0.72 + pink * 0.28;
      raw[i] = lp;
    }

    const out = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      if (i < fadeLen) {
        const t = i / fadeLen;
        const gainIn = Math.sin(t * Math.PI * 0.5);
        const gainOut = Math.cos(t * Math.PI * 0.5);
        out[i] = raw[i] * gainIn + raw[len + i] * gainOut;
      } else {
        out[i] = raw[i];
      }
    }
  }
  return buf;
}

/**
 * Pure-JS fallback synthesis when OfflineAudioContext is unavailable (e.g. headless Node).
 */
function buildFallbackBuffer(ctx: BaseAudioContext, desc: RecipeDescriptor): AudioBuffer {
  const sr = SFX_BANK_SAMPLE_RATE;
  const len = Math.max(64, Math.ceil(desc.durationSec * sr));
  const buf = ctx.createBuffer(desc.channels ?? 1, len, sr);
  const data = buf.getChannelData(0);
  const rand = mulberry32(desc.seed);
  const baseHz = 220 + (desc.seed % 480);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.exp(-t * (6 / Math.max(0.05, desc.durationSec)));
    data[i] = (Math.sin(2 * Math.PI * baseHz * t) * 0.6 + (rand() * 2 - 1) * 0.15) * env * 0.3;
  }
  return buf;
}

export class SfxBufferBank {
  private recipes = new Map<string, RecipeDescriptor>();
  private cache = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private crowdLoopBuffer: AudioBuffer | null = null;
  private warmUpPromise: Promise<void> | null = null;
  private isWarmedUp = false;
  private usedOfflineContext = false;

  constructor() {
    for (const r of buildRecipeCatalog()) {
      this.recipes.set(r.key, r);
    }
  }

  public getRecipeCount(): number {
    return this.recipes.size;
  }

  public hasRecipe(key: string): boolean {
    return this.recipes.has(key);
  }

  /**
   * Deterministic theoretical buffer memory footprint across all declared SFX recipes
   * (useful for audit reporting even before AudioContext starts).
   */
  public getPlannedMemoryEstimate(): {
    bufferCount: number;
    totalSamples: number;
    estimatedBytes: number;
    estimatedKB: number;
    estimatedMB: number;
  } {
    let totalSamples = 0;
    let bufferCount = 0;
    for (const r of this.recipes.values()) {
      const ch = r.channels ?? 1;
      totalSamples += Math.ceil(r.durationSec * SFX_BANK_SAMPLE_RATE) * ch;
      bufferCount += 1;
    }
    // Include seamless 3.2s stereo crowd ambience loop at 44100 Hz estimate
    totalSamples += Math.floor(3.2 * 44100) * 2;
    bufferCount += 1;
    const estimatedBytes = totalSamples * 4; // 32-bit Float PCM
    return {
      bufferCount,
      totalSamples,
      estimatedBytes,
      estimatedKB: Math.round(estimatedBytes / 1024),
      estimatedMB: Number((estimatedBytes / (1024 * 1024)).toFixed(2)),
    };
  }

  public getStats(): SfxBankStats {
    let totalSamples = 0;
    for (const buf of this.cache.values()) {
      totalSamples += buf.length * buf.numberOfChannels;
    }
    if (this.crowdLoopBuffer) {
      totalSamples += this.crowdLoopBuffer.length * this.crowdLoopBuffer.numberOfChannels;
    }
    const totalBuffers = this.cache.size + (this.crowdLoopBuffer ? 1 : 0);
    const estimatedBytes = totalSamples * 4;
    return {
      totalBuffers,
      totalSamples,
      estimatedBytes,
      estimatedKB: Math.round(estimatedBytes / 1024),
      estimatedMB: Number((estimatedBytes / (1024 * 1024)).toFixed(2)),
      isWarmedUp: this.isWarmedUp,
      usedOfflineContext: this.usedOfflineContext,
    };
  }

  public getCrowdLoop(ctx: AudioContext): AudioBuffer {
    if (!this.crowdLoopBuffer || this.crowdLoopBuffer.sampleRate !== ctx.sampleRate) {
      this.crowdLoopBuffer = buildSeamlessCrowdLoopBuffer(ctx);
    }
    return this.crowdLoopBuffer;
  }

  public getCached(key: string): AudioBuffer | null {
    return this.cache.get(key) ?? null;
  }

  /**
   * Renders a single recipe key once via OfflineAudioContext and caches it.
   */
  public async bakeKey(ctx: AudioContext, key: string): Promise<AudioBuffer | null> {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const desc = this.recipes.get(key);
    if (!desc) return null;

    const task = (async (): Promise<AudioBuffer | null> => {
      const OfflineCtx =
        typeof window !== 'undefined'
          ? window.OfflineAudioContext ||
            (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
              .webkitOfflineAudioContext
          : undefined;

      if (OfflineCtx) {
        try {
          const sr = SFX_BANK_SAMPLE_RATE;
          const length = Math.max(64, Math.ceil(desc.durationSec * sr));
          const offline = new OfflineCtx(desc.channels ?? 1, length, sr);
          const noiseBuf = createSeededNoiseBuffer(
            offline,
            desc.durationSec + 0.05,
            desc.seed,
            desc.pinkNoise
          );
          desc.recipe(offline, noiseBuf);
          const rendered = await offline.startRendering();
          this.usedOfflineContext = true;
          this.cache.set(key, rendered);
          return rendered;
        } catch {
          // Fall through to pure PCM fallback
        }
      }

      const fallback = buildFallbackBuffer(ctx, desc);
      this.cache.set(key, fallback);
      return fallback;
    })();

    this.inFlight.set(key, task);
    try {
      return await task;
    } finally {
      this.inFlight.delete(key);
    }
  }

  /**
   * Warms up ALL pre-baked AudioBuffers asynchronously in small batches right after unlock
   * so gameplay never blocks the main thread and every hit plays straight from RAM cache.
   */
  public warmUp(ctx: AudioContext): Promise<void> {
    if (this.isWarmedUp) return Promise.resolve();
    if (this.warmUpPromise) return this.warmUpPromise;

    this.getCrowdLoop(ctx);
    const keys = Array.from(this.recipes.keys());

    this.warmUpPromise = (async () => {
      const BATCH_SIZE = 10;
      for (let i = 0; i < keys.length; i += BATCH_SIZE) {
        const slice = keys.slice(i, i + BATCH_SIZE);
        await Promise.all(slice.map((k) => this.bakeKey(ctx, k)));
        // Yield briefly to avoid blocking 60fps animation frames during warm-up
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      this.isWarmedUp = true;
    })();

    return this.warmUpPromise;
  }

  public clear(): void {
    this.cache.clear();
    this.inFlight.clear();
    this.crowdLoopBuffer = null;
    this.warmUpPromise = null;
    this.isWarmedUp = false;
  }
}

export { ELEMENTS as SKILL_AUDIO_ELEMENTS, EXCLUSIVE_STINGERS };
