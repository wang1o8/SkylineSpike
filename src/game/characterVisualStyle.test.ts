import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCharacterAppearance } from '../data/characters';
import { ALL_PLAYABLE_CHARACTERS } from './characters';
import { drawCharacter } from './characterRenderer';
import {
  equipCharStyleInSave,
  getShopItemLimitStatus,
  purchaseClubShopItemInSave,
} from './clubHub';
import {
  LINELESS_CHARACTER_SPECS,
  getLinelessCharacterSpec,
  resolveLinelessSpec,
} from './lineless/registry';
import {
  LINELESS_CHARACTER_PROFILES,
  computeContactShadowParams,
  getCourtRimLightColor,
} from './linelessProfiles';
import { RIVAL_CLUBS } from './modes';
import { createDefaultSaveData } from './progression';
import {
  getActiveCharacterVisualStyle,
  getArtQualityPreset,
  setActiveCharacterVisualStyle,
  setArtQualityPreset,
} from './realisticRenderer';
import { computeTargetPose, createInitialRig } from './rig';
import type { CharacterVisualStyleId, PoseName } from './types';

function createValidatingCanvasCtx() {
  let fillRectCalls = 0;
  let strokeRectCalls = 0;
  const alphaStack: number[] = [];
  const mockGradient = { addColorStop: () => {} };

  const assertFiniteArgs = (method: string, args: unknown[]) => {
    for (let i = 0; i < args.length; i++) {
      const val = args[i];
      if (typeof val === 'number' && !Number.isFinite(val)) {
        throw new Error(`Non-finite numeric arg ${i} (${val}) passed to ctx.${method}`);
      }
    }
  };

  const baseTarget: Record<string, unknown> = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    save: () => {
      alphaStack.push(baseTarget.globalAlpha as number);
    },
    restore: () => {
      assert.ok(alphaStack.length > 0, 'ctx.restore() called without matching ctx.save()');
      baseTarget.globalAlpha = alphaStack.pop()!;
    },
    translate: (...args: unknown[]) => assertFiniteArgs('translate', args),
    rotate: (...args: unknown[]) => assertFiniteArgs('rotate', args),
    scale: (...args: unknown[]) => assertFiniteArgs('scale', args),
    beginPath: () => {},
    closePath: () => {},
    moveTo: (...args: unknown[]) => assertFiniteArgs('moveTo', args),
    lineTo: (...args: unknown[]) => assertFiniteArgs('lineTo', args),
    quadraticCurveTo: (...args: unknown[]) => assertFiniteArgs('quadraticCurveTo', args),
    bezierCurveTo: (...args: unknown[]) => assertFiniteArgs('bezierCurveTo', args),
    arc: (...args: unknown[]) => assertFiniteArgs('arc', args),
    ellipse: (...args: unknown[]) => assertFiniteArgs('ellipse', args),
    rect: (...args: unknown[]) => assertFiniteArgs('rect', args),
    roundRect: (...args: unknown[]) => assertFiniteArgs('roundRect', args),
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    fillText: (...args: unknown[]) => assertFiniteArgs('fillText', args),
    strokeText: (...args: unknown[]) => assertFiniteArgs('strokeText', args),
    createLinearGradient: () => mockGradient,
    createRadialGradient: () => mockGradient,
    fillRect: (...args: unknown[]) => {
      assertFiniteArgs('fillRect', args);
      fillRectCalls += 1;
    },
    strokeRect: (...args: unknown[]) => {
      assertFiniteArgs('strokeRect', args);
      strokeRectCalls += 1;
    },
  };

  const ctx = new Proxy(baseTarget, {
    get(target, prop) {
      if (typeof prop === 'string' && prop in target) {
        return target[prop];
      }
      return () => {};
    },
    set(target, prop, value) {
      if (typeof prop === 'string') {
        target[prop] = value;
      }
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    resetCounts: () => {
      fillRectCalls = 0;
      strokeRectCalls = 0;
    },
    getCounts: () => ({
      fillRectCalls,
      strokeRectCalls,
      saveDepth: alphaStack.length,
    }),
  };
}

test('All 27 playable characters exist in LINELESS_CHARACTER_SPECS and LINELESS_CHARACTER_PROFILES', () => {
  assert.equal(ALL_PLAYABLE_CHARACTERS.length, 27);
  assert.equal(Object.keys(LINELESS_CHARACTER_SPECS).length, 27);
  assert.equal(Object.keys(LINELESS_CHARACTER_PROFILES).length, 27);

  for (const ch of ALL_PLAYABLE_CHARACTERS) {
    const spec = getLinelessCharacterSpec(ch.id);
    assert.ok(spec, `Missing bespoke lineless spec for character '${ch.id}'`);
    assert.equal(spec.id, ch.id);

    const app = resolveCharacterAppearance(ch);
    assert.strictEqual(
      resolveLinelessSpec(ch, app),
      spec,
      `Playable character '${ch.id}' must resolve to its bespoke spec, not NPC fallback`
    );

    const prof = LINELESS_CHARACTER_PROFILES[ch.id];
    assert.ok(prof, `Missing Lineless profile for character '${ch.id}'`);
    assert.strictEqual(prof, spec.profile, `Profile for '${ch.id}' must stay synced from spec.profile`);
    assert.match(prof.hairBase, /^#[0-9A-Fa-f]{6}$/);
    assert.match(prof.hairShade, /^#[0-9A-Fa-f]{6}$/);
    assert.match(prof.hairLight, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(prof.backHairLen >= 10 && prof.backHairLen <= 44);
    assert.ok(prof.sideLockLen >= 8 && prof.sideLockLen <= 24);
  }
});

test('Shop Character Style Packs: defaults to the_spike_puppet, buys lineless_spike & classic_anime for 800 Coins, and switches freely', () => {
  const save = createDefaultSaveData();
  assert.equal(save.equippedCharStyleId, 'the_spike_puppet');
  assert.deepEqual(save.unlockedCharStyles, ['the_spike_puppet']);

  // Cannot equip locked styles before buying
  const beforeBuyClassic = equipCharStyleInSave(save, 'classic_anime');
  assert.equal(beforeBuyClassic.equippedCharStyleId, 'the_spike_puppet');
  const beforeBuyLineless = equipCharStyleInSave(save, 'lineless_spike');
  assert.equal(beforeBuyLineless.equippedCharStyleId, 'the_spike_puppet');

  // Grant 1800 coins and buy both Lineless Spike (800 Coins) & Classic Anime (800 Coins)
  const funded = { ...save, coins: 1800 };
  const resLineless = purchaseClubShopItemInSave(funded, 'shop_char_style_lineless_spike');
  assert.equal(resLineless.purchased, true);
  assert.equal(resLineless.save.coins, 1000);
  assert.equal(resLineless.save.equippedCharStyleId, 'lineless_spike');
  assert.ok(resLineless.save.unlockedCharStyles.includes('lineless_spike'));

  const res = purchaseClubShopItemInSave(resLineless.save, 'shop_char_style_classic_anime');
  assert.equal(res.purchased, true);
  assert.equal(res.save.coins, 200);
  assert.equal(res.save.equippedCharStyleId, 'classic_anime');
  assert.ok(res.save.unlockedCharStyles.includes('classic_anime'));

  const statusAfter = getShopItemLimitStatus(res.save, 'shop_char_style_classic_anime');
  assert.equal(statusAfter.ownedCosmetic, true);
  assert.equal(statusAfter.equippedCosmetic, true);

  // Switch back to The Spike Puppet freely
  const switchedBack = equipCharStyleInSave(res.save, 'the_spike_puppet');
  assert.equal(switchedBack.equippedCharStyleId, 'the_spike_puppet');
});

test('Court Rim Light palette covers all 8 arenas and Contact Shadow shrinks/fades with jump height', () => {
  const courts = [
    'skin_hinatazaka',
    'skin_akatsuki',
    'skin_shirayuki',
    'skin_kurogane',
    'skin_hoshizora',
    'skin_kaze',
    'skin_midori',
    'skin_aoba',
  ];
  const colors = new Set(courts.map((c) => getCourtRimLightColor(c)));
  assert.equal(colors.size, 8, 'Each of the 8 arenas should have its own tailored Rim Light hue');

  const ground = computeContactShadowParams(0);
  const midAir = computeContactShadowParams(150);
  const highJump = computeContactShadowParams(300);
  assert.equal(ground.radiusScale, 1);
  assert.equal(ground.alpha, 1);
  assert.ok(midAir.radiusScale < ground.radiusScale && highJump.radiusScale < midAir.radiusScale);
  assert.ok(midAir.alpha < ground.alpha && highJump.alpha < midAir.alpha);
  assert.ok(highJump.radiusScale >= 0.3 && highJump.alpha >= 0.2);
});

test('Renderer visual style toggle switches cleanly between the_spike_puppet, lineless_spike, and classic_anime', () => {
  assert.equal(getActiveCharacterVisualStyle(), 'the_spike_puppet');
  setActiveCharacterVisualStyle('classic_anime');
  assert.equal(getActiveCharacterVisualStyle(), 'classic_anime');
  setActiveCharacterVisualStyle('lineless_spike');
  assert.equal(getActiveCharacterVisualStyle(), 'lineless_spike');
  setActiveCharacterVisualStyle('the_spike_puppet');
  assert.equal(getActiveCharacterVisualStyle(), 'the_spike_puppet');
});

test('drawCharacter renders all 27 playable characters x 14 poses, back-turn, ghost, and ART_QUALITY high/low in both styles', () => {
  const prevStyle = getActiveCharacterVisualStyle();
  const prevQuality = getArtQualityPreset();
  const { ctx, resetCounts, getCounts } = createValidatingCanvasCtx();

  const poses14: PoseName[] = [
    'idle',
    'run',
    'jump',
    'receive',
    'dive',
    'set',
    'spike_windup',
    'spike_swing',
    'spike_tip',
    'block',
    'serve_toss',
    'serve_hit',
    'win',
    'lose',
  ];
  const styles: CharacterVisualStyleId[] = ['the_spike_puppet', 'lineless_spike', 'classic_anime'];
  const qualities = ['high', 'low'] as const;

  try {
    for (const style of styles) {
      setActiveCharacterVisualStyle(style);
      for (const quality of qualities) {
        setArtQualityPreset(quality);

        // Sweep 14 poses across all 27 characters
        for (const poseName of poses14) {
          resetCounts();
          const rig = createInitialRig(0);
          rig.currentPose = poseName;
          rig.poseTime = 0.14;
          const pose = computeTargetPose(poseName, 0.14, 0.8, 0);

          for (let i = 0; i < ALL_PLAYABLE_CHARACTERS.length; i++) {
            const ch = ALL_PLAYABLE_CHARACTERS[i];
            drawCharacter(ctx, rig, pose, ch, {
              detailLevel: 'game',
              x: 200 + i * 24,
              y: 440,
              facing: i % 2 === 0 ? 1 : -1,
              drawGroundShadow: true,
            });
          }

          const counts = getCounts();
          assert.equal(
            counts.strokeRectCalls,
            0,
            `strokeRect used in ${style}/${quality}/${poseName}`
          );
          assert.ok(
            counts.fillRectCalls < 300,
            `Too many fillRect calls (${counts.fillRectCalls}) in ${style}/${quality}/${poseName}`
          );
          assert.equal(
            counts.saveDepth,
            0,
            `Unbalanced ctx.save/restore (${counts.saveDepth}) in ${style}/${quality}/${poseName}`
          );
          if (style === 'lineless_spike') {
            assert.equal(
              counts.fillRectCalls,
              0,
              `lineless_spike non-ghost sweep should use zero fillRect (${poseName}/${quality})`
            );
          }
        }

        // Back-turn (torsoYaw = -0.7 / run_back_turn) sweep across all 27 characters
        resetCounts();
        const backRig = createInitialRig(0);
        backRig.currentPose = 'run_back_turn';
        backRig.animActionId = 'run_back_turn';
        backRig.animFrameCursor = 0;
        const backPose = computeTargetPose('run', 0.1, 0.6, 0);

        for (let i = 0; i < ALL_PLAYABLE_CHARACTERS.length; i++) {
          const ch = ALL_PLAYABLE_CHARACTERS[i];
          drawCharacter(ctx, backRig, backPose, ch, {
            detailLevel: 'game',
            x: 180 + i * 20,
            y: 440,
            facing: i % 2 === 0 ? 1 : -1,
          });
        }

        const backCounts = getCounts();
        assert.equal(backCounts.strokeRectCalls, 0);
        assert.ok(
          backCounts.fillRectCalls < 300,
          `Too many fillRect calls (${backCounts.fillRectCalls}) on back-turn in ${style}/${quality}`
        );
        if (style === 'lineless_spike') {
          assert.equal(backCounts.fillRectCalls, 0);
        }
        assert.equal(backCounts.saveDepth, 0);

        // Ghost afterimage (alpha = 0.4) sweep across all 27 characters
        resetCounts();
        for (let i = 0; i < ALL_PLAYABLE_CHARACTERS.length; i++) {
          const ch = ALL_PLAYABLE_CHARACTERS[i];
          drawCharacter(ctx, backRig, backPose, ch, {
            detailLevel: 'game',
            x: 180 + i * 20,
            y: 440,
            facing: 1,
            alpha: 0.4,
            afterimageTint: '#FFD27A',
          });
        }

        const ghostCounts = getCounts();
        assert.equal(ghostCounts.strokeRectCalls, 0);
        assert.ok(
          ghostCounts.fillRectCalls < 300,
          `Too many fillRect calls (${ghostCounts.fillRectCalls}) on ghost in ${style}/${quality}`
        );
        assert.equal(ghostCounts.saveDepth, 0);
        assert.equal(ctx.globalAlpha, 1, 'Ghost/back-turn draw must not leak ctx.globalAlpha');
      }
    }
  } finally {
    setActiveCharacterVisualStyle(prevStyle);
    setArtQualityPreset(prevQuality);
  }
});

test('Rival/NPC fallback rendering in lineless_spike mode supports all RIVAL_CLUBS rosters cleanly', () => {
  const prevStyle = getActiveCharacterVisualStyle();
  const { ctx, resetCounts, getCounts } = createValidatingCanvasCtx();
  const poses: PoseName[] = ['idle', 'run', 'spike_swing', 'receive', 'run_back_turn'];

  try {
    setActiveCharacterVisualStyle('lineless_spike');
    for (const club of RIVAL_CLUBS) {
      for (const member of club.roster) {
        const app = resolveCharacterAppearance(member);
        const spec = resolveLinelessSpec(member, app);
        assert.equal(spec.id, member.id);

        for (const poseName of poses) {
          resetCounts();
          const rig = createInitialRig(0);
          rig.currentPose = poseName;
          if (poseName === 'run_back_turn') {
            rig.animActionId = 'run_back_turn';
            rig.animFrameCursor = 0;
          }
          const pose = computeTargetPose(poseName === 'run_back_turn' ? 'run' : poseName, 0.12, 0.7, 0);
          drawCharacter(ctx, rig, pose, member, {
            detailLevel: 'game',
            x: 220,
            y: 440,
            facing: 1,
            drawGroundShadow: true,
          });
          const counts = getCounts();
          assert.equal(counts.strokeRectCalls, 0, `NPC ${member.id} called strokeRect`);
          assert.equal(counts.fillRectCalls, 0, `NPC ${member.id} called fillRect`);
          assert.equal(counts.saveDepth, 0, `NPC ${member.id} leaked ctx.save`);
        }
      }
    }
  } finally {
    setActiveCharacterVisualStyle(prevStyle);
  }
});
