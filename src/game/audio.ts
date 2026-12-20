import { VenueAudio } from './venueAudio';
import {venues,type Cue} from './venue';
import type {CourtThemeId} from './courtThemes';
import type * as ToneType from 'tone';
import {
  AUDIO_CONFIG,
  SFX_EVENT_SPECS,
  computeDistanceAttenuation,
  resolveExclusiveStingerId,
  resolveSkillAudioElement,
  uiKindToSfxEventId,
  worldXToStereoPan,
  type AudioBusName,
  type AudioMixerSettings,
  type KiaiAction,
  type SfxEventId,
  type SkillAudioElement,
  type SkillAudioStage,
  type UiSfxKind,
} from './audioConfig';
import {
  AudioVoicePool,
  type AudioDebugEventEntry,
} from './audioVoicePool';
import { KiaiVoiceSynth } from './kiaiVoiceSynth';
import { SfxBufferBank, type SfxBankStats } from './sfxBufferBank';
import { ZZFX_SAMPLE_RATE, buildZzfxSamples } from './zzfxSynth';
import type {
  CharacterRarity,
  ContactKind,
  CourtPaLanguage,
  GameSettings,
  PlayerRole,
  TimingGrade,
} from './types';
import type { ResolvedTouchFeedbackPlan, TouchFeedbackPacket } from './touchFeedback';

// Unified Multi-Bus AudioManager / SoundEngine for Skyline Spike:
// - Single shared AudioContext: master -> DynamicsCompressor limiter -> destination
// - Explicit buses: [music, ambience, sfx, ui, voice] + gymnasium reverb send
// - Pre-baked OfflineAudioContext AudioBuffer cache (SfxBufferBank): zero hot-path synth graph churn
// - Voice Pool: 16 mobile / 32 desktop concurrent cap, priority + oldest eviction, per-event cooldown
// - Non-repeating round-robin variants (>=3), organic pitch +/-4%, gain +/-1.5dB, stereo pan + distance
// - Automatic 40-60% ducking on music & ambience for high-priority impacts/skills/whistles/scores
// - Rally escalation (crowd swell + stadium drum pulse from rally >= 6)
// - 5-Stage Elemental Skill SFX (windup / release / flight Doppler / impact stamp + hit-stop / aftermath)
// - Exclusive S+/SS Character Stingers (<= 1.12s each, zero duplicates)
// - Tab visibility auto-suspend/resume & F3 live audio telemetry + simulated rally audition

export type HitTier = 'soft' | 'medium' | 'heavy' | 'extreme';
export type MusicMode = 'none' | 'menu' | 'match';
export type WhistleVariant = 'serve' | 'point' | 'match_end';
export type ScoreCueKind = 'point' | 'lost' | 'set_point' | 'match_point';

// Unchanged BGM pentatonic / school-sports chord & melody note tables (Hz)
const MENU_MELODY = [
  523.25, 659.25, 783.99, 987.77, 880.0, 783.99, 659.25, 587.33,
  698.46, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, 523.25,
];
const MENU_BASS = [261.63, 261.63, 220.0, 220.0, 174.61, 174.61, 196.0, 196.0];

const MATCH_LEAD = [
  523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
  587.33, 659.25, 783.99, 0, 1046.5, 987.77, 880.0, 783.99,
  698.46, 0, 880.0, 1046.5, 987.77, 0, 880.0, 783.99,
  783.99, 880.0, 987.77, 1046.5, 1174.66, 0, 1046.5, 783.99,
];
const MATCH_BASS = [
  130.81, 130.81, 196.0, 130.81, 146.83, 146.83, 220.0, 146.83,
  174.61, 174.61, 220.0, 174.61, 196.0, 196.0, 246.94, 196.0,
];

interface ToneRig {
  membrane: ToneType.MembraneSynth;
  metal: ToneType.MetalSynth;
  poly: ToneType.PolySynth<ToneType.Synth>;
  outGain: ToneType.Gain;
}

export interface AudioDebugSnapshot {
  activeVoices: number;
  maxVoices: number;
  isMobile: boolean;
  isMuted: boolean;
  tabHidden: boolean;
  contextState: string;
  rallyCount: number;
  rallyDrumActive: boolean;
  duckLevel: number;
  hitStopActive: boolean;
  busLevels: Record<AudioBusName, number>;
  bufferStats: SfxBankStats;
  plannedMemory: ReturnType<SfxBufferBank['getPlannedMemoryEstimate']>;
  recentEvents: AudioDebugEventEntry[];
}

export interface SharedAudioBusHandle {
  ctx: AudioContext;
  sfxBus: GainNode;
  uiBus: GainNode;
  voiceBus: GainNode;
  masterGain: GainNode;
  noiseBuffer: AudioBuffer | null;
  playZzfxPreset: (key: keyof typeof AUDIO_CONFIG.zzfxTransients, pan?: number, gainScale?: number) => void;
  playToneChord: (notes: string[], duration: string, velocity?: number) => void;
  playToneSubBoom: (note: string, duration: string, velocity?: number) => void;
  triggerDuck: (holdSec: number, depthGain: number) => void;
  logExternalEvent: (event: SfxEventId, detail?: string) => void;
  playKiai: (
    characterId: string,
    action: KiaiAction,
    options?: { pan?: number; intensity?: number; force?: boolean; role?: PlayerRole; rarity?: CharacterRarity }
  ) => boolean;
}

export interface SkillStagePlayOptions {
  characterId?: string;
  skillId?: string;
  rarity?: CharacterRarity;
  element?: SkillAudioElement;
  worldX?: number;
  cameraCenterX?: number;
  durationSec?: number; // For windup stretching / flight length
  dopplerDir?: number; // +1 left->right, -1 right->left
  intensity?: number;
}

// Module-level shared engine registry so React UI, Settings mixer, F3 Debug, Arena 2.5D,
// and Gacha Reveal all share ONE AudioContext & consistent mixer volumes.
let primarySoundEngine: SoundEngine | null = null;
let fallbackUiEngine: SoundEngine | null = null;

export function registerPrimarySoundEngine(engine: SoundEngine | null): void {
  primarySoundEngine = engine;
}

export function getPrimarySoundEngine(): SoundEngine | null {
  return primarySoundEngine;
}

function getOrCreateInteractiveSoundEngine(): SoundEngine | null {
  if (primarySoundEngine) return primarySoundEngine;
  if (typeof window === 'undefined') return null;
  if (!fallbackUiEngine) {
    fallbackUiEngine = new SoundEngine();
  }
  return fallbackUiEngine;
}

export function playGlobalUiSfx(kind: UiSfxKind = 'click'): void {
  const engine = getOrCreateInteractiveSoundEngine();
  if (!engine) return;
  engine.unlock();
  engine.playUiSfx(kind);
}

export function playGlobalKiai(
  characterId: string,
  action: KiaiAction,
  options?: {
    worldX?: number;
    pan?: number;
    intensity?: number;
    force?: boolean;
    role?: PlayerRole;
    rarity?: CharacterRarity;
  }
): boolean {
  const engine = getOrCreateInteractiveSoundEngine();
  if (!engine) return false;
  engine.unlock();
  return engine.playKiai(characterId, action, options);
}

export class SoundEngine {
  private venue?:VenueAudio;
  private arena:CourtThemeId='gym_morning';
  private practice=false;
  private urgent=false;
  private replaying=false;
  private venueActive=false;
  public setVenue(id:CourtThemeId,training:boolean,opening=false){
    this.arena=id;this.practice=training;
    if(opening){this.urgent=false;this.replaying=false}
    if(!this.gestureUnlocked||this.disposed||this.tabHidden||this.musicMode!=='match'||!this.ctx||!this.voiceGain||!this.sfxGain)return;
    this.venue??=new VenueAudio(this.ctx,this.voiceGain,this.sfxGain,d=>this.triggerImpactDuck(d,.42),this.courtPaLanguage);
    this.venue.setLanguage(this.courtPaLanguage);
    this.venue.start(id,training,opening,this.stereoPanEnabled);
    this.venueActive=true;
    this.reverbReturnGain?.gain.setTargetAtTime(.06+.5*venues[id].space,this.ctx.currentTime,.12);
    this.syncAmbienceLevel();
  }
  public venueSignal(cue:Cue,team:'left'|'right',critical:boolean,left:number,right:number){
    this.urgent=critical;
    if(this.venueActive&&!this.muted)this.venue?.signal(cue,team,critical,left,right)
  }
  public replaySound(active:boolean,cue?:Cue,x=640){
    if(active!==this.replaying){this.replaying=active;this.syncAmbienceLevel()}
    if(active&&cue&&['hit','block','save'].includes(cue)&&this.venueActive&&!this.muted){
      this.playBufferedEvent(cue==='hit'?'spike_heavy':cue==='block'?'block_hit':'receive_clean',{worldX:x,playbackRateScale:.61,gainScale:.76,bypassCooldown:true,detail:'Replay'})
    }
  }
  public resultVoice(team:'left'|'right'){
    if(this.venue&&!this.practice&&!this.muted)this.venue.result(team)
  }

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private hitStopBus: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbReturnGain: GainNode | null = null;

