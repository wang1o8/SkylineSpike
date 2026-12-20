import assert from 'node:assert/strict';
import test from 'node:test';
import { drawCharacter, getCharacterOutlineColor } from './characterRenderer';
import { ALL_CHARACTERS, ALL_NINE_CHARACTERS, CHARACTERS, UNLOCKABLE_CHARACTERS } from './characters';
import { CONFIG } from './config';
import {
  EffectsManager,
  SeededRng,
  createDefaultVfxSettings,
  type FloorInteractionKind,
} from './effects';
import { computeCinematicEnvelope, computeSlowMoTimeScale } from './presentation';
import { computeTargetPose, createInitialRig, stepHairSpringChain, triggerSquash, updatePlayerRig } from './rig';
import {
  ALL_ROSTER_SKILL_VFX_SIGNATURES,
  ALL_SKILL_VFX_SIGNATURES,
  CHARACTER_VFX_PROFILES,
  EXCLUSIVE_TRAIL_REGISTRY,
  auditVfxRegistry,
  resolveSkillVfxSignature,
} from './skillVfx';
import { RANK_VFX_POLICY, VFX_MATERIAL_REGISTRY } from './vfx/vfxMaterials';
import {
  VFX_ATLAS_MAX_ENTRIES,
  clearVfxAtlasCache,
  getVfxAtlasCacheSize,
  getVfxAtlasSprite,
} from './vfx/vfxAtlas';
import {
  ExclusiveTrailSystem,
  resolveCharacterTrailDescriptor,
} from './vfx/exclusiveTrails';
import {
  drawCharacterAuraBack,
  drawCharacterAuraFront,
} from './vfx/auraSystem';
import { EXCLUSIVE_SKILL_OVERLAYS } from './vfx/exclusiveSkills';
import {
  UPGRADE_PREVIEW_TABS,
  VfxPreviewDirector,
  getPreviewModeMeta,
  type UpgradePreviewMode,
} from './vfx/vfxPreviewDirector';
import type { PlayerEntity, SkillId, VfxParticleShape } from './types';
import {
  drawCrescentSlash,
  drawDefensivePlate,
  drawDirectionalStreak,
  drawEnergyArc,
  drawEnergyRing,
  drawFlameTongue,
  drawFragmentParticle,
  drawIceShard,
  drawIrregularShockwave,
  drawLightningBranch,
  drawSharpImpactStar,
  drawWindRibbon,
  evaluateLifecycleEnvelope,
  hexWithAlpha,
  lerpHexColor,
} from './vfxShapes';

const ALL_SKILL_IDS: SkillId[] = [
  'crimson_impact',
  'scarlet_meteor',
  'blue_tempo',
  'frost_orchestrator',
  'shadow_wall',
  'iron_aegis',
];

function createTestPlayer(): PlayerEntity {
  const data = CHARACTERS[0];
  return {
    data,
    x: 420,
    y: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    jumpPeakY: CONFIG.court.floorY,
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
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: 420,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(0),
  };
}

test('CONFIG.skillActing defines valid windup, hitstop, shake, push, recovery, and poses for all 6 skills', () => {
  for (const id of ALL_SKILL_IDS) {
    const acting = CONFIG.skillActing[id];
    assert.ok(acting, `Missing skillActing config for ${id}`);
    assert.ok(acting.windup >= 0.12 && acting.windup <= 0.25, `${id}.windup=${acting.windup}`);
    assert.ok(acting.hitstop >= 0.05 && acting.hitstop <= 0.12, `${id}.hitstop=${acting.hitstop}`);
    assert.ok(acting.hitTime > 0 && acting.hitTime < 0.35, `${id}.hitTime=${acting.hitTime}`);
    assert.ok(acting.shake > 0 && acting.shake <= 1.2, `${id}.shake=${acting.shake}`);
    assert.ok(acting.push > 0, `${id}.push=${acting.push}`);
    assert.ok(acting.recovery > 0, `${id}.recovery=${acting.recovery}`);
    assert.ok(Array.isArray(acting.poses) && acting.poses.length >= 2, `${id}.poses must have >= 2 poses`);
  }
});

test('SeededRng and EffectsManager produce deterministic, fixed-pool VFX across identical seeds', () => {
  const rngA = new SeededRng(0x13572468);
  const rngB = new SeededRng(0x13572468);
  for (let i = 0; i < 16; i++) {
    assert.equal(rngA.next(), rngB.next());
  }

  const fx1 = new EffectsManager();
  const fx2 = new EffectsManager();
  assert.equal(fx1.getPoolCapacity(), CONFIG.juice.particlePoolSize);

  fx1.reseed(0x98765432);
  fx2.reseed(0x98765432);

  fx1.spawnSkillCharge(450, 320, '#FF5C47', '#FFD447', 4);
  fx1.spawnImpactBurst(580, 290, 'PERFECT', true, 1.2, '#FF5C47', 0.9, 0.35);
  fx1.triggerSpeedLines(580, 290, 0.85, 0.9, 0.35, '#FF5C47');

  fx2.spawnSkillCharge(450, 320, '#FF5C47', '#FFD447', 4);
  fx2.spawnImpactBurst(580, 290, 'PERFECT', true, 1.2, '#FF5C47', 0.9, 0.35);
  fx2.triggerSpeedLines(580, 290, 0.85, 0.9, 0.35, '#FF5C47');

  const p1 = fx1.getActiveParticleState();
  const p2 = fx2.getActiveParticleState();
  assert.ok(p1.length > 0);
  assert.ok(p1.some((p) => p.kind === 'flash'), 'Heavy skill burst must spawn an impact flash particle');
  assert.deepEqual(p1, p2);
  assert.deepEqual(fx1.getSpeedLineState(), fx2.getSpeedLineState());
  assert.equal(fx1.getSpeedLineState().color, '#FF5C47');
});

test('stepHairSpringChain propagates lag down the 4-node chain and settles smoothly, and squash recovers', () => {
  const player = createTestPlayer();
  assert.equal(player.rig.hairChain.length, CONFIG.art.hairChainNodes);

  // Drive rapid impulse to root angle -> root moves ahead of tip initially
  for (let i = 0; i < 4; i++) {
    stepHairSpringChain(player.rig, 0.72, 1 / 60);
  }
  const rootEarly = Math.abs(player.rig.hairChain[0].angle);
  const tipEarly = Math.abs(player.rig.hairChain[player.rig.hairChain.length - 1].angle);
  assert.ok(rootEarly > tipEarly, `Expected root (${rootEarly}) to lead tip (${tipEarly})`);
  assert.equal(player.rig.hairSpring.angle, player.rig.hairChain[0].angle);

  // Settle back toward neutral 0 over 2.0s
  for (let i = 0; i < 120; i++) {
    stepHairSpringChain(player.rig, 0, 1 / 60);
  }
  for (const node of player.rig.hairChain) {
    assert.ok(Math.abs(node.angle) < 0.03, `Expected chain node to settle near 0, got ${node.angle}`);
  }

  // Verify squash & stretch recovers smoothly toward 1.0
  triggerSquash(player.rig, 1.24, 0.78);
  player.rig.visualPushX = -12;
  for (let i = 0; i < 36; i++) {
    updatePlayerRig(player, 1 / 60);
  }
  assert.ok(Math.abs(player.rig.squashX - 1) < 0.02);
  assert.ok(Math.abs(player.rig.squashY - 1) < 0.02);
  assert.ok(Math.abs(player.rig.visualPushX) < 0.1);

  // Verify arched bow draw in spike_windup
  const windup = computeTargetPose('spike_windup', 0, 0, 0);
  assert.ok(windup.torsoRot < -0.25, `Expected arched torsoRot < -0.25, got ${windup.torsoRot}`);
});

