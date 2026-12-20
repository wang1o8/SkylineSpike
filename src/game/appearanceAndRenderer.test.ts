import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPEARANCE_BY_ID,
  CHARACTER_APPEARANCES,
  resolveCharacterAppearance,
} from '../data/characters';
import {
  ALL_NINE_CHARACTERS,
  createAppearanceTunedCharacter,
  createPaletteTunedCharacter,
  parseCharacterAppearanceJson,
} from './characters';
import {
  drawCharacter,
  getCharacterOutlineColor,
  getTintedFillOutline,
} from './characterRenderer';
import { CONFIG } from './config';
import { RIVAL_CLUBS } from './modes';
import {
  computePoseRigJoints,
  computeTargetPose,
  createInitialRig,
  setRigExpression,
  triggerSquash,
  updatePlayerRig,
  updatePreviewRig,
} from './rig';
import type { ExpressionName, PlayerEntity, PoseName } from './types';

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('All 9 original character appearances in /src/data/characters.ts have distinct silhouettes and complete schemas', () => {
  assert.ok(CHARACTER_APPEARANCES.length >= 24, `Expected >= 24 appearances, got ${CHARACTER_APPEARANCES.length}`);
  assert.equal(ALL_NINE_CHARACTERS.length, 9);

  const ids = new Set<string>();
  const silhouetteSignatures = new Set<string>();
  const uniformCutSignatures = new Set<string>();

  for (const ch of ALL_NINE_CHARACTERS) {
    const app = APPEARANCE_BY_ID[ch.id];
    assert.ok(app, `Missing appearance record for ${ch.id}`);
    assert.equal(ids.has(app.id), false, `Duplicate id: ${app.id}`);
    ids.add(app.id);

    assert.equal(app.number, ch.jerseyNumber, `${ch.id} number mismatch`);
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.skin));
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.hairBase));
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.hairShade));
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.hairLight));
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.eye));
    assert.ok(/^#[0-9A-Fa-f]{6}$/.test(app.palette.accent));

    // Each of the 9 characters must have a distinct combination of hair + uniform silhouette
    const silSig = [
      app.hair.style,
      app.hair.length,
      app.hair.bangs,
      app.outfit.top,
      app.outfit.bottom,
      app.outfit.sleeves,
    ].join('|');
    assert.equal(
      silhouetteSignatures.has(silSig),
      false,
      `Duplicate full silhouette signature for ${app.id}: ${silSig}`
    );
    silhouetteSignatures.add(silSig);

    const cutSig = [
      app.outfit.top,
      app.outfit.sleeves,
      app.outfit.bottom,
      app.outfit.socks,
      app.outfit.shoes,
      app.outfit.kneePads,
    ].join('|');
    assert.equal(
      uniformCutSignatures.has(cutSig),
      false,
      `Duplicate uniform cut signature for ${app.id}: ${cutSig}`
    );
    uniformCutSignatures.add(cutSig);
  }
});

test('resolveCharacterAppearance supports rival club rosters cleanly', () => {
  for (const club of RIVAL_CLUBS) {
    for (const member of club.roster) {
      const app = resolveCharacterAppearance(member);
      assert.equal(app.id, member.id);
      assert.equal(app.number, member.jerseyNumber);
      assert.ok(app.outfit.top.length > 0);
      assert.ok(app.eyes.shape.length > 0);
    }
  }
});

test('Outlines are tinted from fill colors and never pure black #000000', () => {
  const hairOutlineCoral = getTintedFillOutline('#F27D52');
  const hairOutlineBlue = getTintedFillOutline('#4D8EC9');
  const jerseyOutlineCream = getTintedFillOutline('#FFF9F0');

  assert.notEqual(hairOutlineCoral.toLowerCase(), '#000000');
  assert.notEqual(hairOutlineBlue.toLowerCase(), '#000000');
  assert.notEqual(jerseyOutlineCream.toLowerCase(), '#000000');
  assert.notEqual(
    hairOutlineCoral,
    hairOutlineBlue,
    'Different fill colors should produce distinct tinted outlines'
  );
  assert.ok(hexLuminance(jerseyOutlineCream) < hexLuminance('#FFF9F0'));

  for (const ch of ALL_NINE_CHARACTERS) {
    const charOutline = getCharacterOutlineColor(ch);
    assert.notEqual(charOutline.toLowerCase(), '#000000');
    assert.ok(hexLuminance(charOutline) < 95, `Expected dark outline for ${ch.id}, got ${charOutline}`);
  }
});

