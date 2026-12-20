import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsOverlay } from '../components/SettingsOverlay';
import { SoundEngine, getPrimarySoundEngine, registerPrimarySoundEngine } from './audio';
import {
  AUDIO_CONFIG,
  getCharacterVoiceProfile,
  worldXToStereoPan,
  type KiaiAction,
  type UiSfxKind,
} from './audioConfig';
import { ALL_CHARACTERS } from './characters';
import { GachaRevealAudio } from './gachaRevealAudio';
import { KIAI_CONTOURS, VoiceGovernor } from './kiaiVoiceSynth';
import { createDefaultSaveData, parseAndMigrateSave } from './progression';
import type { CharacterRarity } from './types';
import { buildZzfxSamples } from './zzfxSynth';

test('AUDIO_CONFIG: every ZzFX UI and transient preset synthesizes finite non-empty PCM samples', () => {
  const uiEntries = Object.entries(AUDIO_CONFIG.zzfxUi);
  assert.ok(uiEntries.length >= 10, 'Expected at least 10 UI ZzFX presets');
  for (const [key, params] of uiEntries) {
    const samples = buildZzfxSamples(...params);
    assert.ok(samples.length > 64, `UI preset ${key} should generate audio samples`);
    for (let i = 0; i < Math.min(samples.length, 512); i++) {
      assert.ok(Number.isFinite(samples[i]), `UI preset ${key} sample ${i} must be finite`);
    }
  }

  const transientEntries = Object.entries(AUDIO_CONFIG.zzfxTransients);
  assert.ok(transientEntries.length >= 6, 'Expected match/gacha transient ZzFX presets');
  for (const [key, params] of transientEntries) {
    const samples = buildZzfxSamples(...params);
    assert.ok(samples.length > 64, `Transient preset ${key} should generate audio samples`);
    assert.ok(Number.isFinite(samples[0]), `Transient preset ${key} must produce finite PCM`);
  }
});

test('getCharacterVoiceProfile: deterministic valid anime vocal profiles for entire roster and unknown IDs', () => {
  assert.ok(ALL_CHARACTERS.length >= 20, 'Expected full data-driven character roster');
  const seenPitches = new Set<number>();

  for (const char of ALL_CHARACTERS) {
    const p1 = getCharacterVoiceProfile(char.id, char.role, char.rarity);
    const p2 = getCharacterVoiceProfile(char.id, char.role, char.rarity);
    assert.deepEqual(p1, p2, `Voice profile for ${char.id} must be deterministic`);
    assert.ok(
      p1.basePitchHz >= 210 && p1.basePitchHz <= 380,
      `${char.id} pitch ${p1.basePitchHz}Hz outside anime vocal band`
    );
    assert.ok(
      p1.formantScale >= 0.88 && p1.formantScale <= 1.2,
      `${char.id} formantScale ${p1.formantScale} out of bounds`
    );
    assert.ok(p1.breathiness >= 0.05 && p1.breathiness <= 0.45);
    assert.ok(p1.attackSharpness >= 0.65 && p1.attackSharpness <= 1.5);
    seenPitches.add(p1.basePitchHz);
  }

  assert.ok(seenPitches.size >= 10, 'Roster characters should span distinct vocal pitches');

  // Unknown future character falls back cleanly by role & rarity
  const futureSetter = getCharacterVoiceProfile('future_star_2026', 'S', 'S+');
  const futureBlocker = getCharacterVoiceProfile('future_wall_2026', 'MB', 'A');
  assert.ok(futureSetter.basePitchHz > futureBlocker.basePitchHz - 30);
  assert.ok(futureSetter.attackSharpness >= 1.15);
});

test('worldXToStereoPan: symmetric clamping and safe fallback on undefined/NaN', () => {
  const maxPan = AUDIO_CONFIG.panning.maxPan;
  assert.equal(worldXToStereoPan(undefined), 0);
  assert.equal(worldXToStereoPan(Number.NaN), 0);
  assert.equal(worldXToStereoPan(640), 0);
  assert.equal(worldXToStereoPan(0), -maxPan);
  assert.equal(worldXToStereoPan(1280), maxPan);
  assert.equal(worldXToStereoPan(-500), -maxPan);
  assert.equal(worldXToStereoPan(9999), maxPan);
});