test('getCharacterOutlineColor returns deterministic palette-tinted dark cel ink per character', () => {
  const all = [...CHARACTERS, ...UNLOCKABLE_CHARACTERS];
  const seen = new Set<string>();
  for (const ch of all) {
    const c1 = getCharacterOutlineColor(ch);
    const c2 = getCharacterOutlineColor(ch);
    assert.equal(c1, c2);
    assert.match(c1, /^#[0-9a-f]{6}$/);
    const r = parseInt(c1.slice(1, 3), 16);
    const g = parseInt(c1.slice(3, 5), 16);
    const b = parseInt(c1.slice(5, 7), 16);
    assert.ok(r <= 78 && g <= 78 && b <= 78, `Outline ${c1} for ${ch.id} should stay dark ink`);
    seen.add(c1);
  }
  assert.ok(seen.size >= 4, 'Expected distinct palette-tinted dark outlines across characters');
});

test('VFX Phase 2 core: color interpolation, lifecycle curves, procedural shapes, and quality presets', () => {
  assert.equal(lerpHexColor('#FF0000', '#0000FF', 0), '#FF0000');
  assert.equal(lerpHexColor('#FF0000', '#0000FF', 1), '#0000FF');
  const midColor = lerpHexColor('#FF0000', '#0000FF', 0.5);
  assert.match(midColor, /^#[0-9a-f]{6}$/i);
  assert.notEqual(midColor, '#FF0000');
  assert.notEqual(midColor, '#0000FF');

  const pulseStart = evaluateLifecycleEnvelope(0.02, 'pulse');
  const pulsePeak = evaluateLifecycleEnvelope(0.24, 'pulse');
  const pulseEnd = evaluateLifecycleEnvelope(1.0, 'pulse');
  assert.ok(pulseStart.alpha < pulsePeak.alpha);
  assert.equal(pulsePeak.phase, 'peak');
  assert.equal(pulseEnd.alpha, 0);
  assert.equal(pulseEnd.phase, 'despawn');

  // Verify EffectsManager quality presets scale particle counts & secondary layer cleanly
  const fxLow = new EffectsManager();
  fxLow.setQualityPreset('low');
  fxLow.spawnImpactBurst(500, 300, 'PERFECT', true, 1.2, '#FF5C47', 1, 0);
  const lowCount = fxLow.getActiveParticleState().length;

  const fxHigh = new EffectsManager();
  fxHigh.setQualityPreset('high');
  fxHigh.spawnImpactBurst(500, 300, 'PERFECT', true, 1.2, '#FF5C47', 1, 0);
  const highCount = fxHigh.getActiveParticleState().length;

  assert.ok(lowCount > 0 && lowCount < highCount, `Expected low (${lowCount}) < high (${highCount})`);
  assert.equal(fxLow.getTelemetry().quality, 'low');
  assert.equal(fxHigh.getTelemetry().activeParticles, highCount);

  // Verify drag/acceleration updates and telemetry cleanup after expiry
  fxHigh.update(0.05);
  const telemetryMid = fxHigh.getTelemetry();
  assert.ok(telemetryMid.activeParticles > 0);
  fxHigh.update(2.0);
  assert.equal(fxHigh.getTelemetry().activeParticles, 0);

  // Verify all procedural shape helpers & 5-layer drawParticles render with a mock Canvas2D context without fillRect/strokeRect
  let fillRectCalls = 0;
  let strokeRectCalls = 0;
  let pathDraws = 0;
  const mockCtx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {
      pathDraws += 1;
    },
    stroke() {
      pathDraws += 1;
    },
    fillRect() {
      fillRectCalls += 1;
    },
    strokeRect() {
      strokeRectCalls += 1;
    },
  } as unknown as CanvasRenderingContext2D;

  const layers = ['glow', 'body', 'core', 'highlight'] as const;
  for (const layer of layers) {
    drawEnergyArc(mockCtx, 32, 1.6, 8, layer, '#4DA6FF', '#3A2A2A');
    drawCrescentSlash(mockCtx, 42, 1.9, 12, layer, '#FF5C47', '#3A2A2A');
    drawSharpImpactStar(mockCtx, 28, 4, 0.35, layer, '#FFD447', '#3A2A2A');
    drawIrregularShockwave(mockCtx, 46, 1.2, 0.8, 17, 0.14, 5, layer, '#D63858', '#3A2A2A');
    drawLightningBranch(mockCtx, 38, 9, 23, 4, layer, '#4DA6FF', '#3A2A2A');
    drawFlameTongue(mockCtx, 36, 11, 0.4, layer, '#FF5C47', '#3A2A2A');
    drawIceShard(mockCtx, 32, 9, 0.6, layer, '#7DA8F0', '#3A2A2A');
    drawWindRibbon(mockCtx, 44, 7, 1.2, 5, layer, '#A6F4FF');
    drawEnergyRing(mockCtx, 34, 0.72, 4.5, layer, '#FFD447', '#3A2A2A');
    drawDirectionalStreak(mockCtx, 30, 5, layer, '#FFF7E9');
    drawFragmentParticle(mockCtx, 11, 1.3, 19, layer, '#2E9E76', '#3A2A2A');
    drawDefensivePlate(mockCtx, 36, 6, 4.2, layer, '#4B67B0', '#3A2A2A');
  }

  const allShapes: VfxParticleShape[] = [
    'star',
    'ring',
    'spark',
    'dust',
    'slash',
    'flash',
    'arc',
    'shockwave',
    'lightning',
    'flame',
    'ice_shard',
    'wind_ribbon',
    'streak',
    'fragment',
    'plate',
  ];
  for (let i = 0; i < allShapes.length; i++) {
    fxHigh.spawnParticle({
      kind: allShapes[i],
      x: 300 + i * 20,
      y: 250,
      vx: 90,
      vy: -30,
      size: 16,
      maxLife: 0.4,
      color: '#4DA6FF',
      colorEnd: '#FFFFFF',
      stretchFactor: 0.02,
      isSecondary: i % 3 === 0,
    });
  }
  fxHigh.update(0.05);
  fxHigh.drawParticles(mockCtx);

  assert.equal(fillRectCalls, 0);
  assert.equal(strokeRectCalls, 0);
  assert.ok(pathDraws > 60, `Expected crisp procedural vector draws, got ${pathDraws}`);
});

test('VFX Phase 3: hexWithAlpha, floor interactions & decals, speed lines, and ghost edge highlights', () => {
  assert.equal(hexWithAlpha('#FF5C47', 0), 'rgba(255,92,71,0.00)');
  assert.equal(hexWithAlpha('#FF5C47', 1), 'rgba(255,92,71,1.00)');
  assert.equal(hexWithAlpha('#4DA6FF', 0.5), 'rgba(77,166,255,0.50)');

  const fx = new EffectsManager();
  fx.reseed(0xabcdef01);
  const kinds: FloorInteractionKind[] = ['step_turn', 'jump_takeoff', 'land', 'dive', 'spike_slam'];

  for (const kind of kinds) {
    fx.clear();
    fx.spawnFloorInteraction(640, CONFIG.court.floorY, kind, 420, 1.1, '#FF5C47');
    const particles = fx.getActiveParticleState();
    assert.ok(particles.length > 0, `Expected particles for floor interaction ${kind}`);
    if (kind === 'spike_slam') {
      assert.ok(
        particles.some((p) => p.kind === 'shockwave' || p.kind === 'arc'),
        'spike_slam must emit floor shockwave/arc compression'
      );
      assert.ok(
        particles.some((p) => p.kind === 'fragment'),
        'spike_slam must emit hardwood debris fragments'
      );
    }
  }

  fx.clear();
  fx.spawnFloorInteraction(520, CONFIG.court.floorY, 'dive', 380, 1.15);
  fx.spawnFloorInteraction(860, CONFIG.court.floorY, 'spike_slam', 600, 1.25, '#FF5C47');
  fx.triggerSpeedLines(640, 320, 1.1, 820, 260, '#FF5C47');
  fx.update(0.04);

  let fillRectCalls = 0;
  let strokeRectCalls = 0;
  let drawCount = 0;
  let clipCount = 0;
  const mockCtx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    clip() {
      clipCount += 1;
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    roundRect() {},
    fillText() {},
    fill() {
      drawCount += 1;
    },
    stroke() {
      drawCount += 1;
    },
    fillRect() {
      fillRectCalls += 1;
    },
    strokeRect() {
      strokeRectCalls += 1;
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;

  fx.drawFloorDecals(mockCtx);
  fx.drawSpeedLines(mockCtx);
  fx.drawParticles(mockCtx);

  const player = createTestPlayer();
  drawCharacter(mockCtx, player.rig, computeTargetPose('spike_power', 0, 0, 0), player.data, {
    x: 420,
    y: CONFIG.court.floorY,
    facing: 1,
    alpha: 0.45,
    afterimageTint: '#FF5C47',
    styleOverride: 'realistic',
  });

  assert.ok(fillRectCalls < 100);
  assert.equal(strokeRectCalls, 0);
  assert.ok(clipCount > 0, 'Ghost afterimage should preserve clipped edge rim highlights');
  assert.ok(drawCount > 35, `Expected floor decals, speed lines & ghost silhouette paths, got ${drawCount}`);

  fx.clear();
  assert.equal(fx.getTelemetry().activeParticles, 0);
});

test('VFX Phase 4: all 9 characters have distinct skill signatures, materials, and procedural emitters', () => {
  assert.equal(ALL_SKILL_VFX_SIGNATURES.length, 9);

  const charIds = new Set(ALL_SKILL_VFX_SIGNATURES.map((s) => s.characterId));
  const keys = new Set(ALL_SKILL_VFX_SIGNATURES.map((s) => s.key));
  const materials = new Set(ALL_SKILL_VFX_SIGNATURES.map((s) => s.material));
  assert.equal(charIds.size, 9);
  assert.equal(keys.size, 9);
  assert.equal(materials.size, 9);

  for (const expectedId of ['hana', 'aoi', 'sora', 'mio', 'nana', 'yuki', 'rin', 'kuroe', 'kaya']) {
    assert.ok(charIds.has(expectedId), `Missing signature for ${expectedId}`);
  }

  // Verify shared SkillId characters resolve to distinct material signatures
  const hanaSig = resolveSkillVfxSignature('hana', 'crimson_impact');
  const aoiSig = resolveSkillVfxSignature('aoi', 'crimson_impact');
  assert.notEqual(hanaSig.material, aoiSig.material);
  assert.notEqual(hanaSig.primaryColor, aoiSig.primaryColor);

  const mioSig = resolveSkillVfxSignature('mio', 'blue_tempo');
  const nanaSig = resolveSkillVfxSignature('nana', 'blue_tempo');
  assert.notEqual(mioSig.material, nanaSig.material);
  assert.notEqual(mioSig.primaryColor, nanaSig.primaryColor);

  const rinSig = resolveSkillVfxSignature('rin', 'shadow_wall');
  const kuroeSig = resolveSkillVfxSignature('kuroe', 'shadow_wall');
  assert.notEqual(rinSig.material, kuroeSig.material);
  assert.notEqual(rinSig.primaryColor, kuroeSig.primaryColor);

  // Fallback resolution by SkillId when characterId is null
  assert.equal(resolveSkillVfxSignature(null, 'iron_aegis').characterId, 'kaya');

  // Verify material differentiation in emitted particle shapes
  const fx = new EffectsManager();
  fx.reseed(0x44445555);
  const shapesFor = (charId: string, skillId: SkillId): Set<VfxParticleShape> => {
    fx.clear();
    const sig = resolveSkillVfxSignature(charId, skillId);
    fx.spawnSkillChargeSignature(500, 320, sig, 3);
    fx.spawnSkillActivationSignature(500, 320, sig);
    fx.spawnSkillImpactSignature(560, 290, 740, 310, sig, 1.35);
    fx.spawnSkillFlightMote(640, 310, 740, 310, sig);
    return new Set(fx.getActiveParticleState().map((p) => p.kind));
  };

  const hanaShapes = shapesFor('hana', 'crimson_impact');
  assert.ok(hanaShapes.has('flame') && hanaShapes.has('slash'));

  const aoiShapes = shapesFor('aoi', 'crimson_impact');
  assert.ok(aoiShapes.has('wind_ribbon') && aoiShapes.has('slash') && !aoiShapes.has('flame'));

  const mioShapes = shapesFor('mio', 'blue_tempo');
  assert.ok(mioShapes.has('lightning') && mioShapes.has('ring'));

  const nanaShapes = shapesFor('nana', 'blue_tempo');
  assert.ok(nanaShapes.has('star') && nanaShapes.has('ring') && !nanaShapes.has('lightning'));

  const yukiShapes = shapesFor('yuki', 'frost_orchestrator');
  assert.ok(yukiShapes.has('ice_shard') && yukiShapes.has('arc'));

  const kayaShapes = shapesFor('kaya', 'iron_aegis');
  assert.ok(kayaShapes.has('plate') && kayaShapes.has('spark'));

  // Render all 9 skill signatures cleanly with zero fillRect/strokeRect calls
  let fillRectCalls = 0;
  let strokeRectCalls = 0;
  let vectorDraws = 0;
  const mockCtx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {
      vectorDraws += 1;
    },
    stroke() {
      vectorDraws += 1;
    },
    fillRect() {
      fillRectCalls += 1;
    },
    strokeRect() {
      strokeRectCalls += 1;
    },
  } as unknown as CanvasRenderingContext2D;

  fx.clear();
  for (const sig of ALL_SKILL_VFX_SIGNATURES) {
    fx.spawnSkillActivationSignature(420, 340, sig);
    fx.spawnSkillImpactSignature(580, 290, 620, 220, sig, 1.25);
    fx.spawnSkillFlightMote(640, 310, 620, 220, sig);
  }
  fx.update(0.03);
  fx.drawParticles(mockCtx);

  assert.equal(fillRectCalls, 0);
  assert.equal(strokeRectCalls, 0);
  assert.ok(vectorDraws > 120, `Expected rich procedural draws across 9 skills, got ${vectorDraws}`);

  fx.clear();
  assert.equal(fx.getTelemetry().activeParticles, 0);
});

test('VFX Phase 5: smooth slow-mo ramp, per-skill cinematic bounds, spotlight dim & accented cinema bars', () => {
  // 1. Validate per-skill cinematic parameters across all 9 signatures
  for (const sig of ALL_SKILL_VFX_SIGNATURES) {
    assert.ok(sig.dimStrength >= 0.15 && sig.dimStrength <= 0.35, `${sig.key} dimStrength out of bounds`);
    assert.ok(sig.zoomBoost >= 0.015 && sig.zoomBoost <= 0.08, `${sig.key} zoomBoost out of bounds`);
    assert.ok(sig.slowMoDurationMult >= 0.65 && sig.slowMoDurationMult <= 1.3, `${sig.key} slowMoDurationMult out of bounds`);
    assert.ok(sig.impactSnapScale >= 0.7 && sig.impactSnapScale <= 1.4, `${sig.key} impactSnapScale out of bounds`);
  }

  // 2. Slow-mo ramp holds minScale early, eases smoothly toward 1.0 later, and exits cleanly
  const total = 0.36;
  assert.equal(computeSlowMoTimeScale(0, total, 0.38), 1.0);
  assert.equal(computeSlowMoTimeScale(total, total, 0.38), 0.38);
  assert.equal(computeSlowMoTimeScale(total * 0.7, total, 0.38), 0.38);
  const midRelease = computeSlowMoTimeScale(total * 0.25, total, 0.38);
  assert.ok(midRelease > 0.45 && midRelease < 0.95, `Expected smooth ramp mid-value, got ${midRelease}`);
  assert.ok(computeSlowMoTimeScale(0.001, total, 0.38) > 0.98);

  // 3. Envelope decays monotonically
  assert.equal(computeCinematicEnvelope(0, 0.4), 0);
  assert.equal(computeCinematicEnvelope(0.4, 0.4), 1);
  assert.ok(computeCinematicEnvelope(0.3, 0.4) > computeCinematicEnvelope(0.1, 0.4));

  // 4. Spotlight overlay & accented cinema bars render cleanly
  const fx = new EffectsManager();
  let gradStops = 0;
  let fills = 0;
  let strokes = 0;
  const mockCtx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {
      fills += 1;
    },
    stroke() {
      strokes += 1;
    },
    fillRect() {
      fills += 1;
    },
    createRadialGradient() {
      return {
        addColorStop() {
          gradStops += 1;
        },
      };
    },
  } as unknown as CanvasRenderingContext2D;

  fx.drawSkillSpotlightOverlay(mockCtx, 0.26, 600, 310, 235, '#FF5C47', 0.9);
  fx.drawCinemaBars(mockCtx, 1.0, '#FF5C47', 0.85);

  assert.ok(gradStops >= 6, `Expected radial gradient stops, got ${gradStops}`);
  assert.ok(fills >= 4, `Expected spotlight + cinema bar fills, got ${fills}`);
  assert.ok(strokes >= 2, `Expected impact focus ring + cinema accent strokes, got ${strokes}`);
});

test('VFX Phase 6: 9-character F3 playground mapping, settings clamping, quality presets & live telemetry', () => {
  assert.equal(ALL_NINE_CHARACTERS.length, 9);

  // Every character in ALL_NINE_CHARACTERS resolves to a distinct signature and unique F3 testid
  const testIds = new Set<string>();
  const sigKeys = new Set<string>();
  for (const ch of ALL_NINE_CHARACTERS) {
    const isBase = CHARACTERS.some((b) => b.id === ch.id);
    const tid = isBase ? `btn-preview-skill-${ch.skill.id}` : `btn-preview-skill-${ch.id}`;
    assert.ok(!testIds.has(tid), `Duplicate F3 testId: ${tid}`);
    testIds.add(tid);

    const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
    assert.ok(!sigKeys.has(sig.key), `Duplicate signature key: ${sig.key}`);
    sigKeys.add(sig.key);
    assert.ok(sig.skillName.length > 0);
  }
  assert.equal(testIds.size, 9);
  assert.equal(sigKeys.size, 9);

  // Settings clamping & quality presets
  const fx = new EffectsManager();
  const defaults = createDefaultVfxSettings();
  assert.equal(defaults.quality, 'high');

  fx.setQualityPreset('low');
  assert.equal(fx.getQualityPreset(), 'low');
  assert.equal(fx.getVfxSettings().afterimageCount, CONFIG.vfx.presets.low.afterimageCap);
  assert.equal(fx.getVfxSettings().trailLengthScale, CONFIG.vfx.presets.low.trailLengthScale);

  fx.setVfxSettings({
    particleDensity: 99,
    glowIntensity: -5,
    trailLengthScale: 0.01,
    impactScale: 8,
    afterimageCount: 12,
  });
  const clamped = fx.getVfxSettings();
  assert.equal(clamped.particleDensity, 1.6);
  assert.equal(clamped.glowIntensity, 0);
  assert.equal(clamped.trailLengthScale, 0.25);
  assert.equal(clamped.impactScale, 1.6);
  assert.equal(clamped.afterimageCount, 4);

  // Telemetry reports active particles and speed lines accurately
  fx.setQualityPreset('high');
  fx.setVfxSettings(createDefaultVfxSettings());
  fx.spawnImpactBurst(540, 315, 'PERFECT', true, 1.2, '#FFD447', 860, 420);
  fx.triggerSpeedLines(540, 315, 0.9, 860, 420, '#FFD447');
  const tel = fx.getTelemetry();
  assert.equal(tel.quality, 'high');
  assert.equal(tel.poolCapacity, CONFIG.juice.particlePoolSize);
  assert.ok(tel.activeParticles > 0);
  assert.equal(tel.activeSpeedLines, true);
});

test('VFX Step 1: 28-Material Registry, 2-Tier Skill Namespace, 27-Character Profiles & Auto-Audit', () => {
  // 1. Validate 28 materials across 4 groups
  const materialKeys = Object.keys(VFX_MATERIAL_REGISTRY);
  assert.equal(materialKeys.length, 28);
  const groups = { mono: 0, grad: 0, pool_combat: 0, signature: 0 };
  for (const mat of Object.values(VFX_MATERIAL_REGISTRY)) {
    groups[mat.group] += 1;
  }
  assert.equal(groups.mono, 5);
  assert.equal(groups.grad, 7);
  assert.equal(groups.pool_combat, 10);
  assert.equal(groups.signature, 6);

  // 2. Validate 8 named exclusive trails
  assert.equal(Object.keys(EXCLUSIVE_TRAIL_REGISTRY).length, 8);
  assert.equal(Object.keys(RANK_VFX_POLICY).length, 6);

  // 3. Validate 27-character VFX profiles & full roster signatures
  assert.equal(ALL_CHARACTERS.length, 27);
  assert.equal(Object.keys(CHARACTER_VFX_PROFILES).length, 27);
  assert.equal(ALL_ROSTER_SKILL_VFX_SIGNATURES.length, 27);

  // 4. Run auditVfxRegistry against real ALL_CHARACTERS rank map -> 0 errors
  const externalRanks = Object.fromEntries(
    ALL_CHARACTERS.map((c) => [c.id, c.rarity ?? 'C'])
  );
  const report = auditVfxRegistry(externalRanks);
  assert.equal(report.ok, true, `Expected 0 VFX audit errors, got: ${report.errors.join(' | ')}`);
  assert.equal(report.checkedCount, 27);
  assert.equal(report.errors.length, 0);
});

test('VFX Step 2: 2-Pass Render (source-over + lighter), 360-slot pool, Offscreen Atlas LRU, Ground Decals, Impact Frame & Exclusive Trails', () => {
  // 1. Verify 360-slot static particle pool capacity
  const fx = new EffectsManager();
  assert.equal(CONFIG.juice.particlePoolSize, 360);
  assert.equal(fx.getTelemetry().poolCapacity, 360);

  // 2. Verify Offscreen Atlas LRU cache (max 48 entries) works cleanly in Node without OffscreenCanvas
  clearVfxAtlasCache();
  assert.equal(getVfxAtlasCacheSize(), 0);
  for (let i = 0; i < 60; i++) {
    const hex = `#${(0x100000 + i * 97).toString(16).slice(0, 6).toUpperCase()}`;
    const entry = getVfxAtlasSprite('glow_soft', hex, '#FFFFFF', '#FFF8E7');
    assert.equal(entry.shapeKey, 'glow_soft');
    assert.equal(entry.size, 64);
  }
  assert.equal(getVfxAtlasCacheSize(), VFX_ATLAS_MAX_ENTRIES);
  const crescentEntry = getVfxAtlasSprite('slash_crescent', '#E11D48', '#4C0519', '#FFF1F2');
  assert.equal(crescentEntry.size, 128);
  clearVfxAtlasCache();
  assert.equal(getVfxAtlasCacheSize(), 0);

  // 3. Verify 2-Pass Rendering: Rank C (mei) and Rank B (kairi) NEVER switch to 'lighter'
  const compositeHistory: string[] = [];
  let currentComp = 'source-over';
  const trackingCtx = {
    globalAlpha: 1,
    get globalCompositeOperation() {
      return currentComp;
    },
    set globalCompositeOperation(val: string) {
      currentComp = val;
      compositeHistory.push(val);
    },
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;

  fx.clear();
  const meiSig = resolveSkillVfxSignature('mei', 'iron_aegis');
  const kairiSig = resolveSkillVfxSignature('kairi', 'crimson_impact');
  fx.spawnSkillChargeSignature(400, 300, meiSig, 4);
  fx.spawnSkillImpactSignature(460, 280, 620, 240, meiSig, 1.1);
  fx.spawnSkillImpactSignature(500, 280, 620, 240, kairiSig, 1.1);

  const cbParticles = fx.getActiveParticleState();
  assert.ok(cbParticles.length > 0);
  assert.ok(
    cbParticles.every((p) => p.useLighter === false),
    'Rank C and Rank B skill particles must strictly have useLighter === false'
  );

  compositeHistory.length = 0;
  fx.drawParticles(trackingCtx);
  assert.ok(
    !compositeHistory.includes('lighter'),
    'Rank C and Rank B render pass must never switch globalCompositeOperation to lighter'
  );
  assert.equal(currentComp, 'source-over');

  // Rank A+ (sora / nc_nhan) emits useLighter === true particles and switches to 'lighter' at most ONCE per drawParticles call
  fx.clear();
  const soraSig = resolveSkillVfxSignature('sora', 'scarlet_meteor');
  fx.spawnSkillImpactSignature(540, 270, 780, 310, soraSig, 1.25);
  fx.spawnDirectionalSmearArc(510, 260, 0.4, soraSig);
  const soraParticles = fx.getActiveParticleState();
  assert.ok(soraParticles.some((p) => p.useLighter === true));

  compositeHistory.length = 0;
  fx.drawParticles(trackingCtx);
  const lighterSwitches = compositeHistory.filter((c) => c === 'lighter').length;
  assert.equal(lighterSwitches, 1, 'Pass 2 must switch to lighter exactly once per frame');
  assert.equal(currentComp, 'source-over', 'Pass 2 must restore source-over immediately');

  // 4. Verify 16-slot Ground Decal Pool gated by RANK_VFX_POLICY[rank].enableGroundDecal
  fx.clear();
  assert.equal(fx.spawnGroundDecal(500, CONFIG.court.floorY, 'scorch', 'C', '#FF5C47', '#3A2A2A'), false);
  assert.equal(fx.spawnGroundDecal(500, CONFIG.court.floorY, 'scorch', 'B', '#FF5C47', '#3A2A2A'), false);
  assert.equal(fx.spawnGroundDecal(500, CONFIG.court.floorY, 'scorch', 'A', '#FF5C47', '#3A2A2A'), false);
  assert.equal(fx.getActiveGroundDecals().length, 0);

  assert.equal(fx.spawnGroundDecal(520, CONFIG.court.floorY, 'scorch', 'S', '#FF5C47', '#3A2A2A', '#231820', 46, 0.75), true);
  assert.equal(fx.spawnGroundDecal(580, CONFIG.court.floorY, 'frost_patch', 'S+', '#A5F3FC', '#083344', '#082F49', 48, 0.8), true);
  assert.equal(fx.spawnGroundDecal(640, CONFIG.court.floorY, 'crack_ring', 'SS', '#F59E0B', '#451A03', '#270E02', 52, 0.9), true);
  assert.equal(fx.getActiveGroundDecals().length, 3);
  fx.drawGroundDecals(trackingCtx);

  // Fill beyond 16 slots to confirm Zero-GC ring wrap at 16
  for (let i = 0; i < 22; i++) {
    fx.spawnGroundDecal(400 + i * 10, CONFIG.court.floorY, 'wind_swirl', 'S', '#6EE7B7', '#064E3B');
  }
  assert.equal(fx.getActiveGroundDecals().length, 16);

  // 5. Verify Impact Frame Controller (S+ = 1 frame, SS = 2 frames, 0.8s cooldown)
  fx.clear();
  assert.equal(fx.triggerImpactFrame('S', 'solar_flare', 540, 280), false);
  assert.equal(fx.triggerImpactFrame('S+', 'supernova_corona', 540, 280), true);
  assert.equal(fx.getImpactFrameState().remainingFrames, 1);
  // Cooldown blocks immediate re-trigger (< 0.8s)
  assert.equal(fx.triggerImpactFrame('SS', 'crimson_eclipse', 540, 280), false);
  fx.drawImpactFrame(trackingCtx);
  fx.update(0.02);
  assert.equal(fx.getImpactFrameState().remainingFrames, 0);
  // Advance past 0.8s cooldown -> SS triggers 2 frames
  fx.update(0.85);
  assert.equal(fx.triggerImpactFrame('SS', 'crimson_eclipse', 580, 260), true);
  assert.equal(fx.getImpactFrameState().remainingFrames, 2);
  fx.drawImpactFrame(trackingCtx);

  // 6. Verify ExclusiveTrailSystem for all 27 characters (8 exclusive + 19 rank-tiered defaults)
  const trailSys = new ExclusiveTrailSystem();
  let exclusiveCount = 0;
  for (const ch of ALL_CHARACTERS) {
    const desc = resolveCharacterTrailDescriptor(ch.id);
    assert.equal(desc.characterId, ch.id);
    if (desc.isExclusive) {
      exclusiveCount += 1;
    }
    if (desc.rank === 'C') {
      assert.equal(desc.afterimageCount, 0);
      assert.equal(desc.useLighter, false);
    } else if (desc.rank === 'B') {
      assert.equal(desc.useLighter, false);
    } else {
      assert.equal(desc.useLighter, true);
    }
  }
  assert.equal(exclusiveCount, 8);

  // Trigger Nishikawa `zap_zap` on serve_toss and Akira `starlight` on serve_toss
  assert.equal(trailSys.activateTrigger('nishikawa', 'serve_toss', 220, 340, 120, -420, 16), true);
  assert.equal(trailSys.getActiveBallTrail().descriptor?.exclusiveId, 'zap_zap');
  trailSys.update(0.016, fx, { active: true, x: 235, y: 310, vx: 180, vy: -390 });
  trailSys.update(0.016, fx, { active: true, x: 250, y: 280, vx: 180, vy: -360 });
  trailSys.drawBallTrails(trackingCtx, 16.4);

  assert.equal(trailSys.activateTrigger('akira', 'serve_toss', 220, 340, 140, -410, 16), true);
  assert.equal(trailSys.getActiveBallTrail().descriptor?.exclusiveId, 'starlight');

  // Trigger NC_Nhan `crimson_afterimage` on Phantom Gust dash + spike
  assert.equal(trailSys.activateTrigger('nc_nhan', 'dash', 380, 410, 340, 0, 22), true);
  assert.equal(trailSys.getActiveDashTrail().descriptor?.exclusiveId, 'crimson_afterimage');
  assert.ok(trailSys.getActiveGhostCount() > 0);
  trailSys.update(
    0.016,
    fx,
    { active: true, x: 520, y: 260, vx: 880, vy: 420 },
    { active: true, characterId: 'nc_nhan', x: 405, y: 410, vx: 340, vy: 0 }
  );
  trailSys.drawDashTrails(trackingCtx);

  assert.equal(trailSys.activateTrigger('nc_nhan', 'spike', 520, 260, 920, 440, 16), true);
  trailSys.update(0.016, fx, { active: true, x: 560, y: 290, vx: 920, vy: 440 });
  trailSys.drawBallTrails(trackingCtx, 16.4);
  assert.equal(currentComp, 'source-over');
});

test('VFX Step 3: 3-Layer 4-Group Aura System, 6 Bespoke S+/SS Exclusive Skill Scripts & Rank A/S Choreography De-duplication', () => {
  const compositeOps: string[] = [];
  let currentComp = 'source-over';
  let shadowBlurWrites = 0;
  let drawImageCalls = 0;
  let pathDraws = 0;
  const mockCtx = {
    globalAlpha: 1,
    get globalCompositeOperation() {
      return currentComp;
    },
    set globalCompositeOperation(val: string) {
      currentComp = val;
      compositeOps.push(val);
    },
    set shadowBlur(_val: number) {
      shadowBlurWrites += 1;
    },
    get shadowBlur() {
      return 0;
    },
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {
      pathDraws += 1;
    },
    stroke() {
      pathDraws += 1;
    },
    fillRect() {
      pathDraws += 1;
    },
    strokeRect() {
      pathDraws += 1;
    },
    drawImage() {
      drawImageCalls += 1;
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;

  // 1. Test 4-Group Aura branching & 3-Layer architecture across all 27 characters
  for (const ch of ALL_CHARACTERS) {
    const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
    const rank = ch.rarity ?? 'C';
    const policy = RANK_VFX_POLICY[rank];

    compositeOps.length = 0;
    const beforeDraws = pathDraws + drawImageCalls;

    drawCharacterAuraBack(
      mockCtx,
      {
        x: 420,
        y: 340,
        groundY: CONFIG.court.floorY,
        width: 68,
        height: 152,
        facing: 1,
        poseTime: 1.25,
        intensity: 1,
        isAirborne: false,
        mode: 'realistic',
        quality: 'high',
        seed: 12345,
        vx: 260,
        vy: -180,
        elevationPx: 18,
        gaugeProgress: 0.92,
        stance: ch.id === 'cn_nghiem' ? 'phantom' : ch.id === 'celeste' ? 'allegro' : null,
        stackCount: 4,
        overdriveActive: true,
      },
      sig
    );

    const afterBackDraws = pathDraws + drawImageCalls;
    assert.ok(afterBackDraws > beforeDraws, `Expected back aura draws for ${ch.id} (${rank})`);

    if (!policy.enableLighterPass) {
      assert.ok(
        !compositeOps.includes('lighter'),
        `Rank ${rank} (${ch.id}) back aura must never switch to 'lighter'`
      );
    } else {
      assert.ok(
        compositeOps.includes('lighter'),
        `Rank ${rank} (${ch.id}) back aura must use 'lighter' additive pass`
      );
    }

    // Layer 3 Front Rim Light: strictly gated by policy.enableFrontAura (false for C/B/A, true for S/S+/SS)
    // and unlocked on both 'medium' and 'high' presets!
    for (const quality of ['medium', 'high'] as const) {
      const beforeFront = pathDraws + drawImageCalls;
      drawCharacterAuraFront(
        mockCtx,
        {
          x: 420,
          y: 340,
          groundY: CONFIG.court.floorY,
          width: 68,
          height: 152,
          facing: 1,
          poseTime: 1.25,
          intensity: 1,
          isAirborne: false,
          mode: 'realistic',
          quality,
          seed: 12345,
          vx: 220,
          vy: -140,
          elevationPx: 14,
          gaugeProgress: 0.9,
          stance: ch.id === 'cn_nghiem' ? 'mirage' : ch.id === 'celeste' ? 'adagio' : null,
          stackCount: 3,
          overdriveActive: true,
        },
        sig
      );
      const afterFront = pathDraws + drawImageCalls;
      if (policy.enableFrontAura) {
        assert.ok(
          afterFront > beforeFront,
          `Rank ${rank} (${ch.id}) must render Layer 3 Front Aura on quality='${quality}'`
        );
      } else {
        assert.equal(
          afterFront,
          beforeFront,
          `Rank ${rank} (${ch.id}) must NOT render Layer 3 Front Aura`
        );
      }
    }
  }

  // 2. Test all 6 bespoke S+/SS Exclusive Skill VFX scripts + persistent world-space overlays
  const fx = new EffectsManager();
  fx.setQualityPreset('high');
  fx.clear();

  // 2.1 NC_Nhan (SS — crimson_eclipse)
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nc_nhan_phantom_gust',
      characterId: 'nc_nhan',
      phase: 'takeoff',
      x: 420,
      y: CONFIG.court.floorY,
      floorY: CONFIG.court.floorY,
      chargeRatio: 0.9,
      overdriveActive: true,
    }),
    true
  );
  assert.equal(EXCLUSIVE_SKILL_OVERLAYS.getActiveCounts().courtWaves, 1);

  fx.update(0.85); // advance past impact frame cooldown
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nc_nhan_crimson_execution',
      characterId: 'nc_nhan',
      phase: 'impact',
      x: 560,
      y: 250,
      dirX: 920,
      dirY: 420,
      overdriveActive: true,
    }),
    true
  );
  assert.equal(fx.getImpactFrameState().remainingFrames, 2);
  assert.equal(fx.getImpactFrameState().mode, 'crimson_invert');

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nc_nhan_red_overdrive',
      characterId: 'nc_nhan',
      phase: 'overdrive',
      x: 440,
      y: 320,
      overdriveActive: true,
    }),
    true
  );

  // 2.2 CN_Nghiem (SS — multiverse_prism)
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_cn_nghiem_multiverse_tempo',
      characterId: 'cn_nghiem',
      phase: 'set_release',
      x: 520,
      y: 280,
      dirX: 460,
      dirY: -340,
      stance: 'mirage',
    }),
    true
  );
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_cn_nghiem_multiverse_tempo',
      characterId: 'cn_nghiem',
      phase: 'set_release',
      x: 520,
      y: 280,
      dirX: 460,
      dirY: -340,
      stance: 'phantom',
    }),
    true
  );
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_cn_nghiem_sweet_spot',
      characterId: 'cn_nghiem',
      phase: 'set_release',
      x: 520,
      y: 280,
      targetX: 610,
      targetY: 220,
      isSweetSpot: true,
      stance: 'phantom',
    }),
    true
  );
  assert.equal(EXCLUSIVE_SKILL_OVERLAYS.getActiveCounts().sweetSpotReticles, 1);

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_cn_nghiem_kitten_dump',
      characterId: 'cn_nghiem',
      phase: 'feint',
      x: 590,
      y: 250,
      dirX: 320,
      dirY: 410,
    }),
    true
  );
  assert.equal(EXCLUSIVE_SKILL_OVERLAYS.getActiveCounts().glitchGhosts, 1);

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_cn_nghiem_chaos_float',
      characterId: 'cn_nghiem',
      phase: 'impact',
      x: 210,
      y: 290,
      dirX: 680,
      dirY: -180,
    }),
    true
  );

  // 2.3 Nishikawa (S+ — thunder_sovereign)
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nishikawa_energize',
      characterId: 'nishikawa',
      phase: 'takeoff',
      x: 450,
      y: CONFIG.court.floorY,
      floorY: CONFIG.court.floorY,
      chargeRatio: 0.95,
    }),
    true
  );
  assert.equal(EXCLUSIVE_SKILL_OVERLAYS.getActiveCounts().thresholdLines, 1);

  fx.update(0.9); // reset impact frame cooldown
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nishikawa_thunder_spike',
      characterId: 'nishikawa',
      phase: 'impact',
      x: 580,
      y: 230,
      dirX: 980,
      dirY: 480,
    }),
    true
  );
  assert.equal(fx.getImpactFrameState().remainingFrames, 1);
  assert.equal(fx.getImpactFrameState().mode, 'bw_flash');

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_nishikawa_double_spike',
      characterId: 'nishikawa',
      phase: 'second_swing',
      x: 585,
      y: 245,
    }),
    true
  );

  // 2.4 Akira (S+ — supernova_corona)
  fx.update(0.9);
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_akira_supernova_break',
      characterId: 'akira',
      phase: 'impact',
      x: 575,
      y: 240,
      dirX: 910,
      dirY: 450,
      chargeRatio: 0.92,
    }),
    true
  );
  assert.equal(fx.getImpactFrameState().remainingFrames, 1);
  assert.equal(fx.getImpactFrameState().mode, 'bw_flash');

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_akira_eclipse_feint',
      characterId: 'akira',
      phase: 'feint',
      x: 575,
      y: 245,
      chargeRatio: 0.15,
    }),
    true
  );
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_akira_starburst_swing',
      characterId: 'akira',
      phase: 'second_swing',
      x: 578,
      y: 248,
    }),
    true
  );

  // 2.5 Celeste (S+ — astral_symphony)
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_celeste_symphony_stance',
      characterId: 'celeste',
      phase: 'set_release',
      x: 510,
      y: 295,
      stance: 'allegro',
      stackCount: 5,
    }),
    true
  );
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_celeste_symphony_stance',
      characterId: 'celeste',
      phase: 'set_release',
      x: 510,
      y: 295,
      stance: 'adagio',
      stackCount: 3,
    }),
    true
  );
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_celeste_skyball',
      characterId: 'celeste',
      phase: 'flight',
      x: 340,
      y: 160,
      dirX: 420,
      dirY: -380,
    }),
    true
  );

  // 2.6 Valkyrie (S+ — polaris_bastion)
  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_valkyrie_aegis_polaris',
      characterId: 'valkyrie',
      phase: 'block_hold',
      x: CONFIG.court.netX - 18,
      y: CONFIG.court.netTopY - 24,
      netX: CONFIG.court.netX,
      netTopY: CONFIG.court.netTopY,
      chargeRatio: 0.85,
    }),
    true
  );
  assert.equal(EXCLUSIVE_SKILL_OVERLAYS.getActiveCounts().netBarriers, 1);

  assert.equal(
    fx.triggerExclusiveSkillVfx({
      skillId: 'exc_valkyrie_starlight_crush',
      characterId: 'valkyrie',
      phase: 'impact',
      x: CONFIG.court.netX - 12,
      y: CONFIG.court.netTopY - 18,
      dirX: 520,
      dirY: 360,
      stackCount: 4,
    }),
    true
  );

  // Render all active world-space overlays & particles and verify zero ctx.shadowBlur usage
  const beforeOverlayDraws = pathDraws + drawImageCalls;
  fx.drawExclusiveSkillOverlays(mockCtx);
  fx.drawParticles(mockCtx);
  assert.ok(pathDraws + drawImageCalls > beforeOverlayDraws);
  assert.equal(shadowBlurWrites, 0, 'Step 3 VFX must NEVER write to ctx.shadowBlur');
  assert.equal(currentComp, 'source-over');

  // 3. Verify Rank A & S (14 characters) Choreography De-duplication across all 6 motionPatterns & 6 accentGeometries
  const rankASChars = ALL_CHARACTERS.filter((c) => c.rarity === 'A' || c.rarity === 'S');
  assert.equal(rankASChars.length, 14);
  const seenMotionPatterns = new Set<string>();
  const seenAccentGeometries = new Set<string>();
  const seenChoreoPairs = new Set<string>();

  for (const ch of rankASChars) {
    const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
    assert.equal(sig.skillNamespace, 'pool');
    seenMotionPatterns.add(sig.choreography.motionPattern);
    seenAccentGeometries.add(sig.choreography.accentGeometry);
    seenChoreoPairs.add(`${sig.material}:${sig.choreography.motionPattern}:${sig.choreography.accentGeometry}`);

    fx.clear();
    fx.spawnSkillChargeSignature(450, 320, sig, 3);
    fx.spawnSkillActivationSignature(450, 320, sig);
    fx.spawnSkillImpactSignature(560, 270, 740, 320, sig, 1.2);
    assert.ok(
      fx.getActiveParticleState().length >= 12,
      `Expected rich choreography particles for ${ch.id} (${sig.choreography.motionPattern} + ${sig.choreography.accentGeometry})`
    );
  }

  assert.equal(seenMotionPatterns.size, 6, 'All 6 MotionPatterns must be represented across Rank A & S');
  assert.equal(seenAccentGeometries.size, 6, 'All 6 AccentGeometries must be represented across Rank A & S');
  assert.equal(seenChoreoPairs.size, 14, 'All 14 Rank A & S characters must have a unique (material + motionPattern + accentGeometry) tuple');
});

