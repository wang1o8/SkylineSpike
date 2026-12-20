import { getPrimarySoundEngine, type SharedAudioBusHandle } from './audio';
import { REVEAL_CONFIG } from './gachaRevealConfig';
import type { CharacterRarity, PlayerRole } from './types';

// Unified Procedural WebAudio + Tone.js + ZzFX + Formant Kiai Synthesizer for Gacha Recruitment Reveal.
// Shares the primary SoundEngine's AudioContext & SFX/Voice buses when active (eliminating duplicate
// AudioContexts and syncing mixer volumes automatically), with clean standalone fallback and Skip/Esc cancellation.

export class GachaRevealAudio {
  private ownCtx: AudioContext | null = null;
  private ownMasterGain: GainNode | null = null;
  private ownNoiseBuffer: AudioBuffer | null = null;
  private localDuckGain: GainNode | null = null;
  private boundCtx: AudioContext | null = null;
  private activeNodes = new Set<AudioNode>();
  private activeSources = new Set<{ stop: () => void; disconnect: () => void }>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private muted: boolean = false;
  private duckedForSilence: boolean = false;
  private disposed: boolean = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getSharedBus(): SharedAudioBusHandle | null {
    const primary = getPrimarySoundEngine();
    if (!primary) return null;
    return primary.getSharedBusHandle();
  }

  private resolveOutput(): {
    ctx: AudioContext;
    out: GainNode;
    shared: SharedAudioBusHandle | null;
  } | null {
    if (this.disposed || typeof window === 'undefined') return null;

    const shared = this.getSharedBus();
    if (shared) {
      if (!this.localDuckGain || this.boundCtx !== shared.ctx) {
        this.boundCtx = shared.ctx;
        this.localDuckGain = shared.ctx.createGain();
        this.localDuckGain.gain.setValueAtTime(
          this.muted || this.duckedForSilence ? 0 : 0.95,
          shared.ctx.currentTime
        );
        this.localDuckGain.connect(shared.sfxBus);
      }
      return { ctx: shared.ctx, out: this.localDuckGain, shared };
    }

    // Standalone fallback if mounted without VolleyballEngine
    if (!this.ownCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ownCtx = new AudioCtx();
        this.ownMasterGain = this.ownCtx.createGain();
        this.ownMasterGain.gain.setValueAtTime(
          this.muted || this.duckedForSilence ? 0 : 0.85,
          this.ownCtx.currentTime
        );
        this.ownMasterGain.connect(this.ownCtx.destination);
      } catch {
        this.ownCtx = null;
        return null;
      }
    }