  private crowdSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private zzfxBufferCache = new Map<string, AudioBuffer>();
  private toneRig: ToneRig | null = null;
  private toneInitAttempted = false;

  public readonly bufferBank = new SfxBufferBank();
  public readonly voicePool = new AudioVoicePool();
  public readonly kiaiSynth = new KiaiVoiceSynth();

  private muted: boolean = AUDIO_CONFIG.defaults.muted;
  private temporaryDucked: boolean = false;
  private tabHidden: boolean = false;
  private hitStopActive: boolean = false;
  private currentDuckLevel: number = 1.0;

  private volume: number = AUDIO_CONFIG.defaults.volume;
  private sfxVolume: number = AUDIO_CONFIG.defaults.sfxVolume;
  private uiVolume: number = AUDIO_CONFIG.defaults.uiVolume;
  private voiceVolume: number = AUDIO_CONFIG.defaults.voiceVolume;
  private bgmVolume: number = AUDIO_CONFIG.defaults.bgmVolume;
  private stereoPanEnabled: boolean = AUDIO_CONFIG.defaults.stereoPanEnabled;
  private courtPaLanguage: CourtPaLanguage = 'en';

  private gestureUnlocked: boolean = false;
  private musicMode: MusicMode = 'none';
  private crowdActive: boolean = false;
  private bgmTimerId: ReturnType<typeof setInterval> | null = null;
  private bgmStep: number = 0;

  // Rally Escalation state
  private rallyCount: number = 0;
  private rallyDrumTimerId: ReturnType<typeof setInterval> | null = null;
  private rallyDrumStep: number = 0;
  private simRallyTimers = new Set<ReturnType<typeof setTimeout>>();

  private cameraFocusX: number = 640;
  private lastTouchAudioId: number = -1;
  private disposed: boolean = false;