test('Upgrade VFX Preview Director: 5 tabs (Đứng, Aura, VFX Skill, Smear, Trail) drive accurate per-rank VFX across all 27 characters', () => {
  assert.deepEqual(
    UPGRADE_PREVIEW_TABS.map((t) => t.id),
    ['idle', 'aura', 'vfx_skill', 'smear', 'trail']
  );
  assert.deepEqual(
    UPGRADE_PREVIEW_TABS.map((t) => t.label),
    ['Đứng', 'Aura', 'VFX Skill', 'Smear', 'Trail']
  );

  const director = new VfxPreviewDirector();
  const sampleIds = ['mei', 'kairi', 'hana', 'sora', 'nishikawa', 'akira', 'celeste', 'valkyrie', 'nc_nhan', 'cn_nghiem'];

  for (const id of sampleIds) {
    const ch = ALL_CHARACTERS.find((c) => c.id === id);
    assert.ok(ch, `Missing character ${id}`);

    // 1. idle
    director.setModeAndCharacter('idle', ch.id);
    assert.equal(getPreviewModeMeta(ch, 'idle'), null);
    const idleFrame = director.step(ch, 0.016);
    assert.equal(idleFrame.pose, 'idle');
    assert.equal(idleFrame.aura, 0);
    assert.equal(idleFrame.ball.visible, false);

    // 2. aura
    director.setModeAndCharacter('aura', ch.id);
    assert.ok(getPreviewModeMeta(ch, 'aura')?.title.includes('AURA'));
    const auraFrame = director.step(ch, 0.25);
    assert.equal(auraFrame.aura, 1);
    assert.equal(auraFrame.elevationPx, 0);

    // 3. vfx_skill
    director.setModeAndCharacter('vfx_skill', ch.id);
    assert.ok(getPreviewModeMeta(ch, 'vfx_skill')?.title.includes('VFX SKILL'));
    let maxParticles = 0;
    for (let i = 0; i < 60; i++) {
      director.step(ch, 0.02);
      maxParticles = Math.max(maxParticles, director.effects.getActiveParticleState().length);
    }
    assert.ok(maxParticles > 0, `Expected VFX Skill particles for ${ch.id}`);

    // 4. smear
    director.setModeAndCharacter('smear', ch.id);
    assert.ok(getPreviewModeMeta(ch, 'smear'));
    let smearParticles = 0;
    for (let i = 0; i < 40; i++) {
      director.step(ch, 0.02);
      smearParticles = Math.max(smearParticles, director.effects.getActiveParticleState().length);
    }
    assert.ok(smearParticles > 0, `Expected Smear arc particles for ${ch.id}`);

    // 5. trail
    director.setModeAndCharacter('trail', ch.id);
    assert.ok(getPreviewModeMeta(ch, 'trail')?.title.includes('TRAIL'));
    let sawBall = false;
    let maxTrailSamples = 0;
    for (let i = 0; i < 45; i++) {
      const f = director.step(ch, 0.02);
      if (f.ball.visible) sawBall = true;
      maxTrailSamples = Math.max(maxTrailSamples, director.trails.getActiveBallTrail().sampleCount);
    }
    assert.equal(sawBall, true, `Expected simulated ball during Trail preview for ${ch.id}`);
    assert.ok(maxTrailSamples > 2, `Expected ball trail samples for ${ch.id}`);
  }

  director.dispose();
  const modes: UpgradePreviewMode[] = ['idle', 'aura', 'vfx_skill', 'smear', 'trail'];
  assert.equal(modes.length, 5);
});




