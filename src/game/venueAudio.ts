import { venues, type Cue } from './venue';
import type { CourtThemeId } from './courtThemes';
import type { CourtPaLanguage, TeamSide } from './types';

type Lane = 'pa' | 'fans' | 'team';

export function scoreWords(n: number): string[] {
  if (n < 30) return [String(n)];
  return String(n).split('');
}

export class VenueAudio {
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sources = new Map<Lane, Set<AudioBufferSourceNode>>();
  private clock = new Map<Lane, number>();
  private ambient?: AudioBufferSourceNode;
  private id: CourtThemeId = 'gym_morning';
  private training = false;
  private latest = '';

  private lastCall = -5;
  private lastFanCall = -5;
  private ambientBus?: GainNode;
  private paFilter?: BiquadFilterNode;
  private pan = true;
  private language: CourtPaLanguage = 'en';

  constructor(
    private ctx: AudioContext,
    private voice: GainNode,
    private sfx: GainNode,
    private duck: (hold: number) => void,
    language: CourtPaLanguage = 'en',
  ) {
    this.language = language;
  }

  public getLanguage(): CourtPaLanguage {
    return this.language;
  }

  public setLanguage(lang: CourtPaLanguage): void {
    if (this.language === lang) return;
    this.language = lang;
    // Clear cached language clips so the newly chosen PA language plays immediately
    this.buffers.clear();
  }

  private getPaOutputNode(): AudioNode {
    if (!this.paFilter && typeof this.ctx.createBiquadFilter === 'function') {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 210;
      const presence = this.ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2500;
      presence.Q.value = 1.1;
      presence.gain.value = 3.2;
      hp.connect(presence);
      presence.connect(this.voice);
      this.paFilter = hp;
    }
    return this.paFilter ?? this.voice;
  }

  private clip(key: string): Promise<AudioBuffer> {
    const cacheKey = `${this.language}/${key}`;
    const cached = this.buffers.get(cacheKey);
    if (cached) return cached;
    const primaryUrl = `/assets/court-pa/${this.language}/${key}.wav`;
    const fallbackUrl = `/assets/court-pa/${key}.wav`;
    const load = fetch(primaryUrl)
      .then((r) => (r.ok ? r : fetch(fallbackUrl)))
      .then((r) => {
        if (!r.ok) throw Error(cacheKey);
        return r.arrayBuffer();
      })
      .then((bytes) => this.ctx.decodeAudioData(bytes));
    this.buffers.set(cacheKey, load);
    return load;
  }