  // ==========================================================================
  // MIXER & SETTINGS CONTROLS
  // ==========================================================================

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
    this.syncAmbienceLevel();
  }

  public setTemporaryDuck(ducked: boolean): void {
    if (this.temporaryDucked === ducked) return;
    this.temporaryDucked = ducked;
    this.syncMasterGain(ducked ? 0.01 : 0.03);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.syncMasterGain();
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  public getUiVolume(): number {
    return this.uiVolume;
  }

  public setUiVolume(vol: number): void {
    this.uiVolume = Math.max(0, Math.min(1, vol));
    if (this.uiGain && this.ctx) {
      this.uiGain.gain.setTargetAtTime(this.uiVolume, this.ctx.currentTime, 0.02);
    }
  }

  public getVoiceVolume(): number {
    return this.voiceVolume;
  }

  public setVoiceVolume(vol: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, vol));
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.02);
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        AUDIO_CONFIG.buses.bgmBaseGain * this.bgmVolume,
        this.ctx.currentTime,
        0.03
      );
    }
    this.syncAmbienceLevel();
  }

  public isStereoPanEnabled(): boolean {
    return this.stereoPanEnabled;
  }

  public setStereoPanEnabled(enabled: boolean): void {
    this.stereoPanEnabled = enabled;
    this.venue?.setPan(enabled);
  }

  public getCourtPaLanguage(): CourtPaLanguage {
    return this.courtPaLanguage;
  }

  public setCourtPaLanguage(lang: CourtPaLanguage): void {
    this.courtPaLanguage = lang === 'ja' ? 'ja' : 'en';
    this.venue?.setLanguage(this.courtPaLanguage);
  }

  public playCourtPaPreview(lang?: CourtPaLanguage): void {
    if (lang) this.setCourtPaLanguage(lang);
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain || !this.sfxGain || this.muted) return;
    this.venue ??= new VenueAudio(
      ctx,
      this.voiceGain,
      this.sfxGain,
      (d) => this.triggerImpactDuck(d, 0.42),
      this.courtPaLanguage,
    );
    this.venue.setLanguage(this.courtPaLanguage);
    this.venue.callout('opening', 'pa', 0);
  }

  public playCourtPaCallout(
    key: 'nice_kill' | 'shut_down' | 'nice_dig' | 'one_touch' | 'chance_ball' | 'ace' | 'out',
    lane: 'pa' | 'fans' | 'team' = 'pa',
    worldX?: number,
  ): void {
    if (!this.venueActive || this.practice || this.muted || !this.venue) return;
    this.venue.callout(key, lane, worldXToStereoPan(worldX));
  }

  public setCameraFocusX(x: number): void {
    if (Number.isFinite(x)) {
      this.cameraFocusX = x;
    }
  }

  public getMusicMode(): MusicMode {
    return this.musicMode;
  }

  public applyMixerSettings(settings: Partial<AudioMixerSettings | GameSettings>): void {
    if (typeof settings.muted === 'boolean') this.setMuted(settings.muted);
    if (typeof settings.volume === 'number') this.setVolume(settings.volume);
    if (typeof settings.sfxVolume === 'number') this.setSfxVolume(settings.sfxVolume);
    if (typeof settings.uiVolume === 'number') this.setUiVolume(settings.uiVolume);
    if (typeof settings.voiceVolume === 'number') this.setVoiceVolume(settings.voiceVolume);
    if (typeof settings.bgmVolume === 'number') this.setBgmVolume(settings.bgmVolume);
    if (typeof settings.stereoPanEnabled === 'boolean') {
      this.setStereoPanEnabled(settings.stereoPanEnabled);
    }
    if (
      'courtPaLanguage' in settings &&
      (settings.courtPaLanguage === 'en' || settings.courtPaLanguage === 'ja')
    ) {
      this.setCourtPaLanguage(settings.courtPaLanguage);
    }
  }

  public getMixerSettings(): AudioMixerSettings {
    return {
      muted: this.muted,
      volume: this.volume,
      sfxVolume: this.sfxVolume,
      uiVolume: this.uiVolume,
      voiceVolume: this.voiceVolume,
      bgmVolume: this.bgmVolume,
      stereoPanEnabled: this.stereoPanEnabled,
    };
  }

  /**
   * Automatically suspends AudioContext & pauses loop timers when browser tab is hidden
   * (prevents background audio leakage on iOS Safari / Android Chrome / Desktop).
   */
  public setTabHidden(hidden: boolean): void {
    if (this.tabHidden === hidden) return;
    this.tabHidden = hidden;
    if (hidden) {
      this.venue?.close();this.venueActive=false;
      this.stopBgmTimer();
      this.stopRallyDrumTimer();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx && this.gestureUnlocked && !this.disposed && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if(this.musicMode==='match')this.setVenue(this.arena,this.practice);
      if (this.musicMode !== 'none' && this.gestureUnlocked) {
        this.ensureBgmLoop();
      }
      if (this.rallyCount >= AUDIO_CONFIG.buses.rallyDrumStartCount) {
        this.ensureRallyDrumTimer();
      }
    }
  }

  private syncMasterGain(timeConstant: number = 0.02): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted || this.temporaryDucked ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if(mode!=='match'){this.venue?.close();this.venueActive=false;this.replaying=false;
       if(this.ctx)this.reverbReturnGain?.gain.setTargetAtTime(.45,this.ctx.currentTime,.12);
    }
    this.bgmStep = 0;
    this.stopBgmTimer();
    if (mode !== 'none' && this.gestureUnlocked && !this.tabHidden) {
      this.ensureBgmLoop();
    }
  }

  public setCrowdAmbience(active: boolean): void {
    this.crowdActive = active;
    if (active && this.gestureUnlocked) {
      this.ensureCrowdLoop();
    }
    this.syncAmbienceLevel();
  }

  // ==========================================================================
  // AUDIO CONTEXT, BUS TREE, REVERB & LAZY TONE RIG
  // ==========================================================================

  private buildGymReverbImpulse(ctx: AudioContext): AudioBuffer {
    const dur = AUDIO_CONFIG.buses.reverbDurationSec;
    const decay = AUDIO_CONFIG.buses.reverbDecay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env * 0.5;
      }
    }
    return buf;
  }

  private initToneRig(ctx: AudioContext, sfxDest: GainNode): void {
    if (this.toneInitAttempted || this.toneRig) return;
    this.toneInitAttempted = true;
    void import('tone')
      .then((Tone) => {
        if (this.disposed || this.ctx !== ctx || this.toneRig) return;
        Tone.setContext(new Tone.Context(ctx));

        const outGain = new Tone.Gain(0.72);
        outGain.connect(sfxDest as unknown as ToneType.InputNode);

        const membrane = new Tone.MembraneSynth({
          pitchDecay: 0.06,
          octaves: 5,
          oscillator: { type: 'sine' },
          envelope: { attack: 0.002, decay: 0.34, sustain: 0.01, release: 0.28 },
        }).connect(outGain);

        const metal = new Tone.MetalSynth({
          envelope: { attack: 0.002, decay: 0.24, release: 0.16 },
          harmonicity: 5.1,
          modulationIndex: 22,
          resonance: 3400,
          octaves: 1.4,
        }).connect(outGain);
        metal.volume.value = -10;

        const poly = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.012, decay: 0.35, sustain: 0.22, release: 0.9 },
        }).connect(outGain);
        poly.volume.value = -12;

        this.toneRig = { membrane, metal, poly, outGain };
      })
      .catch(() => {
        this.toneRig = null;
      });
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || this.muted || this.tabHidden || !this.gestureUnlocked) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        const now = this.ctx.currentTime;

        // 1. Master Bus -> Brickwall Limiter Compressor -> Destination
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          this.muted || this.temporaryDucked ? 0 : this.volume,
          now
        );

        this.masterCompressor = this.ctx.createDynamicsCompressor();
        this.masterCompressor.threshold.setValueAtTime(AUDIO_CONFIG.buses.limiterThresholdDb, now);
        this.masterCompressor.knee.setValueAtTime(AUDIO_CONFIG.buses.limiterKneeDb, now);
        this.masterCompressor.ratio.setValueAtTime(AUDIO_CONFIG.buses.limiterRatio, now);
        this.masterCompressor.attack.setValueAtTime(AUDIO_CONFIG.buses.limiterAttackSec, now);
        this.masterCompressor.release.setValueAtTime(AUDIO_CONFIG.buses.limiterReleaseSec, now);

        this.masterGain.connect(this.masterCompressor);
        this.masterCompressor.connect(this.ctx.destination);

        // 2. Shared Gymnasium Reverb Return
        this.reverbConvolver = this.ctx.createConvolver();
        this.reverbConvolver.buffer = this.buildGymReverbImpulse(this.ctx);
        this.reverbReturnGain = this.ctx.createGain();
        this.reverbReturnGain.gain.setValueAtTime(0.45, now);
        this.reverbConvolver.connect(this.reverbReturnGain);
        this.reverbReturnGain.connect(this.masterGain);

        // 3. SFX Bus (routed via hitStopBus so hit-stop can punch/tighten & bloom cleanly)
        this.hitStopBus = this.ctx.createGain();
        this.hitStopBus.gain.setValueAtTime(1.0, now);
        this.hitStopBus.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.sfxVolume, now);
        this.sfxGain.connect(this.hitStopBus);

        const sfxReverbSend = this.ctx.createGain();
        sfxReverbSend.gain.setValueAtTime(AUDIO_CONFIG.buses.reverbSendSfx, now);
        this.sfxGain.connect(sfxReverbSend);
        sfxReverbSend.connect(this.reverbConvolver);

        // 4. Dedicated UI Bus (clean, dry, zero gym reverb)
        this.uiGain = this.ctx.createGain();
        this.uiGain.gain.setValueAtTime(this.uiVolume, now);
        this.uiGain.connect(this.masterGain);

        // 5. Voice / Kiai Bus (direct + gentle gym reverb send)
        this.voiceGain = this.ctx.createGain();
        this.voiceGain.gain.setValueAtTime(this.voiceVolume, now);
        this.voiceGain.connect(this.masterGain);

        const voiceReverbSend = this.ctx.createGain();
        voiceReverbSend.gain.setValueAtTime(AUDIO_CONFIG.buses.reverbSendVoice, now);
        this.voiceGain.connect(voiceReverbSend);
        voiceReverbSend.connect(this.reverbConvolver);

        // 6. Ducking Sub-Bus -> Music Bus + Ambience Bus (40-60% ducking on priority cues)
        this.duckGain = this.ctx.createGain();
        this.duckGain.gain.setValueAtTime(1.0, now);
        this.duckGain.connect(this.masterGain);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.setValueAtTime(AUDIO_CONFIG.buses.bgmBaseGain * this.bgmVolume, now);
        this.musicGain.connect(this.duckGain);

        this.ambienceGain = this.ctx.createGain();
        this.ambienceGain.gain.setValueAtTime(0.0001, now);
        this.ambienceGain.connect(this.duckGain);

        this.initToneRig(this.ctx, this.sfxGain);
        // Pre-bake all procedural SFX into AudioBuffers via OfflineAudioContext once
        void this.bufferBank.warmUp(this.ctx);
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended' && !this.tabHidden) {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.55);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    return this.ctx;
  }

  public unlock(): void {
    if (this.disposed) return;
    this.gestureUnlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended' && !this.tabHidden) {
      ctx.resume().catch(() => {});
    }
    if (ctx) {
      void this.bufferBank.warmUp(ctx);
      if(this.musicMode==="match"&&!this.venueActive)this.setVenue(this.arena,this.practice,true);
    }
    if (this.musicMode !== 'none' && !this.tabHidden) {
      this.ensureBgmLoop();
    }
    if (this.crowdActive) {
      this.ensureCrowdLoop();
      this.syncAmbienceLevel();
    }
  }

  /**
   * Exposes the shared AudioContext & Mixer buses so GachaRevealAudio shares ONE AudioManager,
   * automatic ducking, and unified F3 debug logging.
   */
  public getSharedBusHandle(): SharedAudioBusHandle | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.uiGain || !this.voiceGain || !this.masterGain) return null;
    return {
      ctx,
      sfxBus: this.sfxGain,
      uiBus: this.uiGain,
      voiceBus: this.voiceGain,
      masterGain: this.masterGain,
      noiseBuffer: this.noiseBuffer,
      playZzfxPreset: (key, pan = 0, gainScale = 1) => {
        this.playZzfxBuffer(ctx, `tr:${key}`, AUDIO_CONFIG.zzfxTransients[key], pan, gainScale);
      },
      playToneChord: (notes, duration, velocity = 0.65) => {
        this.playTonePolyChord(notes, duration, velocity);
      },
      playToneSubBoom: (note, duration, velocity = 0.85) => {
        this.playToneMembraneHit(note, duration, velocity);
      },
      triggerDuck: (holdSec, depthGain) => {
        this.triggerImpactDuck(holdSec, depthGain);
      },
      logExternalEvent: (event, detail) => {
        const spec = SFX_EVENT_SPECS[event];
        this.voicePool.recordLog({
          event,
          bus: spec.bus,
          priority: spec.priority,
          variant: 0,
          timeMs: performance.now(),
          status: 'played',
          detail,
        });
      },
      playKiai: (characterId, action, opts) => {
        return this.playKiai(characterId, action, opts);
      },
    };
  }

  private getBusNode(bus: Exclude<AudioBusName, 'master'>): GainNode | null {
    switch (bus) {
      case 'sfx':
        return this.sfxGain;
      case 'ui':
        return this.uiGain;
      case 'ambience':
        return this.duckGain; // Transient crowd reactions sit above ambience bed on duckGain
      case 'music':
        return this.musicGain;
      case 'voice':
        return this.voiceGain;
    }
  }

  private routeToBus(ctx: AudioContext, bus: GainNode, pan: number): AudioNode {
    if (
      !this.stereoPanEnabled ||
      Math.abs(pan) < 0.01 ||
      typeof ctx.createStereoPanner !== 'function'
    ) {
      return bus;
    }
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ctx.currentTime);
    panner.connect(bus);
    return panner;
  }

  // ==========================================================================
  // CORE PRE-BAKED BUFFER PLAYBACK ENGINE (VOICE POOL + VARIATION + DUCKING)
  // ==========================================================================

  public playBufferedEvent(
    event: SfxEventId,
    options?: {
      bufferPrefix?: string; // Override buffer family key (e.g. 'skill_impact:lightning')
      variantCountOverride?: number;
      worldX?: number;
      pan?: number;
      gainScale?: number;
      playbackRateScale?: number;
      dopplerEndRate?: number; // If set, smoothly sweeps playbackRate over buffer duration
      bypassVariation?: boolean;
      bypassCooldown?: boolean;
      priorityBoost?: number;
      detail?: string;
    }
  ): boolean {
    const spec = SFX_EVENT_SPECS[event];
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    if (this.muted || this.tabHidden || this.disposed) {
      this.voicePool.recordLog({
        event,
        bus: spec.bus,
        priority: spec.priority,
        variant: 0,
        timeMs: nowMs,
        status: 'muted',
        detail: options?.detail,
      });
      return false;
    }

    const ctx = this.ensureContext();
    const busNode = this.getBusNode(spec.bus);
    if (!ctx || !busNode) return false;

    const prefix = options?.bufferPrefix ?? event;
    const varCount = options?.variantCountOverride ?? spec.variants;
    const variantIdx = this.voicePool.pickVariant(prefix, varCount);
    const cacheKey = `${prefix}:${variantIdx}`;

    const cachedBuf = this.bufferBank.getCached(cacheKey);
    const estDurMs = cachedBuf ? cachedBuf.duration * 1000 : 280;

    const acq = this.voicePool.tryAcquire(event, estDurMs, nowMs, {
      cooldownKey: event,
      priorityBoost: options?.priorityBoost,
      variantIndex: variantIdx,
      bypassCooldown: options?.bypassCooldown,
      detail: options?.detail,
    });
    if (!acq.allowed) return false;

    // Auto-duck music & ambience by 40-60% for high-priority events
    if (spec.duck) {
      this.triggerImpactDuck(spec.duck.holdSec, spec.duck.targetGain, spec.duck.releaseSec);
    }

    const organic = options?.bypassVariation
      ? { playbackRate: 1.0, gainMult: 1.0 }
      : this.voicePool.sampleOrganicVariation();
    const rate = Math.max(0.35, Math.min(2.6, organic.playbackRate * (options?.playbackRateScale ?? 1)));
    const distAtten =
      spec.bus === 'sfx' ? computeDistanceAttenuation(options?.worldX, this.cameraFocusX) : 1.0;
    const finalGain = Math.max(0.01, Math.min(1.8, (options?.gainScale ?? 1) * organic.gainMult * distAtten));
    const pan =
      options?.pan !== undefined
        ? options.pan
        : spec.bus === 'ui'
          ? 0
          : worldXToStereoPan(options?.worldX);

    const startPlayback = (buf: AudioBuffer | null) => {
      if (!buf || this.disposed || this.ctx !== ctx) {
        this.voicePool.releaseVoice(acq.voiceId);
        return;
      }
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(rate, t0);
      if (options?.dopplerEndRate !== undefined) {
        const endRate = Math.max(0.4, Math.min(2.4, options.dopplerEndRate));
        src.playbackRate.exponentialRampToValueAtTime(endRate, t0 + buf.duration / rate);
      }

      const g = ctx.createGain();
      g.gain.setValueAtTime(finalGain, t0);

      const dest = this.routeToBus(ctx, busNode, pan);
      src.connect(g);
      g.connect(dest);

      src.onended = () => {
        this.voicePool.releaseVoice(acq.voiceId);
        try {
          src.disconnect();
          g.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      };

      this.voicePool.attachStopHandler(acq.voiceId, () => {
        try {
          const stopNow = ctx.currentTime;
          g.gain.cancelScheduledValues(stopNow);
          g.gain.setTargetAtTime(0.0001, stopNow, 0.01);
          src.stop(stopNow + 0.035);
        } catch {
          // Ignore already stopped source
        }
      });

      try {
        src.start(t0);
      } catch {
        this.voicePool.releaseVoice(acq.voiceId);
      }
    };

    if (cachedBuf) {
      startPlayback(cachedBuf);
    } else {
      // Cold-start first frame before batch warm-up finishes: bake this key immediately & play
      void this.bufferBank.bakeKey(ctx, cacheKey).then(startPlayback);
    }

    return true;
  }

  private getOrBuildZzfxBuffer(
    ctx: AudioContext,
    cacheKey: string,
    params: readonly (number | undefined)[]
  ): AudioBuffer | null {
    const cached = this.zzfxBufferCache.get(cacheKey);
    if (cached && cached.sampleRate === ZZFX_SAMPLE_RATE) {
      return cached;
    }
    try {
      const samples = buildZzfxSamples(...params);
      if (!samples || samples.length === 0) return null;
      const buf = ctx.createBuffer(1, samples.length, ZZFX_SAMPLE_RATE);
      buf.getChannelData(0).set(samples);
      this.zzfxBufferCache.set(cacheKey, buf);
      return buf;
    } catch {
      return null;
    }
  }

  private playZzfxBuffer(
    ctx: AudioContext,
    cacheKey: string,
    params: readonly (number | undefined)[],
    pan: number = 0,
    gainScale: number = 1.0,
    playbackRate: number = 1.0
  ): void {
    if (!this.sfxGain) return;
    const buf = this.getOrBuildZzfxBuffer(ctx, cacheKey, params);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.01, gainScale), ctx.currentTime);

    const dest = this.routeToBus(ctx, this.sfxGain, pan);
    src.connect(g);
    g.connect(dest);
    src.start(ctx.currentTime);
  }

  private playToneMembraneHit(note: string, duration: string, velocity: number = 0.8): void {
    if (!this.toneRig || this.muted || this.disposed) return;
    try {
      this.toneRig.membrane.triggerAttackRelease(note, duration, undefined, velocity);
    } catch {
      // Ignore Tone timing collisions
    }
  }

  private playToneMetalHit(frequencyHz: number, duration: string, velocity: number = 0.45): void {
    if (!this.toneRig || this.muted || this.disposed) return;
    try {
      this.toneRig.metal.triggerAttackRelease(frequencyHz, duration, undefined, velocity);
    } catch {
      // Ignore Tone timing collisions
    }
  }

  private playTonePolyChord(notes: string[], duration: string, velocity: number = 0.65): void {
    if (!this.toneRig || this.muted || this.disposed) return;
    try {
      this.toneRig.poly.triggerAttackRelease(notes, duration, undefined, velocity);
    } catch {
      // Ignore Tone timing collisions
    }
  }

  // ==========================================================================
  // DUCKING (40-60%) & HIT-STOP SYNCHRONIZATION
  // ==========================================================================

  /**
   * Smoothly ducks music & crowd ambience by 40-60% (targetGain 0.40..0.60) during
   * high-priority hits, S+/SS skills, whistles, and point scores, then restores smoothly.
   */
  /**
   * "Calm Before The Storm" Audio Ducking (0.25–0.30s):
   * Smoothly lowers BGM & crowd ambience to ~38% during high Boom Jumps or Skill windups,
   * creating dramatic tension before bursting back at the exact spike impact frame!
   */
  public triggerPreImpactDuck(durationSec: number = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.duckGain || this.muted) return;
    const now = ctx.currentTime;
    const hold = Math.max(0.18, Math.min(0.42, durationSec));
    this.currentDuckLevel = 0.38;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, now);
    this.duckGain.gain.linearRampToValueAtTime(0.38, now + 0.045);
    this.duckGain.gain.setValueAtTime(0.38, now + hold);
    this.duckGain.gain.linearRampToValueAtTime(1.0, now + hold + 0.16);
  }

  /**
   * Snaps background & crowd back explosively right as the hand strikes the ball.
   */
  public releasePreImpactDuckBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.duckGain || this.muted) return;
    const now = ctx.currentTime;
    this.currentDuckLevel = 1.0;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(Math.max(0.38, this.duckGain.gain.value), now);
    this.duckGain.gain.linearRampToValueAtTime(1.14, now + 0.025);
    this.duckGain.gain.linearRampToValueAtTime(1.0, now + 0.22);
  }

  public triggerImpactDuck(
    holdSec: number = AUDIO_CONFIG.ducking.impactDuckHoldSec,
    depthGain: number = AUDIO_CONFIG.ducking.impactDuckGain,
    releaseSec: number = AUDIO_CONFIG.ducking.impactDuckReleaseSec
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.duckGain) return;
    const now = ctx.currentTime;
    const clampedDepth = Math.max(0.25, Math.min(0.7, depthGain));
    this.currentDuckLevel = clampedDepth;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, now);
    this.duckGain.gain.linearRampToValueAtTime(clampedDepth, now + 0.014);
    this.duckGain.gain.setValueAtTime(clampedDepth, now + holdSec);
    this.duckGain.gain.linearRampToValueAtTime(1.0, now + holdSec + releaseSec);
  }

  /**
   * Synchronizes SFX bus with gameplay hit-stop freeze frames:
   * briefly tightens background & holds punch compression during hit-stop,
   * then blooms back out on release.
   */
  public onHitStopStart(durationSec: number): void {
    const ctx = this.ensureContext();
    this.hitStopActive = true;
    if (!ctx || !this.hitStopBus) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.03, Math.min(0.32, durationSec));
    // Duck music/ambience deeper while frozen in impact frame
    this.triggerImpactDuck(dur + 0.05, AUDIO_CONFIG.ducking.hitStopDuckGain, 0.24);
    // Accent initial punch on SFX bus then hold tight tension until hit-stop ends
    this.hitStopBus.gain.cancelScheduledValues(now);
    this.hitStopBus.gain.setValueAtTime(1.16, now);
    this.hitStopBus.gain.linearRampToValueAtTime(0.86, now + Math.min(0.035, dur * 0.6));
  }

  public onHitStopEnd(): void {
    if (!this.hitStopActive) return;
    this.hitStopActive = false;
    const ctx = this.ensureContext();
    if (!ctx || !this.hitStopBus) return;
    const now = ctx.currentTime;
    // Explosive release bloom right as physics unfreezes
    this.hitStopBus.gain.cancelScheduledValues(now);
    this.hitStopBus.gain.setValueAtTime(this.hitStopBus.gain.value, now);
    this.hitStopBus.gain.linearRampToValueAtTime(1.12, now + 0.02);
    this.hitStopBus.gain.linearRampToValueAtTime(1.0, now + 0.14);
  }

  // ==========================================================================
  // RALLY ESCALATION (CROWD SWELL + DRUM PULSE FROM RALLY >= 6)
  // ==========================================================================

  public setRallyEscalation(rallyCount: number): void {
    const clamped = Math.max(0, Math.floor(rallyCount));
    if (this.rallyCount === clamped) return;
    this.rallyCount = clamped;
    this.syncAmbienceLevel();

    if (clamped >= AUDIO_CONFIG.buses.rallyDrumStartCount && this.gestureUnlocked && !this.tabHidden) {
      this.ensureRallyDrumTimer();
    } else if (clamped < AUDIO_CONFIG.buses.rallyDrumStartCount) {
      this.stopRallyDrumTimer();
    }
  }

  public resetRallyEscalation(): void {
    this.rallyCount = 0;
    this.stopRallyDrumTimer();
    this.syncAmbienceLevel();
  }

  private ensureRallyDrumTimer(): void {
    if (this.rallyDrumTimerId !== null || this.disposed) return;
    this.rallyDrumStep = 0;
    this.rallyDrumTimerId = setInterval(() => {
      if (
        this.disposed ||
        this.muted ||
        this.tabHidden ||
        this.rallyCount < AUDIO_CONFIG.buses.rallyDrumStartCount
      ) {
        return;
      }
      // Subtle stadium heartbeat: downbeat + light offbeat every 4 steps
      const intensity = Math.min(1.0, 0.24 + (this.rallyCount - 5) * 0.08);
      const isAccent = this.rallyDrumStep % 2 === 0;
      this.playBufferedEvent('rally_drum', {
        gainScale: (isAccent ? 0.36 : 0.22) * intensity * Math.max(0.3, this.bgmVolume),
        playbackRateScale: isAccent ? 1.0 : 1.12,
        detail: `rally=${this.rallyCount}`,
      });
      this.rallyDrumStep = (this.rallyDrumStep + 1) % 8;
    }, 340);
  }

  private stopRallyDrumTimer(): void {
    if (this.rallyDrumTimerId !== null) {
      clearInterval(this.rallyDrumTimerId);
      this.rallyDrumTimerId = null;
    }
  }

  // ==========================================================================
  // CHARACTER KIAI FORMANT VOICE API
  // ==========================================================================

  public playKiai(
    characterId: string,
    action: KiaiAction,
    options?: {
      worldX?: number;
      pan?: number;
      intensity?: number;
      force?: boolean;
      isHuman?: boolean;
      role?: PlayerRole;
      rarity?: CharacterRarity;
    }
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain || this.voiceVolume <= 0.001) return false;
    const pan = options?.pan !== undefined ? options.pan : worldXToStereoPan(options?.worldX);
    const dest = this.routeToBus(ctx, this.voiceGain, pan);
    const ok = this.kiaiSynth.playKiai(ctx, dest, this.noiseBuffer, characterId, action, options);
    if (ok) {
      this.voicePool.recordLog({
        event: 'kiai_voice',
        bus: 'voice',
        priority: SFX_EVENT_SPECS.kiai_voice.priority,
        variant: 0,
        timeMs: performance.now(),
        status: 'played',
        detail: `${characterId}:${action}`,
      });
    }
    return ok;
  }

  // ==========================================================================
  // UNCHANGED BGM SEQUENCER & SEAMLESS CROWD AMBIENCE BED
  // ==========================================================================

  private stopBgmTimer(): void {
    if (this.bgmTimerId !== null) {
      clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private ensureBgmLoop(): void {
    if (this.disposed || this.musicMode === 'none' || !this.gestureUnlocked || this.tabHidden) return;
    if (this.bgmTimerId !== null) return;

    const stepMs = this.musicMode === 'match' ? 220 : 280;
    this.bgmTimerId = setInterval(() => {
      if (this.disposed || this.muted || this.tabHidden || this.musicMode === 'none' || this.bgmVolume <= 0.001) {
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx || !this.musicGain || ctx.state !== 'running') return;
      this.scheduleBgmStep(ctx, this.musicGain);
    }, stepMs);
  }

  private scheduleBgmStep(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime + 0.02;
    if (this.musicMode === 'menu') {
      const melFreq = MENU_MELODY[this.bgmStep % MENU_MELODY.length];
      this.playMusicNote(ctx, dest, now, 'triangle', melFreq, 0.24, 0.095, 2200);
      if (this.bgmStep % 2 === 0) {
        const bassFreq = MENU_BASS[Math.floor(this.bgmStep / 2) % MENU_BASS.length];
        this.playMusicNote(ctx, dest, now, 'sine', bassFreq, 0.48, 0.11);
      }
    } else if (this.musicMode === 'match') {
      const tune=2**(venues[this.arena].pitch/12);
      const leadFreq = MATCH_LEAD[this.bgmStep % MATCH_LEAD.length]*tune;
      if(!this.practice&&this.urgent&&this.bgmStep%4===2)this.playToneTo(ctx,dest,now,'sine',158,52,.125,.12);
      if(this.replaying)return;
      if (leadFreq > 0) {
        this.playMusicNote(ctx, dest, now, 'triangle', leadFreq, 0.17, 0.105, 2800);
        if (this.bgmStep % 4 === 0) {
          this.playMusicNote(ctx, dest, now, 'sine', leadFreq * 1.5, 0.14, 0.04);
        }
      }
      const bassFreq = MATCH_BASS[this.bgmStep % MATCH_BASS.length]*tune;
      this.playMusicNote(ctx, dest, now, 'sawtooth', bassFreq, 0.16, 0.075, 580);

      if (this.bgmStep % 4 === 0) {
        this.playToneTo(ctx, dest, now, 'sine', 128, 44, 0.09, 0.16);
      } else if (this.bgmStep % 2 === 1) {
        this.playNoiseTo(ctx, dest, now, 6200, 2.2, 0.032, 0.04);
      }
    }
    this.bgmStep = (this.bgmStep + 1) % 64;
  }

  private playMusicNote(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    type: OscillatorType,
    freq: number,
    dur: number,
    vol: number,
    lowpassFreq?: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    if (lowpassFreq) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpassFreq, startTime);
      osc.connect(lp);
      lp.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private ensureCrowdLoop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain || this.crowdSource) return;

    const src = ctx.createBufferSource();
    src.buffer = this.bufferBank.getCrowdLoop(ctx);
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, ctx.currentTime);
    bp.Q.setValueAtTime(0.75, ctx.currentTime);

    src.connect(bp);
    bp.connect(this.ambienceGain);
    src.start();
    this.crowdSource = src;
  }

  private syncAmbienceLevel(): void {
    if (!this.ctx || !this.ambienceGain) return;
    // Rally escalation swells gymnasium crowd smoothly up to ambienceMaxRallyMult
    const rallyMult =
      1 +
      Math.min(
        AUDIO_CONFIG.buses.ambienceMaxRallyMult - 1,
        Math.max(0, this.rallyCount - 2) * 0.14
      );
    const target =
      this.crowdActive && !this.muted && venues[this.arena].rows>0
        ? Math.max(0.0001, AUDIO_CONFIG.buses.ambienceBaseGain * this.bgmVolume * rallyMult*(this.replaying?.38:Math.min(1.25,.32+venues[this.arena].rows*.22)))
        : 0.0001;
    this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
  }

  public playCrowdCheer(intensity: number = 0.8): void {
    if(this.practice||!venues[this.arena].rows)return;
    const clamped = Math.max(0.3, Math.min(1.2, intensity)) * Math.max(0.28, this.bgmVolume);
    this.playBufferedEvent('crowd_cheer', {
      gainScale: clamped * 0.62,
      detail: `int=${intensity.toFixed(2)}`,
    });
  }

  public playCrowdSigh(intensity: number = 0.75): void {
    if(this.practice||!venues[this.arena].rows)return;
    const clamped = Math.max(0.25, Math.min(1.1, intensity)) * Math.max(0.28, this.bgmVolume);
    this.playBufferedEvent('crowd_sigh', {
      gainScale: clamped * 0.56,
      detail: `int=${intensity.toFixed(2)}`,
    });
  }

  // ==========================================================================
  // BALL, COURT MOVEMENT & MATCH SFX (PRE-BAKED BUFFER BANK)
  // ==========================================================================

  public playFootstep(intensity: number = 0.5, worldX?: number): void {
    this.playBufferedEvent('footstep', {
      worldX,
      gainScale: Math.max(0.2, Math.min(0.7, intensity * 0.55)),
    });
  }

  public playShoeSqueak(intensity: number = 0.7, worldX?: number): void {
    this.playBufferedEvent('shoe_squeak', {
      worldX,
      gainScale: Math.max(0.22, Math.min(0.85, intensity * 0.62)),
    });
  }

  public playJump(worldX?: number): void {
    this.playBufferedEvent('jump_light', { worldX, gainScale: 0.72 });
  }

  /**
   * Heavy athletic stomp + shoe grip squeak + calm-before-storm audio duck on Boom Jump takeoff!
   */
  public playBoomJumpStomp(worldX?: number): void {
    this.playBufferedEvent('floor_in', {
      worldX,
      gainScale: 0.92,
      playbackRateScale: 0.72,
      detail: 'boom_jump_stomp',
    });
    this.playShoeSqueak(0.85, worldX);
    this.playToneMembraneHit('G1', '16n', 0.62);
    this.triggerPreImpactDuck(0.28);
  }

  /**
   * 3-Tier Speed-Scaled Spike SFX (calibrated for realistic 1.6 arcadeSpeedScale):
   * - < 105 km/h: crisp compact pop
   * - 105–142 km/h: heavy strike + gymnasium hall reverb swell
   * - > 142 km/h (or Skill / Super Apex): explosive spike + sonic air crack + deep sub-bass punch
   */
  /**
   * Deduplicated unified touch audio dispatcher: fires at most once per `touchId`
   * and maps each touch tier cleanly (soft pass, normal spike, Perfect Spike bass,
   * solid block, or heavy break/skill with brief BGM ducking).
   */
  public playTouchFeedback(
    plan: ResolvedTouchFeedbackPlan,
    packet: TouchFeedbackPacket
  ): boolean {
    const id = packet.touchId ?? plan.touchId;
    if (this.muted) {
      return false;
    }
    if (id === this.lastTouchAudioId) {
      return false;
    }
    this.lastTouchAudioId = id;
    if (plan.audioBgmDuckSec > 0) {
      this.triggerImpactDuck(plan.audioBgmDuckSec, plan.audioCue === 'heavy_break_skill' ? 0.42 : 0.65);
    }
    switch (plan.audioCue) {
      case 'soft_pass': {
        const incomingKmh = packet.incomingSpeedKmh ?? packet.speedKmh;
        const speedNorm = Math.max(0, Math.min(1, (incomingKmh - 55) / 95));
        if (packet.kind === 'set') {
          this.playContact('set', 0.46 + speedNorm * 0.24, packet.x);
        } else if (packet.kind === 'dive') {
          this.playDiveSave(packet.x, incomingKmh >= 110);
        } else if (incomingKmh >= 110) {
          this.playBufferedEvent('receive_heavy', {
            worldX: packet.x,
            gainScale: 0.86 + speedNorm * 0.26,
            detail: `${Math.round(incomingKmh)}kmh`,
          });
        } else {
          this.playContact('receive', 0.48 + speedNorm * 0.36, packet.x, {
            isMishit: packet.grade === 'BAD',
          });
        }
        return true;
      }
      case 'normal_spike':
        this.playSpeedTieredSpike(Math.min(138, packet.speedKmh), packet.x, {
          isSkill: false,
          isSuperApex: false,
        });
        return true;
      case 'perfect_spike_bass':
        this.playSpeedTieredSpike(Math.max(145, packet.speedKmh), packet.x, {
          isSkill: false,
          isSuperApex: true,
        });
        return true;
      case 'block_solid':
        if (packet.grade === 'PERFECT') {
          this.playContact('block_perfect', 1.0, packet.x);
          this.playToneMembraneHit('C1', '8n', 0.72);
        } else {
          this.playContact('block_normal', 0.86, packet.x);
        }
        return true;
      case 'heavy_break_skill':
        if (packet.kind === 'block_break') {
          this.playContact('block_normal', 1.0, packet.x);
          this.playToneMembraneHit('C1', '8n', 0.78);
        } else {
          this.playSpeedTieredSpike(Math.max(150, packet.speedKmh), packet.x, {
            isSkill: true,
            isSuperApex: true,
          });
        }
        return true;
    }
  }

  public playSpeedTieredSpike(
    speedKmh: number,
    worldX?: number,
    options?: { isSkill?: boolean; isSuperApex?: boolean }
  ): void {
    const isUltra = speedKmh > 142 || Boolean(options?.isSkill) || Boolean(options?.isSuperApex);
    const isHeavy = !isUltra && speedKmh >= 105;

    if (isUltra) {
      this.releasePreImpactDuckBurst();
      this.playBufferedEvent('spike_skill', {
        worldX,
        gainScale: 1.18,
        priorityBoost: 14,
        detail: `ultra_${Math.round(speedKmh)}kmh`,
      });
      // Deep sub-bass punch + sonic air crack
      this.playToneMembraneHit('C1', '8n', 0.85);
      const ctx = this.ensureContext();
      if (ctx && this.sfxGain && !this.muted) {
        const now = ctx.currentTime;
        this.playToneTo(ctx, this.sfxGain, now, 'sine', 96, 32, 0.24, 0.22);
        this.playNoiseTo(ctx, this.sfxGain, now, 4800, 1.8, 0.19, 0.065);
      }
      return;
    }

    if (isHeavy) {
      this.releasePreImpactDuckBurst();
      this.playBufferedEvent('spike_heavy', {
        worldX,
        gainScale: 1.04,
        detail: `heavy_${Math.round(speedKmh)}kmh`,
      });
      // Gymnasium hall reverb accent
      const ctx = this.ensureContext();
      if (ctx && this.reverbReturnGain && !this.muted) {
        const now = ctx.currentTime;
        const base = this.reverbReturnGain.gain.value;
        this.reverbReturnGain.gain.cancelScheduledValues(now);
        this.reverbReturnGain.gain.setValueAtTime(Math.min(0.62, base + 0.16), now);
        this.reverbReturnGain.gain.setTargetAtTime(base, now + 0.18, 0.14);
      }
      return;
    }

    // < 100-115 km/h: crisp tight pop
    this.playBufferedEvent('spike_normal', {
      worldX,
      gainScale: Math.max(0.62, Math.min(0.92, 0.58 + (speedKmh / 120) * 0.34)),
      detail: `pop_${Math.round(speedKmh)}kmh`,
    });
  }

  /**
   * Subtle crisp net-tape rustle & cord twang when ball grazes the top net tape.
   */
  public playNetCordBrush(worldX?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    this.playNoiseTo(ctx, this.sfxGain, now, 2350, 2.6, 0.095, 0.055);
    this.playToneTo(ctx, this.sfxGain, now, 'triangle', 190, 118, 0.085, 0.065);
    this.playBufferedEvent('net_hit', { worldX, gainScale: 0.42, playbackRateScale: 1.24, detail: 'cord_brush' });
  }

  /**
   * Extra-heavy low THUD for Shut-Down Kill Blocks!
   */
  public playShutDownBlock(worldX?: number): void {
    this.playBufferedEvent('block_kill', { worldX, gainScale: 1.16, priorityBoost: 12, detail: 'shut_down' });
    this.playToneMembraneHit('D1', '8n', 0.8);
    this.playToneMetalHit(240, '16n', 0.32);
    this.triggerImpactDuck(0.14, 0.44);
  }

  public playAirStep(worldX?: number): void {
    this.playBufferedEvent('air_step', { worldX, gainScale: 0.92 });
  }

  public playDiveSave(worldX?: number, heavy: boolean = false): void {
    this.playBufferedEvent('dive_save', {
      worldX,
      gainScale: heavy ? 1.05 : 0.85,
      detail: heavy ? 'heavy' : 'normal',
    });
    this.playShoeSqueak(heavy ? 0.95 : 0.7, worldX);
  }

  public playParticleTick(worldX?: number, gainScale: number = 0.45): void {
    this.playBufferedEvent('particle_tick', { worldX, gainScale });
  }

  public playThunderSpike(worldX?: number, intensity: number = 1.0): void {
    const f = Math.max(0.6, Math.min(1.25, intensity));
    this.playBufferedEvent('spike_skill', {
      worldX,
      gainScale: 1.05 * f,
      detail: 'thunder_spike',
    });
    this.playSkillStage('impact', {
      characterId: 'nishikawa',
      element: 'lightning',
      rarity: 'S+',
      worldX,
      intensity: f,
    });
    this.playToneMembraneHit('C1', '4n', Math.min(1, 0.75 * f));
  }

  public playFloorSlam(worldX?: number, intensity: number = 1.0): void {
    const f = Math.max(0.55, Math.min(1.25, intensity));
    this.playBufferedEvent('floor_in', {
      worldX,
      gainScale: 1.12 * f,
      playbackRateScale: 0.86,
      priorityBoost: 12,
      detail: 'floor_slam',
    });
    this.triggerImpactDuck(0.14, 0.48);
    this.playToneMembraneHit('D1', '8n', Math.min(1, 0.72 * f));
  }

  public playShieldBreak(level: 1 | 2 | 3, worldX?: number): void {
    if (level >= 3) {
      this.playBufferedEvent('shield_shatter', { worldX, gainScale: 1.05, detail: 'lvl3' });
      this.playToneMetalHit(620, '8n', 0.36);
    } else {
      this.playBufferedEvent('shield_crack', {
        worldX,
        gainScale: level === 2 ? 0.95 : 0.7,
        playbackRateScale: level === 2 ? 1.08 : 0.94,
        detail: `lvl${level}`,
      });
    }
  }

  public playTimingGrade(grade: TimingGrade, worldX?: number): void {
    if (grade === 'PERFECT') {
      this.playBufferedEvent('timing_perfect', { worldX, gainScale: 0.72 });
    } else if (grade === 'BAD') {
      this.playBufferedEvent('timing_bad', { worldX, gainScale: 0.65 });
    }
  }

  public playContact(
    kind: ContactKind,
    force: number = 0.6,
    worldX?: number,
    options?: { isMishit?: boolean; isSkill?: boolean }
  ): void {
    const f = Math.max(0.25, Math.min(1.2, force));
    const gainByForce = 0.62 + f * 0.48;

    switch (kind) {
      case 'receive': {
        this.playBufferedEvent(options?.isMishit ? 'receive_mishit' : 'receive_clean', {
          worldX,
          gainScale: gainByForce,
          detail: options?.isMishit ? 'mishit' : 'clean',
        });
        break;
      }
      case 'set': {
        this.playBufferedEvent('set_soft', { worldX, gainScale: 0.72 + f * 0.25 });
        break;
      }
      case 'tip': {
        this.playBufferedEvent('tip_soft', { worldX, gainScale: 0.68 + f * 0.25 });
        break;
      }
      case 'roll': {
        this.playBufferedEvent('roll_shot', { worldX, gainScale: 0.8 + f * 0.25 });
        break;
      }
      case 'serve_float':
      case 'serve_standing': {
        this.playBufferedEvent('serve_light', { worldX, gainScale: gainByForce });
        break;
      }
      case 'serve_jump':
      case 'serve_power': {
        this.playBufferedEvent('serve_jump', {
          worldX,
          gainScale: kind === 'serve_power' ? Math.min(1.2, gainByForce * 1.15) : gainByForce,
          detail: kind,
        });
        if (kind === 'serve_power') {
          this.playToneMembraneHit('E1', '8n', 0.6);
        }
        break;
      }
      case 'block_perfect': {
        this.playBufferedEvent('block_kill', { worldX, gainScale: 1.05 });
        this.playToneMetalHit(280, '16n', 0.3);
        break;
      }
      case 'block_normal': {
        this.playBufferedEvent('block_hit', { worldX, gainScale: gainByForce });
        break;
      }
      case 'spike': {
        if (options?.isSkill || f >= 0.96) {
          this.playBufferedEvent('spike_skill', {
            worldX,
            gainScale: Math.min(1.22, 0.95 + f * 0.22),
            detail: options?.isSkill ? 'skill' : 'extreme',
          });
          this.playToneMembraneHit('C1', '8n', 0.65);
        } else if (f >= 0.74) {
          this.playBufferedEvent('spike_heavy', {
            worldX,
            gainScale: Math.min(1.12, 0.8 + f * 0.28),
          });
        } else {
          this.playBufferedEvent('spike_normal', {
            worldX,
            gainScale: 0.65 + f * 0.35,
          });
        }
        break;
      }
    }
  }

  public playBallHit(tier: HitTier, worldX?: number): void {
    if (tier === 'extreme') {
      this.playContact('spike', 1.05, worldX, { isSkill: true });
    } else if (tier === 'heavy') {
      this.playContact('spike', 0.85, worldX);
    } else if (tier === 'medium') {
      this.playContact('spike', 0.62, worldX);
    } else {
      this.playContact('spike', 0.4, worldX);
    }
  }

  public playBlock(worldX?: number): void {
    this.playContact('block_perfect', 0.9, worldX);
  }

  public playFloorBounce(force: number = 0.5, worldX?: number, inBounds: boolean = true): void {
    const f = Math.max(0.25, Math.min(1.0, force));
    if (!inBounds) {
      this.playBufferedEvent('floor_out', { worldX, gainScale: 0.65 + f * 0.4, detail: 'out' });
      return;
    }
    if (f >= 0.88) {
      this.playFloorSlam(worldX, f);
      return;
    }
    this.playBufferedEvent('floor_in', { worldX, gainScale: 0.62 + f * 0.45, detail: 'in' });
  }

  public playBallOut(worldX?: number): void {
    this.playBufferedEvent('ball_out', { worldX, gainScale: 0.88 });
    this.playCrowdSigh(0.72);
  }

  public playNetHit(worldX?: number): void {
    this.playBufferedEvent('net_hit', { worldX, gainScale: 0.85 });
  }

  // ==========================================================================
  // 5-STAGE ELEMENTAL SKILL SFX + TIER LAYERS + EXCLUSIVE S+/SS STINGERS
  // ==========================================================================

  public playSkillStage(stage: SkillAudioStage, opts: SkillStagePlayOptions = {}): void {
    const element = opts.element ?? resolveSkillAudioElement(opts.characterId, opts.skillId);
    const rarity = opts.rarity ?? 'A';
    const intensity = Math.max(0.5, Math.min(1.3, opts.intensity ?? 1.0));
    const worldX = opts.worldX;

    if (stage === 'windup') {
      // Base windup buffer is 0.60s; adjust playbackRate so rising pitch matches actual windup duration
      const targetDur = Math.max(0.18, Math.min(1.4, opts.durationSec ?? 0.45));
      const stretchRate = Math.max(0.45, Math.min(2.2, 0.6 / targetDur));
      this.playBufferedEvent('skill_windup', {
        bufferPrefix: `skill_windup:${element}`,
        variantCountOverride: 1,
        worldX,
        playbackRateScale: stretchRate,
        bypassVariation: true,
        gainScale: 0.82 * intensity,
        detail: `${element}:${rarity}`,
      });
      return;
    }

    if (stage === 'release') {
      this.playBufferedEvent('skill_release', {
        bufferPrefix: `skill_release:${element}`,
        variantCountOverride: 3,
        worldX,
        gainScale: (rarity === 'C' ? 0.72 : 0.92) * intensity,
        detail: `${element}:${rarity}`,
      });
      // Tier layering: B adds color layer; A/S adds sub + shimmer; S+/SS plays unique exclusive stinger!
      if (rarity === 'B') {
        this.playBufferedEvent('skill_release', {
          bufferPrefix: 'skill_tier_b',
          variantCountOverride: 1,
          worldX,
          gainScale: 0.55 * intensity,
          bypassCooldown: true,
          detail: 'tier_B_color',
        });
      } else if (rarity === 'A' || rarity === 'S') {
        this.playBufferedEvent('skill_release', {
          bufferPrefix: 'skill_tier_as',
          variantCountOverride: 1,
          worldX,
          gainScale: (rarity === 'S' ? 0.78 : 0.62) * intensity,
          bypassCooldown: true,
          detail: `tier_${rarity}_shimmer`,
        });
      } else if (rarity === 'S+' || rarity === 'SS') {
        const stingerId = resolveExclusiveStingerId(opts.characterId, rarity);
        if (stingerId) {
          this.playBufferedEvent('skill_stinger', {
            bufferPrefix: `stinger_${stingerId}`,
            variantCountOverride: 1,
            worldX,
            gainScale: (rarity === 'SS' ? 0.96 : 0.86) * intensity,
            bypassVariation: true,
            detail: `${stingerId}:${rarity}`,
          });
        }
      }
      return;
    }

    if (stage === 'flight') {
      // Subtle Doppler shift across ball travel
      const startRate = opts.dopplerDir && opts.dopplerDir < 0 ? 1.05 : 1.08;
      const endRate = 0.88;
      this.playBufferedEvent('skill_flight', {
        bufferPrefix: `skill_flight:${element}`,
        variantCountOverride: 1,
        worldX,
        playbackRateScale: startRate,
        dopplerEndRate: endRate,
        bypassVariation: true,
        gainScale: 0.74 * intensity,
        detail: `${element}:doppler`,
      });
      return;
    }

    if (stage === 'impact') {
      this.playBufferedEvent('skill_impact', {
        bufferPrefix: `skill_impact:${element}`,
        variantCountOverride: 3,
        worldX,
        gainScale: (rarity === 'C' ? 0.78 : rarity === 'B' ? 0.88 : 1.02) * intensity,
        detail: `${element}:${rarity}`,
      });
      if (rarity === 'A' || rarity === 'S' || rarity === 'S+' || rarity === 'SS') {
        this.playBufferedEvent('skill_impact', {
          bufferPrefix: 'skill_tier_as',
          variantCountOverride: 1,
          worldX,
          gainScale: (rarity === 'S+' || rarity === 'SS' ? 0.75 : 0.55) * intensity,
          bypassCooldown: true,
          detail: `impact_tier_${rarity}`,
        });
      }
      return;
    }

    // stage === 'aftermath' (<= 0.4s elemental tail)
    this.playBufferedEvent('skill_aftermath', {
      bufferPrefix: `skill_aftermath:${element}`,
      variantCountOverride: 3,
      worldX,
      gainScale: 0.68 * intensity,
      detail: `${element}:aftermath`,
    });
  }

  /**
   * Backwards-compatible wrapper called when a player arms/activates a skill.
   */
  public playSkillActivate(
    trigger: 'spike' | 'set' | 'block',
    worldX?: number,
    meta?: { characterId?: string; skillId?: string; rarity?: CharacterRarity }
  ): void {
    const element =
      meta?.characterId || meta?.skillId
        ? resolveSkillAudioElement(meta.characterId, meta.skillId)
        : trigger === 'block'
          ? 'shield'
          : trigger === 'set'
            ? 'star'
            : 'fire';
    const rarity = meta?.rarity ?? 'A';
    this.playSkillStage('windup', {
      characterId: meta?.characterId,
      skillId: meta?.skillId,
      rarity,
      element,
      worldX,
      durationSec: 0.34,
    });
    // Follow immediately with release / exclusive stinger accent for S+/SS activation
    if (rarity === 'S+' || rarity === 'SS') {
      const stingerId = resolveExclusiveStingerId(meta?.characterId, rarity);
      if (stingerId) {
        this.playBufferedEvent('skill_stinger', {
          bufferPrefix: `stinger_${stingerId}`,
          variantCountOverride: 1,
          worldX,
          gainScale: rarity === 'SS' ? 0.92 : 0.82,
          bypassVariation: true,
          detail: `${stingerId}:${rarity}`,
        });
      }
    }
  }

  // ==========================================================================
  // WHISTLE & SCORE STINGERS
  // ==========================================================================

  public playWhistle(): void {
    this.playWhistleVariant('point');
  }

  public playWhistleVariant(variant: WhistleVariant): void {
    if (variant === 'serve') {
      this.playBufferedEvent('whistle_serve', { gainScale: 0.86 });
    } else if (variant === 'match_end') {
      this.playBufferedEvent('whistle_match_end', { gainScale: 0.95, bypassVariation: true });
    } else {
      this.playBufferedEvent('whistle_point', { gainScale: 0.92 });
    }
  }

  public playScoreCue(kind: ScoreCueKind): void {
    if (kind === 'match_point') {
      this.playBufferedEvent('score_match_point', { gainScale: 0.96, bypassVariation: true });
    } else if (kind === 'set_point') {
      this.playBufferedEvent('score_set_point', { gainScale: 0.9, bypassVariation: true });
    } else if (kind === 'point') {
      this.playBufferedEvent('score_point', { gainScale: 0.88 });
    } else {
      this.playBufferedEvent('score_lost', { gainScale: 0.84 });
    }
  }

  public playPointChime(playerWonPoint: boolean): void {
    this.playScoreCue(playerWonPoint ? 'point' : 'lost');
  }

  public playMatchEnd(playerWon: boolean): void {
    this.resetRallyEscalation();
    this.playWhistleVariant('match_end');
    if (playerWon) {
      this.playCrowdCheer(1.1);
      this.playTonePolyChord(['C5', 'E5', 'G5', 'C6'], '2n', 0.55);
      this.playBufferedEvent('ui_level_up', { gainScale: 0.95, bypassVariation: true, detail: 'match_win' });
    } else {
      this.playCrowdSigh(0.95);
      this.playScoreCue('lost');
    }
  }

  // ==========================================================================
  // COHESIVE UI FAMILY (DEDICATED UI BUS)
  // ==========================================================================

  public playUiSfx(kind: UiSfxKind = 'click'): void {
    if (this.uiVolume <= 0.001) return;
    const eventId = uiKindToSfxEventId(kind);
    this.playBufferedEvent(eventId, {
      gainScale: kind === 'hover' || kind === 'slider_tick' ? 0.65 : 0.88,
      detail: kind,
    });
    if (kind === 'reward') {
      this.playTonePolyChord(['G5', 'B5', 'D6'], '8n', 0.3);
    } else if (kind === 'upgrade' || kind === 'level_up') {
      this.playTonePolyChord(['C5', 'E5', 'G5', 'C6'], '4n', 0.36);
    }
  }

  public playUiClick(): void {
    this.playUiSfx('click');
  }

  // ==========================================================================
  // F3 AUDIO DEBUG TELEMETRY & SIMULATED RALLY AUDITION
  // ==========================================================================

  public getDebugSnapshot(): AudioDebugSnapshot {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      activeVoices: this.voicePool.getActiveCount(nowMs),
      maxVoices: this.voicePool.maxVoices,
      isMobile: this.voicePool.isMobile,
      isMuted: this.muted,
      tabHidden: this.tabHidden,
      contextState: this.ctx?.state ?? 'uninitialized',
      rallyCount: this.rallyCount,
      rallyDrumActive: this.rallyDrumTimerId !== null,
      duckLevel: Number((this.duckGain?.gain.value ?? this.currentDuckLevel).toFixed(2)),
      hitStopActive: this.hitStopActive,
      busLevels: {
        master: this.muted ? 0 : this.volume,
        music: this.muted ? 0 : this.bgmVolume,
        sfx: this.muted ? 0 : this.sfxVolume,
        ui: this.muted ? 0 : this.uiVolume,
        ambience: this.muted ? 0 : Number((this.ambienceGain?.gain.value ?? 0).toFixed(3)),
        voice: this.muted ? 0 : this.voiceVolume,
      },
      bufferStats: this.bufferBank.getStats(),
      plannedMemory: this.bufferBank.getPlannedMemoryEstimate(),
      recentEvents: this.voicePool.getRecentEvents(10),
    };
  }

  public stopSimulatedRally(): void {
    for (const id of this.simRallyTimers) {
      clearTimeout(id);
    }
    this.simRallyTimers.clear();
  }

  /**
   * Plays an automated ~5.6s escalating mock volleyball rally so F3 debuggers can audition
   * serve, touches, rally crowd swell, drum pulse (>=6), 5-stage S+ skill + hit-stop, and point end.
   */
  public playSimulatedRally(): void {
    this.unlock();
    this.stopSimulatedRally();
    this.setCrowdAmbience(true);
    this.resetRallyEscalation();

    const sched = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        this.simRallyTimers.delete(id);
        if (!this.disposed) fn();
      }, ms);
      this.simRallyTimers.add(id);
    };

    sched(0, () => this.playWhistleVariant('serve'));
    sched(320, () => {
      this.setRallyEscalation(1);
      this.playContact('serve_jump', 0.9, 140);
    });
    sched(760, () => {
      this.setRallyEscalation(2);
      this.playContact('receive', 0.72, 1020);
    });
    sched(1120, () => {
      this.setRallyEscalation(3);
      this.playContact('set', 0.55, 860);
    });
    sched(1520, () => {
      this.setRallyEscalation(4);
      this.playContact('spike', 0.72, 720);
    });
    sched(1920, () => {
      this.setRallyEscalation(5);
      this.playContact('block_normal', 0.8, 640);
      this.playNetHit(640);
    });
    sched(2320, () => {
      // Rally hits 6 -> subtle drum pulse + swelling crowd engage!
      this.setRallyEscalation(6);
      this.playDiveSave(320, true);
    });
    sched(2760, () => {
      this.setRallyEscalation(7);
      this.playContact('set', 0.6, 520);
      this.playSkillStage('windup', {
        characterId: 'nishikawa',
        rarity: 'S+',
        element: 'lightning',
        worldX: 560,
        durationSec: 0.48,
      });
    });
    sched(3260, () => {
      this.setRallyEscalation(8);
      this.playAirStep(580);
      this.playSkillStage('release', {
        characterId: 'nishikawa',
        rarity: 'S+',
        element: 'lightning',
        worldX: 600,
      });
      this.playKiai('nishikawa', 'spike_extreme', { worldX: 600, force: true, rarity: 'S+' });
    });
    sched(3500, () => {
      this.playSkillStage('flight', {
        characterId: 'nishikawa',
        rarity: 'S+',
        element: 'lightning',
        worldX: 760,
        dopplerDir: 1,
      });
    });
    sched(3820, () => {
      this.onHitStopStart(0.11);
      this.playSkillStage('impact', {
        characterId: 'nishikawa',
        rarity: 'S+',
        element: 'lightning',
        worldX: 980,
        intensity: 1.15,
      });
      this.playFloorSlam(980, 1.05);
    });
    sched(3940, () => {
      this.onHitStopEnd();
      this.playSkillStage('aftermath', {
        characterId: 'nishikawa',
        rarity: 'S+',
        element: 'lightning',
        worldX: 980,
      });
    });
    sched(4420, () => {
      this.resetRallyEscalation();
      this.playWhistleVariant('point');
      this.playScoreCue('match_point');
      this.playCrowdCheer(1.05);
    });
  }

  // ==========================================================================
  // LOW-LEVEL BGM SYNTH PRIMITIVES & CLEAN DISPOSAL
  // ==========================================================================

  private playToneTo(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    dur: number,
    vol: number,
    lowpassFreq?: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + dur);

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    if (lowpassFreq) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpassFreq, startTime);
      osc.connect(lp);
      lp.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.015);
  }

  private playNoiseTo(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    freq: number,
    q: number,
    dur: number,
    vol: number
  ): void {
    if (!this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(startTime);
    noise.stop(startTime + dur + 0.015);
  }

  public dispose(): void {
    this.venue?.close();this.venue=undefined;this.venueActive=false;
    this.disposed = true;
    this.musicMode = 'none';
    this.crowdActive = false;
    this.stopBgmTimer();
    this.stopRallyDrumTimer();
    this.stopSimulatedRally();
    this.voicePool.reset();
    this.kiaiSynth.governor.reset();

    if (primarySoundEngine === this) {
      primarySoundEngine = null;
    }

    if (this.toneRig) {
      try {
        this.toneRig.membrane.dispose();
        this.toneRig.metal.dispose();
        this.toneRig.poly.dispose();
        this.toneRig.outGain.dispose();
      } catch {
        // Ignore Tone cleanup errors
      }
      this.toneRig = null;
    }

    if (this.crowdSource) {
      try {
        this.crowdSource.stop();
        this.crowdSource.disconnect();
      } catch {
        // Ignore already-stopped audio source
      }
      this.crowdSource = null;
    }

    this.zzfxBufferCache.clear();
    this.bufferBank.clear();

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.masterCompressor = null;
    this.hitStopBus = null;
    this.sfxGain = null;
    this.uiGain = null;
    this.voiceGain = null;
    this.duckGain = null;
    this.musicGain = null;
    this.ambienceGain = null;
    this.reverbConvolver = null;
    this.reverbReturnGain = null;
  }
}

// Explicit AudioManager alias for clean architectural naming
export { SoundEngine as AudioManager };