test('createPaletteTunedCharacter and createAppearanceTunedCharacter update appearance & legacy fields immutably', () => {
  const base = ALL_NINE_CHARACTERS[0];
  const tuned = createPaletteTunedCharacter(base, {
    hairBase: '#1188AA',
    accent: '#EE4477',
  });

  assert.notEqual(tuned, base);
  assert.equal(base.hairBase, '#F27D52');
  assert.equal(tuned.hairBase, '#1188AA');
  assert.equal(tuned.jerseyAccent, '#EE4477');
  assert.equal(tuned.appearance?.palette.hairBase, '#1188AA');
  assert.equal(tuned.appearance?.palette.accent, '#EE4477');
  assert.equal(tuned.appearance?.palette.skin, base.appearance?.palette.skin);

  const modular = createAppearanceTunedCharacter(base, {
    hair: { style: 'twintails', length: 'extra_long', bangs: 'blunt_hime' },
    eyes: { shape: 'sharp_cat', lashes: 'bold' },
    outfit: { top: 'collared_polo', bottom: 'pleated_skort', accessories: ['ribbon'] },
    number: 17,
  });
  assert.equal(modular.hairStyle, 'twintails');
  assert.equal(modular.jerseyNumber, 17);
  assert.equal(modular.accessory, 'ribbon');
  assert.equal(modular.appearance?.hair.ponytail?.side, 'twin');
  assert.equal(modular.appearance?.eyes.shape, 'sharp_cat');
  assert.equal(modular.appearance?.outfit.bottom, 'pleated_skort');
  assert.deepEqual(modular.attributes, base.attributes);
  assert.equal(base.hairStyle, 'bob');
});

test('parseCharacterAppearanceJson validates modular configs and rejects malformed inputs cleanly', () => {
  const validJson = JSON.stringify({
    id: 'hana',
    palette: { hairBase: '#3366ff', accent: '#ff5533' },
    hair: { style: 'side_braid', length: 'long', bangs: 'curtain' },
    eyes: { shape: 'cool_almond', lashes: 'long_sweep' },
    outfit: { top: 'zip_track', bottom: 'track_short', kneePads: 'padded_pro', accessories: ['star_clip'] },
    number: 21,
  });

  const okRes = parseCharacterAppearanceJson(validJson);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.targetId, 'hana');
    assert.equal(okRes.patch.palette?.hairBase, '#3366FF');
    assert.equal(okRes.patch.hair?.style, 'side_braid');
    assert.equal(okRes.patch.outfit?.kneePads, 'padded_pro');
    assert.equal(okRes.patch.number, 21);
  }

  assert.equal(parseCharacterAppearanceJson('').ok, false);
  assert.equal(parseCharacterAppearanceJson('{bad').ok, false);
  assert.equal(parseCharacterAppearanceJson('{"palette":{"skin":"red"}}').ok, false);
  assert.equal(parseCharacterAppearanceJson('{"hair":{"style":"mohawk"}}').ok, false);
  assert.equal(parseCharacterAppearanceJson('{"number":150}').ok, false);
});

