import {
  AUDIO_CONFIG,
  getCharacterVoiceProfile,
  type CharacterVoiceProfile,
  type KiaiAction,
} from './audioConfig';
import type { CharacterRarity, PlayerRole } from './types';

// Pure WebAudio Formant Kiai Synthesizer (zero AI, zero external audio files, ~1ms latency).
// Inspired by Neil Thapen's Pink Trombone & jmiskovic/voicebox physical vocal-tract models:
// Combines a Rosenberg-style glottal harmonic source + breathy aspiration noise routed through
// 4 parallel swept bandpass formant resonators (F1..F4) with natural pitch contours and vibrato.

export interface KiaiFormantTarget {
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  q1: number;
  q2: number;
  q3: number;
}

export interface KiaiContourSpec {
  durationSec: number;
  attackSec: number;
  pitchStartMult: number;
  pitchPeakMult: number;
  pitchEndMult: number;
  pitchPeakAt: number; // 0..1 normalized time
  vowelStart: KiaiFormantTarget;
  vowelEnd: KiaiFormantTarget;
  breathBoost: number; // 0..1 extra aspiration / consonant burst
  grit: number; // 0..1 soft saturation intensity for fierce/extreme shouts
  vibratoHz: number;
  vibratoDepthHz: number;
  gain: number;
  secondSyllable?: {
    delaySec: number;
    durationSec: number;
    pitchStartMult: number;
    pitchEndMult: number;
    vowel: KiaiFormantTarget;
    gain: number;
  };
}

// Reference female anime vowel formants (Hz)
const VOWEL_A: KiaiFormantTarget = { f1: 860, f2: 1420, f3: 2850, f4: 3900, q1: 6.5, q2: 8.5, q3: 10 };
const VOWEL_E: KiaiFormantTarget = { f1: 560, f2: 2150, f3: 2950, f4: 4050, q1: 7.0, q2: 9.0, q3: 10.5 };
const VOWEL_I: KiaiFormantTarget = { f1: 350, f2: 2550, f3: 3250, f4: 4200, q1: 7.5, q2: 9.5, q3: 11 };
const VOWEL_O: KiaiFormantTarget = { f1: 540, f2: 980, f3: 2680, f4: 3750, q1: 6.5, q2: 8.0, q3: 9.5 };
const VOWEL_U: KiaiFormantTarget = { f1: 390, f2: 1150, f3: 2520, f4: 3650, q1: 6.8, q2: 8.2, q3: 9.5 };
const VOWEL_TENSE: KiaiFormantTarget = { f1: 440, f2: 1520, f3: 2640, f4: 3700, q1: 8.0, q2: 9.5, q3: 10 };