  stop(lane: Lane) {
    this.clock.set(lane, (this.clock.get(lane) ?? 0) + 1);
    for (const s of this.sources.get(lane) ?? []) {
      try {
        s.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    this.sources.delete(lane);
  }

  close() {
    for (const lane of ['pa', 'fans', 'team'] as const) this.stop(lane);
    try {
      this.ambient?.stop();
    } catch {
      // Ignore already stopped ambient
    }
    this.ambient = undefined;
    this.ambientBus?.disconnect();
    this.ambientBus = undefined;
  }

  private async say(keys: string[], lane: Lane, level: number, pan = 0, rate = 1) {
    this.stop(lane);
    const stamp = this.clock.get(lane);
    try {
      const parts = await Promise.all(keys.map((k) => this.clip(k)));
      if (this.clock.get(lane) !== stamp || this.ctx.state === 'closed') return;
      const nodes = new Set<AudioBufferSourceNode>();
      this.sources.set(lane, nodes);
      let time = this.ctx.currentTime + 0.02;
      const out = lane === 'fans' ? this.sfx : lane === 'pa' ? this.getPaOutputNode() : this.voice;
      for (const b of parts) {
        const src = this.ctx.createBufferSource();
        const g = this.ctx.createGain();
        src.buffer = b;
        src.playbackRate.value = rate;
        g.gain.value = level;
        src.connect(g);
        if (pan && this.pan && this.ctx.createStereoPanner) {
          const p = this.ctx.createStereoPanner();
          p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
          g.connect(p);
          p.connect(out);
        } else {
          g.connect(out);
        }
        const pcm = b.getChannelData(0);
        let end = pcm.length;
        while (end > 1 && Math.abs(pcm[end - 1]) < 0.002) end--;
        const dur = Math.min(b.duration, end / b.sampleRate + 0.055);
        src.start(time, 0, dur);
        nodes.add(src);
        src.onended = () => nodes.delete(src);
        time += dur / rate + 0.045;
      }
      if (lane === 'pa') this.duck(time - this.ctx.currentTime);
    } catch {
      keys.forEach((k) => this.buffers.delete(`${this.language}/${k}`));
    }
  }

  start(id: CourtThemeId, training: boolean, opening: boolean, pan: boolean) {
    this.close();
    this.id = id;
    this.training = training;
    this.pan = pan;
    if (opening) {
      this.latest = '';
      this.lastCall = -5;
      this.lastFanCall = -5;
    }
    if (opening && !training) void this.say(['opening'], 'pa', 0.9);
    const ctx = this.ctx;
    const v = venues[id];
    const sr = ctx.sampleRate;
    const src = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, sr * 6, sr);
    const p = buf.getChannelData(0);
    const birds = ['skin_aoba', 'skin_midori', 'gym_morning'].includes(id);
    let wind = 0;
    let seed = 194;
    for (let i = 0; i < p.length; i++) {
      const t = i / sr;
      seed = (seed * 16807) % 2147483647;
      wind = 0.978 * wind + 0.022 * ((2 * seed) / 2147483647 - 1);
      const phase = t % 3;
      const twitter =
        birds && phase < 0.42
          ? 0.015 *
            Math.sin((Math.PI * phase) / 0.42) *
            Math.sin(6.283 * (2120 * phase + 680 * phase * phase))
          : 0;
      const wash =
        id === 'skin_kaze'
          ? 0.54 + 0.42 * Math.sin((Math.PI * t) / 3)
          : 0.36 + 0.13 * Math.cos(Math.PI * t);
      p[i] =
        (wind * wash + twitter + v.space * 0.007 * Math.sin(6.283 * 61 * t)) *
        Math.min(1, t * 12, (6 - t) * 12);
    }
    src.buffer = buf;
    src.loop = true;
    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.value = 0.42;
    src.connect(this.ambientBus);
    this.ambientBus.connect(this.sfx);
    src.start();
    this.ambient = src;
  }

  /** Plays a one-shot PA or court-side callout (used for Ace, Out, One Touch, Chance Ball, Settings preview). */
  public callout(
    key:
      | 'opening'
      | 'nice_kill'
      | 'shut_down'
      | 'nice_dig'
      | 'one_touch'
      | 'chance_ball'
      | 'ace'
      | 'out'
      | 'match_point',
    lane: Lane = 'pa',
    pan = 0,
  ): void {
    const level = lane === 'pa' ? 0.9 : lane === 'team' ? 0.46 : 0.28;
    void this.say([key], lane, level, pan, 1.02);
  }

  signal(cue: Cue, team: TeamSide, critical: boolean, left: number, right: number) {
    const dir = team === 'left' ? -1 : 1;
    const now = this.ctx.currentTime;
    if (cue === 'serve') {
      this.stop('pa');
      this.stop('fans');
    }
    if (cue === 'point' || cue === 'win') {
      const key = [left, right, cue].join('/');
      if (this.latest === key || this.training) return;
      this.latest = key;
      const words = [
        ...scoreWords(left),
        ...(left === right ? ['tie'] : scoreWords(right)),
        ...(critical && cue !== 'win' ? ['match_point'] : []),
      ];
      void this.say(words, 'pa', 0.94, 0, 1.04);
      if (venues[this.id].rows > 0) {
        void this.say(
          [critical ? 'nice_kill' : 'yes'],
          'fans',
          0.24,
          dir * 0.67,
          1 + venues[this.id].pitch * 0.024,
        );
      }
    } else if (cue === 'block' && !this.training && now - this.lastFanCall > 2.4) {
      this.lastFanCall = now;
      if (venues[this.id].rows > 0) {
        void this.say(['shut_down'], 'fans', 0.28, dir * 0.52, 1.02);
      }
    } else if (cue === 'hit' && critical && !this.training && now - this.lastFanCall > 2.6) {
      this.lastFanCall = now;
      if (venues[this.id].rows > 0) {
        void this.say(['nice_kill'], 'fans', 0.26, dir * 0.56, 1.02);
      }
    } else if ((cue === 'save' || cue === 'serve') && now - this.lastCall > 2.8) {
      this.lastCall = now;
      const callKey = cue === 'serve' ? 'here' : critical ? 'nice_dig' : 'mine';
      void this.say([callKey], 'team', 0.42, dir * 0.58, 1.06);
    }
    if (cue === 'ready' && critical && !this.training && venues[this.id].rows > 0) {
      void this.say(
        [dir < 0 ? 'go' : 'defense'],
        'fans',
        0.22,
        -dir * 0.6,
        0.96 + venues[this.id].pitch * 0.02,
      );
    }
  }

  result(team: TeamSide) {
    void this.say([team], 'pa', 0.94);
  }

  setPan(enabled: boolean) {
    this.pan = enabled;
  }
}