test('VoiceGovernor: enforces max 2 concurrent voices, global gap, character cooldown, and priority preemption', () => {
  const gov = new VoiceGovernor();
  let evictedFirst = false;

  // 1. First normal voice succeeds
  const r1 = gov.tryAcquire('hana', 'jump', 300, 1000);
  assert.equal(r1.allowed, true);
  gov.attachStopHandler(r1.slotId, () => {
    evictedFirst = true;
  });

  // 2. Too soon globally (<135ms) for low-priority receive -> blocked
  const rTooSoon = gov.tryAcquire('mio', 'receive', 200, 1050);
  assert.equal(rTooSoon.allowed, false);

  // 3. Same character within 620ms cooldown -> blocked even after global gap
  const rSameChar = gov.tryAcquire('hana', 'spike', 220, 1200);
  assert.equal(rSameChar.allowed, false);

  // 4. Different character after global gap -> takes slot 2 (now at max 2 concurrent)
  const r2 = gov.tryAcquire('mio', 'receive', 250, 1180);
  assert.equal(r2.allowed, true);
  assert.equal(gov.getActiveCount(1200), 2);

  // 5. Third low-priority voice while 2 slots full -> blocked
  const r3Low = gov.tryAcquire('rin', 'receive', 200, 1220);
  assert.equal(r3Low.allowed, false);

  // 6. High-priority Thunder Spike Extreme preempts lowest priority slot!
  const r3High = gov.tryAcquire('nishikawa', 'spike_extreme', 280, 1230, { isHuman: true });
  assert.equal(r3High.allowed, true);
  assert.equal(gov.getActiveCount(1235), 2);

  // Force-override another shout to evict Hana's slot and verify teardown callback executes
  const r4Force = gov.tryAcquire('akira', 'skill', 250, 1240, { force: true });
  assert.equal(r4Force.allowed, true);
  assert.equal(evictedFirst, true, 'Lowest-priority active voice should invoke stop handler on eviction');

  // 7. After voices finish, active count prunes back to 0
  assert.equal(gov.getActiveCount(2000), 0);
});

test('KIAI_CONTOURS: defines all 9 athletic Kiai actions with valid durations and formants', () => {
  const actions: KiaiAction[] = [
    'jump',
    'air_step',
    'spike',
    'spike_extreme',
    'skill',
    'block',
    'receive',
    'dive',
    'cheer',
  ];
  for (const action of actions) {
    const spec = KIAI_CONTOURS[action];
    assert.ok(spec, `Missing contour for ${action}`);
    assert.ok(spec.durationSec > 0.08 && spec.durationSec < 0.5);
    assert.ok(spec.vowelStart.f1 < spec.vowelStart.f2 && spec.vowelStart.f2 < spec.vowelStart.f3);
    assert.ok(spec.gain > 0 && spec.gain <= 1);
  }
  assert.ok(KIAI_CONTOURS.cheer.secondSyllable, 'Cheer should support celebratory 2-syllable contour');
});

test('SoundEngine: mixer state clamping, registry, and headless zero-DOM safety across all SFX & Kiai calls', () => {
  const engine = new SoundEngine();
  registerPrimarySoundEngine(engine);
  assert.equal(getPrimarySoundEngine(), engine);

  engine.setVolume(1.5);
  assert.equal(engine.getVolume(), 1);
  engine.setSfxVolume(-0.2);
  assert.equal(engine.getSfxVolume(), 0);
  engine.setSfxVolume(0.75);
  assert.equal(engine.getSfxVolume(), 0.75);
  engine.setVoiceVolume(0.65);
  assert.equal(engine.getVoiceVolume(), 0.65);
  engine.setBgmVolume(0.4);
  assert.equal(engine.getBgmVolume(), 0.4);
  engine.setStereoPanEnabled(false);
  assert.equal(engine.isStereoPanEnabled(), false);

  // Zero-DOM safety: calling every match, arena, UI, and Kiai method in Node never throws
  assert.doesNotThrow(() => {
    engine.unlock();
    engine.playFootstep(0.6, 320);
    engine.playShoeSqueak(0.8, 420);
    engine.playJump(450);
    engine.playAirStep(560);
    engine.playDiveSave(280, true);
    engine.playThunderSpike(640, 1.1);
    engine.playFloorSlam(920, 1.0);
    engine.playShieldBreak(1, 640);
    engine.playShieldBreak(2, 640);
    engine.playShieldBreak(3, 640);
    engine.playTimingGrade('PERFECT', 640);
    engine.playTimingGrade('BAD', 640);
    engine.playContact('spike', 0.9, 600);
    engine.playContact('receive', 0.6, 260);
    engine.playContact('set', 0.5, 520);
    engine.playWhistleVariant('serve');
    engine.playWhistleVariant('point');
    engine.playWhistleVariant('match_end');
    engine.playPointChime(true);
    engine.playMatchEnd(true);
    engine.playKiai('nishikawa', 'spike_extreme', { worldX: 640, force: true });
    const uiKinds: UiSfxKind[] = [
      'click',
      'confirm',
      'tab',
      'back',
      'error',
      'reward',
      'upgrade',
      'equip',
      'slider_tick',
    ];
    for (const k of uiKinds) engine.playUiSfx(k);
    engine.dispose();
  });
  assert.equal(getPrimarySoundEngine(), null);
});

