import {
  AUDIO_CONFIG,
  SFX_EVENT_SPECS,
  type AudioBusName,
  type SfxEventId,
} from './audioConfig';

// Concurrent SFX/UI Voice Pool with platform-aware limits (16 mobile / 32 desktop),
// priority + age eviction, per-event cooldown anti-spam, non-repeating variant round-robin,
// natural pitch (+/-4%) & gain (+/-1.5dB) variation, and a 12-entry F3 Audio Debug Ring Buffer.

export type AudioLogStatus = 'played' | 'cooldown' | 'voice_cut' | 'muted';

export interface AudioDebugEventEntry {
  seq: number;
  event: SfxEventId;
  bus: Exclude<AudioBusName, 'master'>;
  priority: number;
  variant: number;
  timeMs: number;
  status: AudioLogStatus;
  detail?: string;
}

export interface ActiveSfxVoice {
  id: number;
  event: SfxEventId;
  bus: Exclude<AudioBusName, 'master'>;
  priority: number;
  startedAtMs: number;
  endsAtMs: number;
  stopFn?: () => void;
}

export function detectMobileAudioCap(): { isMobile: boolean; maxVoices: number } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isMobile: false, maxVoices: AUDIO_CONFIG.voicePool.desktopMaxVoices };
  }
  const ua = navigator.userAgent || '';
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isMobile =
    coarse || /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua);
  return {
    isMobile,
    maxVoices: isMobile
      ? AUDIO_CONFIG.voicePool.mobileMaxVoices
      : AUDIO_CONFIG.voicePool.desktopMaxVoices,
  };
}

export class AudioVoicePool {
  private activeVoices: ActiveSfxVoice[] = [];
  private lastEventTimeMs = new Map<string, number>();
  private variantBags = new Map<string, number[]>();
  private lastVariantPicked = new Map<string, number>();
  private debugLog: AudioDebugEventEntry[] = [];
  private nextVoiceId = 1;
  private nextSeq = 1;
  public readonly isMobile: boolean;
  public readonly maxVoices: number;

  constructor(overrideMaxVoices?: number) {
    const detected = detectMobileAudioCap();
    this.isMobile = detected.isMobile;
    this.maxVoices = overrideMaxVoices ?? detected.maxVoices;
  }

  public prune(nowMs: number): void {
    this.activeVoices = this.activeVoices.filter((v) => v.endsAtMs > nowMs);
  }

  public getActiveCount(nowMs: number): number {
    this.prune(nowMs);
    return this.activeVoices.length;
  }

  public getRecentEvents(limit: number = 10): AudioDebugEventEntry[] {
    return this.debugLog.slice(0, limit);
  }

  public recordLog(entry: Omit<AudioDebugEventEntry, 'seq'>): void {
    this.debugLog.unshift({ seq: this.nextSeq++, ...entry });
    const maxLen = AUDIO_CONFIG.voicePool.debugLogSize;
    if (this.debugLog.length > maxLen) {
      this.debugLog.length = maxLen;
    }
  }

  /**
   * Shuffle-bag round-robin selector that guarantees consecutive triggers NEVER pick the same variant.
   */
  public pickVariant(key: string, variantCount: number): number {
    if (variantCount <= 1) return 0;
    let bag = this.variantBags.get(key);
    if (!bag || bag.length === 0) {
      bag = [];
      for (let i = 0; i < variantCount; i++) bag.push(i);
      // Fisher-Yates shuffle
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      const prev = this.lastVariantPicked.get(key);
      if (prev !== undefined && bag[bag.length - 1] === prev && bag.length > 1) {
        // Swap last element with first so pop() never repeats prev
        const tmp = bag[0];
        bag[0] = bag[bag.length - 1];
        bag[bag.length - 1] = tmp;
      }
      this.variantBags.set(key, bag);
    }
    const picked = bag.pop() ?? 0;
    this.lastVariantPicked.set(key, picked);
    return picked;
  }