    if (this.ownCtx.state === 'suspended') {
      void this.ownCtx.resume().catch(() => {});
    }
    if (!this.ownMasterGain) return null;
    return { ctx: this.ownCtx, out: this.ownMasterGain, shared: null };
  }

  private applyGain(): void {
    const targetNode = this.localDuckGain ?? this.ownMasterGain;
    const ctx = this.boundCtx ?? this.ownCtx;
    if (!ctx || !targetNode) return;
    const now = ctx.currentTime;
    const target = this.muted || this.duckedForSilence ? 0 : this.localDuckGain ? 0.95 : 0.85;
    try {
      targetNode.gain.cancelScheduledValues(now);
      targetNode.gain.setTargetAtTime(target, now, 0.012);
    } catch {
      // Ignore AudioParam errors during teardown
    }
  }

  /**
   * Must be called synchronously inside user click/tap handlers ("Chiêu mộ", "Preview")
   * so Chrome/iOS Safari unlocks AudioContext before the Canvas animation begins.
   */
  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;
    const primary = getPrimarySoundEngine();
    if (primary) {
      primary.unlock();
    }
    const resolved = this.resolveOutput();
    if (resolved && resolved.ctx.state === 'suspended') {
      void resolved.ctx.resume().catch(() => {});
    }
  }

  private ensureNoiseBuffer(ctx: AudioContext, shared: SharedAudioBusHandle | null): AudioBuffer {
    if (shared?.noiseBuffer && shared.noiseBuffer.sampleRate === ctx.sampleRate) {
      return shared.noiseBuffer;
    }
    if (this.ownNoiseBuffer && this.ownNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.ownNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.ownNoiseBuffer = buf;
    return buf;
  }

  private trackSource(src: AudioScheduledSourceNode, endSec: number): void {
    this.activeSources.add(src);
    src.onended = () => {
      this.activeSources.delete(src);
      try {
        src.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    };
    try {
      src.stop(endSec);
    } catch {
      // Ignore invalid stop time
    }
  }

  private trackNode(node: AudioNode): void {
    this.activeNodes.add(node);
  }

  public playContractPenSign(): void {
    const res = this.resolveOutput();
    if (!res) return;
    const { ctx, out, shared } = res;
    const noiseBuf = this.ensureNoiseBuffer(ctx, shared);
    const now = ctx.currentTime;
    // Soft rapid fountain-pen scratch strokes across paper
    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.11;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600 + i * 240, t0);
      bp.Q.setValueAtTime(2.6, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(t0);
      this.trackSource(src, t0 + 0.11);
      this.trackNode(bp);
      this.trackNode(g);
    }
  }

  public playContractStampSlam(): void {
    const res = this.resolveOutput();
    if (!res) return;
    const { ctx, out, shared } = res;
    const noiseBuf = this.ensureNoiseBuffer(ctx, shared);
    const now = ctx.currentTime;
    // Solid wooden desk stamp "THUMP!"
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.58, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    this.trackSource(osc, now + 0.22);
    this.trackNode(g);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1250, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    nSrc.connect(lp);
    lp.connect(ng);
    ng.connect(out);
    nSrc.start(now);
    this.trackSource(nSrc, now + 0.1);
    this.trackNode(lp);
    this.trackNode(ng);
  }

  public playContractFlameIgnite(rarity: CharacterRarity): void {
    const res = this.resolveOutput();
    if (!res) return;
    const { ctx, out, shared } = res;
    const noiseBuf = this.ensureNoiseBuffer(ctx, shared);
    const now = ctx.currentTime;
    const high = rarity === 'SS' || rarity === 'S+' ? 1.0 : rarity === 'S' ? 0.85 : 0.65;

    // Rising fire whoosh
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1950 + high * 900, now + 0.45);
    bp.frequency.exponentialRampToValueAtTime(760, now + 0.95);
    bp.Q.setValueAtTime(1.1, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.42 * high, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    nSrc.start(now);
    this.trackSource(nSrc, now + 1.02);
    this.trackNode(bp);
    this.trackNode(ng);

    // Harmonic shimmer chord for S / S+ / SS ignition
    const chord =
      rarity === 'SS'
        ? [523.25, 659.25, 783.99, 1046.5]
        : rarity === 'S+'
          ? [440, 554.37, 659.25]
          : rarity === 'S'
            ? [392, 493.88, 587.33]
            : [329.63, 440];
    chord.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = rarity === 'SS' || rarity === 'S+' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, now + idx * 0.045);
      og.gain.setValueAtTime(0.001, now + idx * 0.045);
      og.gain.linearRampToValueAtTime(0.14 * high, now + idx * 0.045 + 0.05);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(og);
      og.connect(out);
      osc.start(now + idx * 0.045);
      this.trackSource(osc, now + 0.95);
      this.trackNode(og);
    });
  }

  public stopAll(): void {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
    this.duckedForSilence = false;

    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
      try {
        src.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeSources.clear();

    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeNodes.clear();
    this.applyGain();
  }

  public dispose(): void {
    this.stopAll();
    this.disposed = true;
    if (this.localDuckGain) {
      try {
        this.localDuckGain.disconnect();
      } catch {
        // Ignore
      }
      this.localDuckGain = null;
      this.boundCtx = null;
    }
    if (this.ownCtx) {
      try {
        void this.ownCtx.close();
      } catch {
        // Ignore
      }
      this.ownCtx = null;
      this.ownMasterGain = null;
    }
  }

  public scheduleTimeout(fn: () => void, delayMs: number): void {
    if (this.disposed) return;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.disposed) fn();
    }, Math.max(0, delayMs));
    this.timers.add(id);
  }

  /**
   * 0.4s dead silence cue right before S+/SS spiker smash impact.
   */
  public triggerSilenceDrop(durationSec: number): void {
    this.unlock();
    this.duckedForSilence = true;
    this.applyGain();
    this.scheduleTimeout(() => {
      this.duckedForSilence = false;
      this.applyGain();
    }, durationSec * 1000);
  }

  /**
   * Descending volleyball swoop: frequency sweep + bandpass air whoosh.
   */
  public playSwoop(rarity: CharacterRarity): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;
    shared?.logExternalEvent('gacha_swoop', rarity);

    const now = ctx.currentTime;
    const cfg = REVEAL_CONFIG.rarities[rarity].impact;
    const dur = rarity === 'C' || rarity === 'B' ? 0.34 : rarity === 'A' ? 0.48 : 0.62;
    const vol = cfg.impactVolume * 0.42;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = rarity === 'SS' || rarity === 'S+' || rarity === 'S' ? 'sawtooth' : 'triangle';
    const startHz = rarity === 'SS' ? 160 : rarity === 'S+' ? 180 : rarity === 'S' ? 220 : 280;
    const endHz = rarity === 'SS' ? 1040 : rarity === 'S+' ? 920 : rarity === 'S' ? 760 : 540;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur * 0.88);
    osc.frequency.exponentialRampToValueAtTime(140, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol * 0.45, now + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(out);
    this.trackNode(gain);
    osc.start(now);
    this.trackSource(osc, now + dur + 0.02);

    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx, shared);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(2.6, now);
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(2100, now + dur * 0.9);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(vol * 0.65, now + dur * 0.45);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);
    this.trackNode(bp);
    this.trackNode(nGain);
    noise.start(now);
    this.trackSource(noise, now + dur + 0.02);
  }

  /**
   * Deep volleyball floor impact: Tone.js Membrane sub-boom + bass sine + crisp slap noise burst.
   */
  public playImpact(rarity: CharacterRarity): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;
    shared?.logExternalEvent('gacha_impact', rarity);
    if (shared) {
      const duckDur = rarity === 'SS' || rarity === 'S+' ? 0.52 : rarity === 'S' ? 0.36 : 0.22;
      const duckDepth = rarity === 'SS' || rarity === 'S+' ? 0.42 : 0.56;
      shared.triggerDuck(duckDur, duckDepth);
    }

    this.duckedForSilence = false;
    this.applyGain();

    const now = ctx.currentTime;
    const cfg = REVEAL_CONFIG.rarities[rarity].impact;
    const vol = cfg.impactVolume;

    // Tone.js sub-bass reinforcement for dramatic S / S+ / SS impacts
    if (shared && (rarity === 'S' || rarity === 'S+' || rarity === 'SS')) {
      shared.playToneSubBoom(rarity === 'SS' ? 'B0' : 'C1', '2n', Math.min(1, vol * 0.92));
    }

    // 1. Sub bass boom (60-78Hz -> 30Hz over 0.4s)
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(rarity === 'SS' ? 78 : rarity === 'S+' ? 72 : 60, now);
    bass.frequency.exponentialRampToValueAtTime(30, now + 0.4);

    bassGain.gain.setValueAtTime(Math.min(1, vol * 0.92), now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    bass.connect(bassGain);
    bassGain.connect(out);
    this.trackNode(bassGain);
    bass.start(now);
    this.trackSource(bass, now + 0.44);

    // 2. Hardwood / air slap noise burst scaled by rarity
    const burstDur = rarity === 'C' || rarity === 'B' ? 0.11 : rarity === 'A' ? 0.18 : 0.28;
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx, shared);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(
      rarity === 'SS' ? 5200 : rarity === 'S+' ? 4600 : rarity === 'S' ? 3600 : 2100,
      now
    );
    lp.frequency.exponentialRampToValueAtTime(240, now + burstDur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.62, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + burstDur);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(out);
    this.trackNode(lp);
    this.trackNode(nGain);
    noise.start(now);
    this.trackSource(noise, now + burstDur + 0.02);

    // 3. S / S+ / SS metallic shockwave ring shimmer + ZzFX lightning crack
    if (rarity === 'S' || rarity === 'S+' || rarity === 'SS') {
      if (shared && (rarity === 'S+' || rarity === 'SS')) {
        shared.playZzfxPreset('lightningCrack', 0, 0.72);
      }
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(rarity === 'SS' ? 680 : rarity === 'S+' ? 620 : 520, now);
      shimmer.frequency.exponentialRampToValueAtTime(180, now + 0.36);
      sGain.gain.setValueAtTime(vol * 0.26, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      shimmer.connect(sGain);
      sGain.connect(out);
      this.trackNode(sGain);
      shimmer.start(now);
      this.trackSource(shimmer, now + 0.38);
    }
  }

  /**
   * Multi-burst high-frequency glass fracture & shatter noise for S+ / SS impact.
   */
  public playGlassShatter(): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;

    if (shared) {
      shared.logExternalEvent('gacha_shatter', 'S+/SS');
      shared.triggerDuck(0.42, 0.46);
      shared.playZzfxPreset('shieldShatter', 0, 0.85);
    }

    const now = ctx.currentTime;
    const bursts = [
      { offset: 0.0, freq: 3800, dur: 0.14, gain: 0.44 },
      { offset: 0.07, freq: 5200, dur: 0.16, gain: 0.36 },
      { offset: 0.16, freq: 6400, dur: 0.18, gain: 0.3 },
      { offset: 0.27, freq: 4400, dur: 0.16, gain: 0.22 },
    ];

    for (const b of bursts) {
      const t0 = now + b.offset;
      const noise = ctx.createBufferSource();
      noise.buffer = this.ensureNoiseBuffer(ctx, shared);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(b.freq, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(b.gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + b.dur);

      noise.connect(hp);
      hp.connect(g);
      g.connect(out);
      this.trackNode(hp);
      this.trackNode(g);
      noise.start(t0);
      this.trackSource(noise, t0 + b.dur + 0.02);

      const ping = ctx.createOscillator();
      const pGain = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2400 + b.offset * 4200, t0);
      pGain.gain.setValueAtTime(0.14, t0);
      pGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      ping.connect(pGain);
      pGain.connect(out);
      this.trackNode(pGain);
      ping.start(t0);
      this.trackSource(ping, t0 + 0.16);
    }
  }

  /**
   * Distinct character reveal chime scaled by rarity + Tone.js PolySynth stadium chord +
   * signature character Formant Kiai shout on S / S+ / SS recruits!
   */
  public playRevealChime(
    rarity: CharacterRarity,
    characterId?: string,
    role?: PlayerRole
  ): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;
    shared?.logExternalEvent('gacha_reveal', `${rarity}${characterId ? `:${characterId}` : ''}`);
    if (shared) {
      const holdSec = rarity === 'SS' || rarity === 'S+' ? 1.05 : rarity === 'S' ? 0.72 : 0.38;
      const depth = rarity === 'SS' || rarity === 'S+' ? 0.4 : 0.55;
      shared.triggerDuck(holdSec, depth);
    }

    const now = ctx.currentTime;
    const cfg = REVEAL_CONFIG.rarities[rarity].reveal;
    const vol = cfg.revealVolume * 0.34;
    const tail = cfg.chimeTailSec;

    const spawnTone = (
      freq: number,
      delay: number,
      dur: number,
      gainAmt: number,
      type: OscillatorType = 'triangle'
    ) => {
      const t0 = now + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(gainAmt, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(g);
      g.connect(out);
      this.trackNode(g);
      osc.start(t0);
      this.trackSource(osc, t0 + dur + 0.03);
    };

    if (rarity === 'C') {
      spawnTone(523.25, 0, tail, vol, 'sine');
    } else if (rarity === 'B') {
      spawnTone(523.25, 0, tail * 0.75, vol * 0.85, 'triangle');
      spawnTone(659.25, 0.09, tail, vol, 'triangle');
    } else if (rarity === 'A') {
      spawnTone(523.25, 0, tail * 0.65, vol * 0.8, 'triangle');
      spawnTone(659.25, 0.08, tail * 0.78, vol * 0.9, 'triangle');
      spawnTone(783.99, 0.16, tail, vol, 'sine');
    } else if (rarity === 'S') {
      shared?.playToneChord(['F5', 'A5', 'C6'], '2n', 0.55);
      spawnTone(698.46, 0, tail, vol * 0.75, 'triangle');
      spawnTone(880.0, 0.03, tail, vol * 0.78, 'sine');
      spawnTone(1046.5, 0.06, tail * 1.15, vol * 0.85, 'sine');
    } else {
      // Mythic S+ / SS 4-note chord + Tone.js resonant stadium swell + bell overtones
      shared?.playToneChord(['D5', 'F#5', 'A5', 'D6'], '1n', 0.72);
      const chord = [587.33, 739.99, 880.0, 1174.66];
      chord.forEach((hz, idx) => {
        spawnTone(hz, idx * 0.035, tail, vol * 0.65, idx >= 2 ? 'sine' : 'triangle');
      });
      spawnTone(1760.0, 0.08, tail * 1.12, vol * 0.28, 'sine');
      spawnTone(2349.32, 0.12, tail * 0.95, vol * 0.18, 'sine');
    }

    // Signature character Kiai shout on S / S+ / SS reveal!
    if (shared && characterId && (rarity === 'S' || rarity === 'S+' || rarity === 'SS')) {
      const kiaiDelayMs = Math.round(
        Math.max(120, REVEAL_CONFIG.rarities[rarity].reveal.silhouetteDurationSec * 720)
      );
      this.scheduleTimeout(() => {
        if (!this.muted && !this.disposed) {
          shared.playKiai(characterId, rarity === 'S' ? 'skill' : 'spike_extreme', {
            force: true,
            rarity,
            role,
            intensity: rarity === 'SS' ? 1.18 : 1.05,
          });
        }
      }, kiaiDelayMs);
    }
  }

  /**
   * Crisp ascending bell "ting" + ZzFX sparkle for each awakening/rarity star appearing.
   */
  public playStarTing(starIndex: number): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;

    if (shared && starIndex >= 3) {
      shared.playZzfxPreset('starSparkle', 0, 0.45);
    }

    const now = ctx.currentTime;
    const baseHz = 783.99;
    const semitoneSteps = [0, 2, 4, 7, 12];
    const semi = semitoneSteps[Math.min(semitoneSteps.length - 1, Math.max(0, starIndex))];
    const freq = baseHz * Math.pow(2, semi / 12);

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const og = ctx.createGain();
    og.gain.setValueAtTime(0.06, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(g);
    overtone.connect(og);
    og.connect(out);
    g.connect(out);
    this.trackNode(g);
    this.trackNode(og);

    osc.start(now);
    overtone.start(now);
    this.trackSource(osc, now + 0.26);
    this.trackSource(overtone, now + 0.18);
  }

  /**
   * Crisp ZzFX blip for each C/B card sliding through the x10 quick-strip.
   */
  public playQuickStripTick(index: number): void {
    if (this.muted || this.disposed) return;
    this.unlock();
    const resolved = this.resolveOutput();
    if (!resolved) return;
    const { ctx, out, shared } = resolved;

    if (shared) {
      shared.playZzfxPreset('quickStripTick', ((index % 5) - 2) * 0.12, 0.65);
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480 + (index % 5) * 45, now);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(out);
    this.trackNode(g);
    osc.start(now);
    this.trackSource(osc, now + 0.1);
  }
}