test('GachaRevealAudio: headless safety across all rarities, character Kiai, and clean stopAll/dispose', () => {
  const gachaAudio = new GachaRevealAudio();
  const rarities: CharacterRarity[] = ['C', 'B', 'A', 'S', 'S+', 'SS'];
  assert.doesNotThrow(() => {
    gachaAudio.unlock();
    gachaAudio.triggerSilenceDrop(0.02);
    for (const r of rarities) {
      gachaAudio.playSwoop(r);
      gachaAudio.playImpact(r);
      gachaAudio.playRevealChime(r, 'nishikawa', 'WS');
    }
    gachaAudio.playGlassShatter();
    gachaAudio.playStarTing(4);
    gachaAudio.playQuickStripTick(2);
    gachaAudio.stopAll();
    gachaAudio.dispose();
  });
});

test('Progression & SettingsOverlay: legacy save migration preserves defaults and renders 4 audio channels', () => {
  const base = createDefaultSaveData();
  assert.equal(base.settings.sfxVolume, AUDIO_CONFIG.defaults.sfxVolume);
  assert.equal(base.settings.voiceVolume, AUDIO_CONFIG.defaults.voiceVolume);
  assert.equal(base.settings.bgmVolume, AUDIO_CONFIG.defaults.bgmVolume);
  assert.equal(base.settings.stereoPanEnabled, AUDIO_CONFIG.defaults.stereoPanEnabled);

  // Simulate older save JSON missing the 4 new mixer fields
  const legacyObj = {
    ...base,
    settings: {
      ...base.settings,
      volume: 0.72,
      sfxVolume: undefined,
      voiceVolume: undefined,
      bgmVolume: undefined,
      stereoPanEnabled: undefined,
    },
  };
  const { data: migrated } = parseAndMigrateSave(JSON.stringify(legacyObj));
  assert.equal(migrated.settings.volume, 0.72);
  assert.equal(migrated.settings.sfxVolume, AUDIO_CONFIG.defaults.sfxVolume);
  assert.equal(migrated.settings.voiceVolume, AUDIO_CONFIG.defaults.voiceVolume);
  assert.equal(migrated.settings.bgmVolume, AUDIO_CONFIG.defaults.bgmVolume);
  assert.equal(migrated.settings.stereoPanEnabled, true);

  // SSR render SettingsOverlay and verify Audio Mixer controls exist
  const html = renderToStaticMarkup(
    React.createElement(SettingsOverlay, {
      settings: migrated.settings,
      saveVersion: migrated.version,
      coins: migrated.coins,
      gems: migrated.gems,
      isFullscreen: false,
      fullscreenSupported: false,
      canInstallPwa: false,
      onToggleFullscreen: () => {},
      onInstallPwa: () => {},
      onUpdateSettings: () => {},
      onOpenMobileLayoutEditor: () => {},
      onUploadSave: () => {}, uploadingSave: false, uploadNotice: '',
      onResetSave: () => {},
      onBack: () => {},
    })
  );
  assert.ok(html.includes('Tải dữ liệu lên') && html.includes('Đặt lại dữ liệu lưu'));
  assert.ok(html.includes('settings-audio-mixer-card'), 'Missing audio mixer card');
  assert.ok(html.includes('slider-master-volume'), 'Missing master volume slider');
  assert.ok(html.includes('slider-sfx-volume'), 'Missing SFX volume slider');
  assert.ok(html.includes('slider-voice-volume'), 'Missing Kiai voice slider');
  assert.ok(html.includes('slider-bgm-volume'), 'Missing BGM volume slider');
  assert.ok(html.includes('btn-toggle-stereo-pan'), 'Missing stereo pan toggle');
  assert.ok(html.includes('btn-test-sfx'), 'Missing test SFX button');
  assert.ok(html.includes('btn-test-kiai'), 'Missing test Kiai button');
});