export const KIAI_CONTOURS: Record<KiaiAction, KiaiContourSpec> = {
  // Short energetic takeoff breath ("Hup!")
  jump: {
    durationSec: 0.125,
    attackSec: 0.014,
    pitchStartMult: 0.92,
    pitchPeakMult: 1.24,
    pitchEndMult: 1.12,
    pitchPeakAt: 0.55,
    vowelStart: VOWEL_U,
    vowelEnd: VOWEL_A,
    breathBoost: 0.42,
    grit: 0.05,
    vibratoHz: 0,
    vibratoDepthHz: 0,
    gain: 0.46,
  },
  // Crisp double-jump mid-air boost ("Hah!")
  air_step: {
    durationSec: 0.145,
    attackSec: 0.011,
    pitchStartMult: 1.05,
    pitchPeakMult: 1.38,
    pitchEndMult: 1.22,
    pitchPeakAt: 0.42,
    vowelStart: VOWEL_I,
    vowelEnd: VOWEL_A,
    breathBoost: 0.48,
    grit: 0.12,
    vibratoHz: 0,
    vibratoDepthHz: 0,
    gain: 0.54,
  },
  // Sharp volleyball spike Kiai ("Haaah!" / "Yaa!")
  spike: {
    durationSec: 0.21,
    attackSec: 0.012,
    pitchStartMult: 1.04,
    pitchPeakMult: 1.34,
    pitchEndMult: 0.96,
    pitchPeakAt: 0.28,
    vowelStart: VOWEL_E,
    vowelEnd: VOWEL_A,
    breathBoost: 0.36,
    grit: 0.24,
    vibratoHz: 5.5,
    vibratoDepthHz: 6,
    gain: 0.7,
  },
  // Fierce full-power / Thunder Spike battle cry ("HAAAAH!!")
  spike_extreme: {
    durationSec: 0.29,
    attackSec: 0.01,
    pitchStartMult: 1.12,
    pitchPeakMult: 1.48,
    pitchEndMult: 1.04,
    pitchPeakAt: 0.26,
    vowelStart: VOWEL_I,
    vowelEnd: VOWEL_A,
    breathBoost: 0.44,
    grit: 0.46,
    vibratoHz: 6.4,
    vibratoDepthHz: 9.5,
    gain: 0.86,
  },
  // Signature skill activation shout ("Sei-yaa!")
  skill: {
    durationSec: 0.24,
    attackSec: 0.012,
    pitchStartMult: 1.06,
    pitchPeakMult: 1.42,
    pitchEndMult: 1.14,
    pitchPeakAt: 0.35,
    vowelStart: VOWEL_E,
    vowelEnd: VOWEL_A,
    breathBoost: 0.38,
    grit: 0.3,
    vibratoHz: 6.0,
    vibratoDepthHz: 7.5,
    gain: 0.78,
  },
  // Firm middle-blocker wall shout ("Oos!" / "Hmph!")
  block: {
    durationSec: 0.16,
    attackSec: 0.01,
    pitchStartMult: 0.94,
    pitchPeakMult: 1.16,
    pitchEndMult: 0.84,
    pitchPeakAt: 0.25,
    vowelStart: VOWEL_O,
    vowelEnd: VOWEL_A,
    breathBoost: 0.4,
    grit: 0.32,
    vibratoHz: 0,
    vibratoDepthHz: 0,
    gain: 0.68,
  },
  // Quick focused receive call ("Un!" / "Hai!")
  receive: {
    durationSec: 0.135,
    attackSec: 0.014,
    pitchStartMult: 0.98,
    pitchPeakMult: 1.18,
    pitchEndMult: 1.05,
    pitchPeakAt: 0.4,
    vowelStart: VOWEL_A,
    vowelEnd: VOWEL_I,
    breathBoost: 0.28,
    grit: 0.08,
    vibratoHz: 0,
    vibratoDepthHz: 0,
    gain: 0.48,
  },
  // Tense diving-save exertion grunt ("Ngh!" / "Khh!")
  dive: {
    durationSec: 0.165,
    attackSec: 0.01,
    pitchStartMult: 0.86,
    pitchPeakMult: 1.06,
    pitchEndMult: 0.78,
    pitchPeakAt: 0.3,
    vowelStart: VOWEL_TENSE,
    vowelEnd: VOWEL_U,
    breathBoost: 0.62,
    grit: 0.36,
    vibratoHz: 0,
    vibratoDepthHz: 0,
    gain: 0.62,
  },
  // Bright 2-syllable rally/point celebration ("Yosh!" / "Yaa-ta!")
  cheer: {
    durationSec: 0.13,
    attackSec: 0.012,
    pitchStartMult: 1.05,
    pitchPeakMult: 1.32,
    pitchEndMult: 1.24,
    pitchPeakAt: 0.5,
    vowelStart: VOWEL_I,
    vowelEnd: VOWEL_O,
    breathBoost: 0.24,
    grit: 0.06,
    vibratoHz: 5.0,
    vibratoDepthHz: 4.5,
    gain: 0.64,
    secondSyllable: {
      delaySec: 0.11,
      durationSec: 0.17,
      pitchStartMult: 1.24,
      pitchEndMult: 1.46,
      vowel: VOWEL_A,
      gain: 0.72,
    },
  },
};

export interface ActiveVoiceSlot {
  id: number;
  characterId: string;
  action: KiaiAction;
  priority: number;
  startedAtMs: number;
  endsAtMs: number;
  stopFn?: () => void;
}

/**
 * Pure Voice Governor preventing audio chaos during rapid 6-player volleyball rallies.
 * Enforces max concurrent voices, per-character cooldowns, global minimum gap, and priority overrides.
 */
export class VoiceGovernor {
  private activeSlots: ActiveVoiceSlot[] = [];
  private lastCharTimeMs = new Map<string, number>();
  private lastGlobalTimeMs = -Infinity;
  private nextSlotId = 1;

  public prune(nowMs: number): void {
    this.activeSlots = this.activeSlots.filter((s) => s.endsAtMs > nowMs);
  }

  public getActiveCount(nowMs: number): number {
    this.prune(nowMs);
    return this.activeSlots.length;
  }