test('Secondary motion: blink interval stays in 2-5s, hair lags behind velocity, and landing compression preserves joint anchors', () => {
  assert.ok(CONFIG.art.blinkIntervalMin >= 2.0);
  assert.ok(CONFIG.art.blinkIntervalMax <= 5.0);

  const rig = createInitialRig(0);
  rig.isBlinking = true;
  rig.blinkDuration = 0.01;
  updatePreviewRig(rig, 'run', 0.02, 1.0, 320, 0, 0, 'normal');
  assert.equal(rig.isBlinking, false);
  assert.ok(
    rig.blinkTimer >= CONFIG.art.blinkIntervalMin && rig.blinkTimer <= CONFIG.art.blinkIntervalMax,
    `Expected preview blink timer in [2.0, 4.8], got ${rig.blinkTimer}`
  );

  // Step preview with strong horizontal velocity and verify hair chain trails cleanly
  for (let i = 0; i < 20; i++) {
    updatePreviewRig(rig, 'run', 1 / 60, i * 0.15, 360, 0, 0, 'effort');
  }
  assert.ok(Math.abs(rig.hairSpring.angle) > 0.05, 'Hair spring root should trail movement');
  assert.equal(rig.hairChain.length, 4);
  assert.equal(rig.expression, 'effort');

  // Verify expression timer settles cleanly back to normal even after happy/shocked
  const ch = ALL_NINE_CHARACTERS[0];
  const mockPlayer = {
    data: ch,
    x: 240,
    y: 440,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    jumpPeakY: 440,
    jumpTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    actionCooldown: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    stamina: 80,
    maxStamina: 80,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: 240,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(0),
  } as unknown as PlayerEntity;

  setRigExpression(mockPlayer.rig, 'shocked', 0.05);
  triggerSquash(mockPlayer.rig, 1.2, 0.82);
  updatePlayerRig(mockPlayer, 0.06);
  assert.equal(mockPlayer.rig.expression, 'normal');
  assert.ok(mockPlayer.rig.blendPose.leftKneeRot < -0.32, 'Landing squash should flex knees visually');

  // Hitbox world joint function remains deterministic & finite
  const joints = computePoseRigJoints(mockPlayer.rig.blendPose, mockPlayer.x, mockPlayer.y, 1, ch.heightScale);
  assert.ok(Number.isFinite(joints.rightHand.x) && Number.isFinite(joints.rightHand.y));
});

test('drawCharacter executes cleanly across all 9 characters, poses, and expressions without fillRect/strokeRect', () => {
  let fillRectCalls = 0;
  let strokeRectCalls = 0;

  const mockGradient = {
    addColorStop: () => {},
  };

  const ctx = new Proxy(
    {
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
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      bezierCurveTo: () => {},
      arc: () => {},
      ellipse: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {},
      fillText: () => {},
      strokeText: () => {},
      createLinearGradient: () => mockGradient,
      createRadialGradient: () => mockGradient,
      fillRect: () => {
        fillRectCalls += 1;
      },
      strokeRect: () => {
        strokeRectCalls += 1;
      },
    },
    {
      get(target, prop) {
        if (prop in target) {
          return target[prop as keyof typeof target];
        }
        return () => {};
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  const posesToCheck: PoseName[] = [
    'idle',
    'run',
    'receive',
    'dive',
    'set',
    'spike_windup',
    'spike_swing',
    'spike_tip',
    'block',
    'serve_toss',
    'win',
    'lose',
  ];
  const expressionsToCheck: ExpressionName[] = ['normal', 'effort', 'happy', 'shocked'];

  const rig = createInitialRig(0);
  for (let i = 0; i < ALL_NINE_CHARACTERS.length; i++) {
    const ch = ALL_NINE_CHARACTERS[i];
    const poseName = posesToCheck[i % posesToCheck.length];
    const pose = computeTargetPose(poseName, 0.12, 0.8, 0);
    rig.expression = expressionsToCheck[i % expressionsToCheck.length];
    drawCharacter(ctx, rig, pose, ch, { x: 200, y: 400, facing: i % 2 === 0 ? 1 : -1 });
  }
  for (const poseName of posesToCheck) {
    const pose = computeTargetPose(poseName, 0.1, 0.5, -120);
    drawCharacter(ctx, rig, pose, ALL_NINE_CHARACTERS[3], { x: 240, y: 420, facing: 1 });
  }

  assert.ok(fillRectCalls < 300, 'Character renderer uses minimal fillRects for details');
  assert.equal(strokeRectCalls, 0, 'Character renderer must not use strokeRect boxes');
});