  /**
   * Generates organic playback micro-variation: pitch +/-4% and gain +/-1.5dB.
   */
  public sampleOrganicVariation(): { playbackRate: number; gainMult: number } {
    const pitchSpread = AUDIO_CONFIG.voicePool.randomPitchPct;
    const dbSpread = AUDIO_CONFIG.voicePool.randomGainDb;
    const playbackRate = 1 + (Math.random() * 2 - 1) * pitchSpread;
    const db = (Math.random() * 2 - 1) * dbSpread;
    const gainMult = Math.pow(10, db / 20);
    return { playbackRate, gainMult };
  }

  public tryAcquire(
    event: SfxEventId,
    durationMs: number,
    nowMs: number,
    options?: {
      cooldownKey?: string;
      priorityBoost?: number;
      variantIndex?: number;
      bypassCooldown?: boolean;
      detail?: string;
    }
  ): { allowed: boolean; voiceId: number; evicted: boolean; priority: number } {
    this.prune(nowMs);
    const spec = SFX_EVENT_SPECS[event];
    const priority = Math.min(100, spec.priority + (options?.priorityBoost ?? 0));
    const cdKey = options?.cooldownKey ?? event;
    const variant = options?.variantIndex ?? 0;

    if (!options?.bypassCooldown && spec.cooldownMs > 0) {
      const last = this.lastEventTimeMs.get(cdKey) ?? -Infinity;
      if (nowMs - last < spec.cooldownMs) {
        this.recordLog({
          event,
          bus: spec.bus,
          priority,
          variant,
          timeMs: nowMs,
          status: 'cooldown',
          detail: options?.detail,
        });
        return { allowed: false, voiceId: -1, evicted: false, priority };
      }
    }

    let evicted = false;
    if (this.activeVoices.length >= this.maxVoices) {
      // Find lowest priority active voice (tie-break: oldest startedAtMs)
      let victimIdx = 0;
      for (let i = 1; i < this.activeVoices.length; i++) {
        const cur = this.activeVoices[i];
        const best = this.activeVoices[victimIdx];
        if (
          cur.priority < best.priority ||
          (cur.priority === best.priority && cur.startedAtMs < best.startedAtMs)
        ) {
          victimIdx = i;
        }
      }
      const victim = this.activeVoices[victimIdx];
      if (priority < victim.priority) {
        // Incoming sound is lower priority than everything currently playing -> drop it
        this.recordLog({
          event,
          bus: spec.bus,
          priority,
          variant,
          timeMs: nowMs,
          status: 'voice_cut',
          detail: `cap(${this.maxVoices})`,
        });
        return { allowed: false, voiceId: -1, evicted: false, priority };
      }
      this.activeVoices.splice(victimIdx, 1);
      evicted = true;
      try {
        victim.stopFn?.();
      } catch {
        // Ignore teardown errors
      }
      this.recordLog({
        event: victim.event,
        bus: victim.bus,
        priority: victim.priority,
        variant: 0,
        timeMs: nowMs,
        status: 'voice_cut',
        detail: `evicted by ${event}`,
      });
    }

    const voiceId = this.nextVoiceId++;
    this.activeVoices.push({
      id: voiceId,
      event,
      bus: spec.bus,
      priority,
      startedAtMs: nowMs,
      endsAtMs: nowMs + Math.max(40, durationMs),
    });
    this.lastEventTimeMs.set(cdKey, nowMs);

    this.recordLog({
      event,
      bus: spec.bus,
      priority,
      variant,
      timeMs: nowMs,
      status: 'played',
      detail: options?.detail,
    });
    return { allowed: true, voiceId, evicted, priority };
  }

  public attachStopHandler(voiceId: number, stopFn: () => void): void {
    const slot = this.activeVoices.find((v) => v.id === voiceId);
    if (slot) slot.stopFn = stopFn;
  }

  public releaseVoice(voiceId: number): void {
    const idx = this.activeVoices.findIndex((v) => v.id === voiceId);
    if (idx !== -1) this.activeVoices.splice(idx, 1);
  }

  public stopAll(): void {
    for (const v of this.activeVoices) {
      try {
        v.stopFn?.();
      } catch {
        // Ignore
      }
    }
    this.activeVoices = [];
  }

  public reset(): void {
    this.stopAll();
    this.lastEventTimeMs.clear();
    this.variantBags.clear();
    this.lastVariantPicked.clear();
    this.debugLog = [];
  }
}