  public tryAcquire(
    characterId: string,
    action: KiaiAction,
    durationMs: number,
    nowMs: number,
    options?: { force?: boolean; isHuman?: boolean }
  ): { allowed: boolean; slotId: number } {
    this.prune(nowMs);

    const cfg = AUDIO_CONFIG.voiceGovernor;
    const basePriority = cfg.priorities[action] ?? 50;
    const priority = basePriority + (options?.isHuman ? 12 : 0) + (options?.force ? 40 : 0);

    if (!options?.force) {
      if (nowMs - this.lastGlobalTimeMs < cfg.globalMinGapMs && priority < 90) {
        return { allowed: false, slotId: -1 };
      }
      const lastChar = this.lastCharTimeMs.get(characterId) ?? -Infinity;
      if (nowMs - lastChar < cfg.perCharacterCooldownMs && priority < 95) {
        return { allowed: false, slotId: -1 };
      }
    }

    if (this.activeSlots.length >= cfg.maxConcurrentVoices) {
      // Find lowest priority active slot; preempt only if incoming voice is strictly higher
      let lowestIdx = 0;
      for (let i = 1; i < this.activeSlots.length; i++) {
        if (this.activeSlots[i].priority < this.activeSlots[lowestIdx].priority) {
          lowestIdx = i;
        }
      }
      if (priority <= this.activeSlots[lowestIdx].priority && !options?.force) {
        return { allowed: false, slotId: -1 };
      }
      const evicted = this.activeSlots.splice(lowestIdx, 1)[0];
      try {
        evicted.stopFn?.();
      } catch {
        // Ignore teardown errors
      }
    }

    const slotId = this.nextSlotId++;
    this.activeSlots.push({
      id: slotId,
      characterId,
      action,
      priority,
      startedAtMs: nowMs,
      endsAtMs: nowMs + Math.max(80, durationMs),
    });
    this.lastGlobalTimeMs = nowMs;
    this.lastCharTimeMs.set(characterId, nowMs);
    return { allowed: true, slotId };
  }

  public attachStopHandler(slotId: number, stopFn: () => void): void {
    const slot = this.activeSlots.find((s) => s.id === slotId);
    if (slot) slot.stopFn = stopFn;
  }

  public reset(): void {
    for (const slot of this.activeSlots) {
      try {
        slot.stopFn?.();
      } catch {
        // Ignore
      }
    }
    this.activeSlots = [];
    this.lastCharTimeMs.clear();
    this.lastGlobalTimeMs = -Infinity;
  }
}

/**
 * Generates a Rosenberg-style glottal pulse PeriodicWave (rich warm harmonics with natural
 * -12dB/oct vocal fold spectral rolloff) cached per AudioContext.
 */
function buildGlottalWave(ctx: AudioContext): PeriodicWave {
  const harmonics = 24;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    // Rosenberg glottal approximation: strong fundamental + smooth harmonic decay
    const rolloff = 1 / Math.pow(n, 1.38);
    const phase = n * 0.42;
    real[n] = rolloff * Math.cos(phase) * (n === 1 ? 1.15 : 1);
    imag[n] = rolloff * Math.sin(phase);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

/**
 * Builds a gentle soft-clipping waveshaper curve to add energetic anime vocal grit on fierce spikes.
 */
function buildVocalGritCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 256;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const k = 1 + amount * 10;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

export class KiaiVoiceSynth {
  private glottalWaveCache = new WeakMap<AudioContext, PeriodicWave>();
  public readonly governor = new VoiceGovernor();

  private getGlottalWave(ctx: AudioContext): PeriodicWave {
    let wave = this.glottalWaveCache.get(ctx);
    if (!wave) {
      wave = buildGlottalWave(ctx);
      this.glottalWaveCache.set(ctx, wave);
    }
    return wave;
  }

  public playKiai(
    ctx: AudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer | null,
    characterId: string,
    action: KiaiAction,
    options?: {
      intensity?: number;
      force?: boolean;
      isHuman?: boolean;
      role?: PlayerRole;
      rarity?: CharacterRarity;
    }
  ): boolean {
    const spec = KIAI_CONTOURS[action];
    const totalDurSec =
      spec.durationSec +
      (spec.secondSyllable ? spec.secondSyllable.delaySec + spec.secondSyllable.durationSec : 0);
    const nowMs = ctx.currentTime * 1000;

    const { allowed, slotId } = this.governor.tryAcquire(
      characterId,
      action,
      totalDurSec * 1000,
      nowMs,
      { force: options?.force, isHuman: options?.isHuman }
    );
    if (!allowed) return false;

    const profile: CharacterVoiceProfile = getCharacterVoiceProfile(
      characterId,
      options?.role,
      options?.rarity
    );
    const intensity = Math.max(0.45, Math.min(1.25, options?.intensity ?? 1.0));
    const jitter = 0.96 + Math.random() * 0.08;
    const now = ctx.currentTime + 0.004;

    const stopFns: Array<() => void> = [];

    // Primary syllable
    stopFns.push(
      this.triggerSyllable(ctx, dest, noiseBuffer, profile, {
        startTime: now,
        durationSec: spec.durationSec,
        attackSec: spec.attackSec / Math.max(0.7, profile.attackSharpness),
        pitchStartHz: profile.basePitchHz * spec.pitchStartMult * jitter,
        pitchPeakHz: profile.basePitchHz * spec.pitchPeakMult * jitter,
        pitchEndHz: profile.basePitchHz * spec.pitchEndMult * jitter,
        pitchPeakAt: spec.pitchPeakAt,
        vowelStart: spec.vowelStart,
        vowelEnd: spec.vowelEnd,
        breathAmount: Math.min(0.85, profile.breathiness + spec.breathBoost * 0.45),
        grit: spec.grit * (profile.timbre === 'fierce' ? 1.2 : 0.9),
        vibratoHz: spec.vibratoHz,
        vibratoDepthHz: spec.vibratoDepthHz,
        gain: spec.gain * intensity,
      })
    );

    // Optional second syllable (e.g., celebratory "Yosh-aa!")
    if (spec.secondSyllable) {
      const s2 = spec.secondSyllable;
      stopFns.push(
        this.triggerSyllable(ctx, dest, noiseBuffer, profile, {
          startTime: now + s2.delaySec,
          durationSec: s2.durationSec,
          attackSec: 0.012,
          pitchStartHz: profile.basePitchHz * s2.pitchStartMult * jitter,
          pitchPeakHz: profile.basePitchHz * ((s2.pitchStartMult + s2.pitchEndMult) * 0.55) * jitter,
          pitchEndHz: profile.basePitchHz * s2.pitchEndMult * jitter,
          pitchPeakAt: 0.65,
          vowelStart: spec.vowelEnd,
          vowelEnd: s2.vowel,
          breathAmount: Math.min(0.65, profile.breathiness + 0.16),
          grit: spec.grit * 0.6,
          vibratoHz: 5.2,
          vibratoDepthHz: 5,
          gain: s2.gain * intensity,
        })
      );
    }

    this.governor.attachStopHandler(slotId, () => {
      for (const fn of stopFns) fn();
    });
    return true;
  }

  private triggerSyllable(
    ctx: AudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer | null,
    profile: CharacterVoiceProfile,
    p: {
      startTime: number;
      durationSec: number;
      attackSec: number;
      pitchStartHz: number;
      pitchPeakHz: number;
      pitchEndHz: number;
      pitchPeakAt: number;
      vowelStart: KiaiFormantTarget;
      vowelEnd: KiaiFormantTarget;
      breathAmount: number;
      grit: number;
      vibratoHz: number;
      vibratoDepthHz: number;
      gain: number;
    }
  ): () => void {
    const t0 = p.startTime;
    const tPeak = t0 + p.durationSec * p.pitchPeakAt;
    const tEnd = t0 + p.durationSec;

    // 1. Rosenberg Glottal Pulse Oscillator
    const glottal = ctx.createOscillator();
    glottal.setPeriodicWave(this.getGlottalWave(ctx));
    glottal.frequency.setValueAtTime(p.pitchStartHz, t0);
    glottal.frequency.exponentialRampToValueAtTime(Math.max(80, p.pitchPeakHz), tPeak);
    glottal.frequency.exponentialRampToValueAtTime(Math.max(80, p.pitchEndHz), tEnd);

    // Optional subtle vocal vibrato on sustained shouts
    let vibOsc: OscillatorNode | null = null;
    if (p.vibratoHz > 0 && p.vibratoDepthHz > 0) {
      vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.type = 'sine';
      vibOsc.frequency.setValueAtTime(p.vibratoHz, t0);
      vibGain.gain.setValueAtTime(0, t0);
      vibGain.gain.linearRampToValueAtTime(p.vibratoDepthHz, tPeak);
      vibOsc.connect(vibGain);
      vibGain.connect(glottal.frequency);
      vibOsc.start(t0);
      vibOsc.stop(tEnd + 0.03);
    }

    // Source bus mixing glottal pulse + breathy aspiration noise
    const sourceBus = ctx.createGain();
    sourceBus.gain.setValueAtTime(1.0, t0);

    const glottalGain = ctx.createGain();
    glottalGain.gain.setValueAtTime(0.82, t0);
    glottal.connect(glottalGain);
    glottalGain.connect(sourceBus);

    // 2. Breathy Aspiration / Consonant "H-" Burst (gives crisp Kiai onset!)
    let breathSrc: AudioBufferSourceNode | null = null;
    if (noiseBuffer) {
      breathSrc = ctx.createBufferSource();
      breathSrc.buffer = noiseBuffer;
      const breathHp = ctx.createBiquadFilter();
      breathHp.type = 'bandpass';
      breathHp.frequency.setValueAtTime(2450 * profile.formantScale, t0);
      breathHp.Q.setValueAtTime(1.15, t0);

      const breathEnv = ctx.createGain();
      const onsetPeak = Math.min(0.95, 0.24 + p.breathAmount * 0.72);
      breathEnv.gain.setValueAtTime(0.001, t0);
      breathEnv.gain.linearRampToValueAtTime(onsetPeak, t0 + Math.min(0.014, p.attackSec));
      breathEnv.gain.exponentialRampToValueAtTime(
        Math.max(0.04, p.breathAmount * 0.25),
        t0 + Math.min(0.055, p.durationSec * 0.35)
      );
      breathEnv.gain.exponentialRampToValueAtTime(0.001, tEnd);

      breathSrc.connect(breathHp);
      breathHp.connect(breathEnv);
      breathEnv.connect(sourceBus);
      breathSrc.start(t0);
      breathSrc.stop(tEnd + 0.03);
    }

    // Optional soft vocal saturation for fierce/extreme shouts
    let tractInput: AudioNode = sourceBus;
    if (p.grit > 0.14) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = buildVocalGritCurve(p.grit);
      sourceBus.connect(shaper);
      tractInput = shaper;
    }

    // 3. Parallel 4-Formant Vocal Tract Resonator Bank (F1, F2, F3, F4)
    const tractSum = ctx.createGain();
    const fs = profile.formantScale;
    const formants: Array<{ start: number; end: number; q: number; gain: number }> = [
      { start: p.vowelStart.f1 * fs, end: p.vowelEnd.f1 * fs, q: p.vowelStart.q1, gain: 1.0 },
      { start: p.vowelStart.f2 * fs, end: p.vowelEnd.f2 * fs, q: p.vowelStart.q2, gain: 0.72 },
      { start: p.vowelStart.f3 * fs, end: p.vowelEnd.f3 * fs, q: p.vowelStart.q3, gain: 0.36 },
      { start: p.vowelStart.f4 * fs, end: p.vowelEnd.f4 * fs, q: 11.5, gain: 0.18 },
    ];

    for (const fm of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(12000, Math.max(120, fm.start)), t0);
      bp.frequency.exponentialRampToValueAtTime(Math.min(12000, Math.max(120, fm.end)), tEnd);
      bp.Q.setValueAtTime(fm.q, t0);

      const fg = ctx.createGain();
      fg.gain.setValueAtTime(fm.gain, t0);
      tractInput.connect(bp);
      bp.connect(fg);
      fg.connect(tractSum);
    }

    // Gentle presence highpass to keep voice crisp above sub-bass ball impacts
    const voiceHp = ctx.createBiquadFilter();
    voiceHp.type = 'highpass';
    voiceHp.frequency.setValueAtTime(190, t0);

    // 4. Amplitude Envelope
    const ampEnv = ctx.createGain();
    const peakAmp = Math.min(0.55, 0.32 * p.gain);
    ampEnv.gain.setValueAtTime(0.0008, t0);
    ampEnv.gain.linearRampToValueAtTime(peakAmp, t0 + p.attackSec);
    ampEnv.gain.setValueAtTime(peakAmp * 0.9, tPeak);
    ampEnv.gain.exponentialRampToValueAtTime(0.0008, tEnd);

    tractSum.connect(voiceHp);
    voiceHp.connect(ampEnv);
    ampEnv.connect(dest);

    glottal.start(t0);
    glottal.stop(tEnd + 0.03);

    return () => {
      const stopAt = ctx.currentTime;
      try {
        ampEnv.gain.cancelScheduledValues(stopAt);
        ampEnv.gain.setTargetAtTime(0.0001, stopAt, 0.012);
        glottal.stop(stopAt + 0.04);
        breathSrc?.stop(stopAt + 0.04);
        vibOsc?.stop(stopAt + 0.04);
      } catch {
        // Ignore already-stopped nodes
      }
    };
  }
}
