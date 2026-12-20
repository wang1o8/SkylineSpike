import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsOverlay } from '../components/SettingsOverlay.tsx';
import { ALL_CHARACTERS } from './characters.ts';
import { CONFIG } from './config.ts';
import { createDefaultSaveData } from './progression.ts';
import {
  ALL_VFX_MATERIAL_LIST,
  COMBAT_VFX_CATALOG,
  STUDIO_BACKDROPS,
  VfxStudioCatalogDirector,
  computeStudioStageTransform,
  drawScaleCalibrationOverlay,
  drawStudioBackdrop,
  getCharacterMaterialMeta,
} from './vfx/vfxStudioCatalog.ts';
import { ART_LAB_STYLES, drawArtLabCharacter, type ArtLabSubjectId } from './artLabRenderer.ts';
import {
  PARTS,
  VECTOR_ANIMATIONS,
  drawParts,
  evaluateVectorAnimation,
  mapPoseToVectorAnim,
} from './artLabVectorCharacter.ts';
import { createInitialRig, updatePreviewRig } from './rig.ts';
import type { PoseName } from './types.ts';
import {
  STYLE_LAB_SCENARIOS,
  VFX_STYLE_REGISTRY,
  VfxStyleLabDirector,
  type StyleLabTuning,
} from './vfx/vfxStyleLab.ts';
import {
  ARENA_25D_ACES,
  ARENA_25D_PRESETS,
  ARENA_25D_THEMES,
  Arena25dDirector,
  DEFAULT_ARENA_25D_LAYERS,
  DEFAULT_LOD_INSPECTOR_CONFIG,
} from './vfx/arena25dShowcase.ts';
import {
  MANHWA_CHARACTER_ROSTER,
  MANHWA_POSE_META,
  computeVelocityDeformation,
  createManhwaSpringState,
  drawManhwaCharacter,
  stepManhwaSpring,
} from './vfx/manhwaCharacterRenderer.ts';

function createMockCtx(): {
  ctx: CanvasRenderingContext2D;
  shadowBlurTouched: () => boolean;
  getStrokeCount: () => number;
  resetStrokeCount: () => void;
  getTransformCalls: () => number;
} {
  let touchedShadowBlur = false;
  let strokeCount = 0;
  let transformCalls = 0;
  const noop = () => {};
  const grad = { addColorStop: noop };
  const raw: Record<string, unknown> = {
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    transform: () => {
      transformCalls++;
    },
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: () => {
      strokeCount++;
    },
    clip: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  };
  Object.defineProperty(raw, 'shadowBlur', {
    get: () => 0,
    set: (v: number) => {
      if (v > 0) touchedShadowBlur = true;
    },
  });
  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    shadowBlurTouched: () => touchedShadowBlur,
    getStrokeCount: () => strokeCount,
    resetStrokeCount: () => {
      strokeCount = 0;
    },
    getTransformCalls: () => transformCalls,
  };
}

test('VFX Style Lab registry includes Baseline, Arena 2.5D Cinematic, and all 9 art styles across 12 scenarios', () => {
  const ids = VFX_STYLE_REGISTRY.map((s) => s.id);
  assert.deepEqual(ids, [
    'baseline',
    'arena_25d_cinematic',
    'sports_kinetic',
    'cel_hybrid',
    'cyber_vector',
    'gouache_paint',
    'manga_ink',
    'anime_sakuga',
    'paper_sticker',
    'sumi_e_ink',
    'comic_pop',
  ]);
  assert.equal(STYLE_LAB_SCENARIOS.length, 12);
});

test('VfxStyleLabDirector steps and renders all 11 styles x 12 scenarios without errors or shadowBlur', () => {
  const ch = ALL_CHARACTERS.find((c) => c.id === 'nishikawa') ?? ALL_CHARACTERS[0];
  const director = new VfxStyleLabDirector();
  const tuning: StyleLabTuning = {
    scale: 1.0,
    density: 1.0,
    lineWeight: 1.0,
    paletteMode: 'style_native',
  };
  const { ctx, shadowBlurTouched } = createMockCtx();

  for (const style of VFX_STYLE_REGISTRY) {
    for (const scenario of STYLE_LAB_SCENARIOS) {
      director.configure(style.id, scenario.id, ch.id);
      let lastFrame = director.step(ch, 1 / 60, true);
      for (let f = 0; f < 45; f++) {
        lastFrame = director.step(ch, 1 / 60, true);
        if (!style.isBaseline) {
          director.drawStyleBack(ctx, ch, lastFrame, tuning, true);
          director.drawStyleFront(ctx, ch, lastFrame, tuning, true);
          director.drawStyleScreenOverlay(ctx, 960, 540, ch, lastFrame, tuning, true);
        }
      }
      assert.equal(director.getFrameIndex(), 46);
      assert.ok(Number.isFinite(lastFrame.worldX) && Number.isFinite(lastFrame.worldY));
    }
  }
  assert.equal(shadowBlurTouched(), false, 'Style Lab must never use ctx.shadowBlur');
});

test('Art Lab renders all 7 character styles for Nishikawa and Akira across match poses without shadowBlur', () => {
  assert.equal(ART_LAB_STYLES.length, 7);
  const subjects: ArtLabSubjectId[] = ['nishikawa', 'akira'];
  const poses: PoseName[] = ['idle', 'jump', 'spike_swing', 'block', 'dive'];
  const { ctx, shadowBlurTouched } = createMockCtx();

  for (const subjectId of subjects) {
    const ch = ALL_CHARACTERS.find((c) => c.id === subjectId);
    assert.ok(ch, `Expected benchmark character ${subjectId}`);
    const rig = createInitialRig(0);
    for (const pose of poses) {
      updatePreviewRig(rig, pose, 1 / 60, 1.2, 180, 0, 0, 'determined');
      for (const style of ART_LAB_STYLES) {
        drawArtLabCharacter(ctx, style.id, subjectId, rig, rig.blendPose, ch, {
          x: 640,
          y: 604,
          facing: 1,
        });
      }
    }
  }
  assert.equal(shadowBlurTouched(), false, 'Art Lab must never use ctx.shadowBlur');
});

test('VfxStudioCatalogDirector covers Character VFX, all 12 Combat VFX, and 28 Materials', () => {
  const ch = ALL_CHARACTERS.find((c) => c.id === 'nc_nhan') ?? ALL_CHARACTERS[0];
  const director = new VfxStudioCatalogDirector();
  const { ctx, shadowBlurTouched } = createMockCtx();

  // 1. Character VFX (all 4 modes)
  for (const mode of ['aura', 'vfx_skill', 'smear', 'trail'] as const) {
    director.setSelection(
      { group: 'character', charMode: mode, combatId: 'spike_perfect', materialId: 'thunder_sovereign' },
      ch.id
    );
    for (let f = 0; f < 30; f++) {
      director.step(ch, 1 / 60, true);
    }
    assert.equal(director.getFrameIndex(), 30);
  }

  // 2. All 12 Combat & Court VFX catalog entries
  assert.equal(COMBAT_VFX_CATALOG.length, 12);
  for (const entry of COMBAT_VFX_CATALOG) {
    director.setSelection(
      { group: 'combat', charMode: 'vfx_skill', combatId: entry.id, materialId: 'thunder_sovereign' },
      ch.id
    );
    for (let f = 0; f < 36; f++) {
      director.step(ch, 1 / 60, true);
    }
    assert.equal(director.getFrameIndex(), 36);
    director.drawScreenOverlays(ctx, true);
  }

  // 3. Representative materials from all 4 groups (28 total in catalog)
  assert.equal(ALL_VFX_MATERIAL_LIST.length, 28);
  const sampleMaterials = ['mono_white', 'grad_crimson', 'lightning_arc', 'crimson_eclipse'] as const;
  for (const matId of sampleMaterials) {
    director.setSelection(
      { group: 'material', charMode: 'vfx_skill', combatId: 'spike_perfect', materialId: matId },
      ch.id
    );
    let frame = director.step(ch, 1 / 60, true);
    for (let f = 0; f < 40; f++) {
      frame = director.step(ch, 1 / 60, true);
    }
    director.drawMaterialAuraBack(ctx, ch, frame);
    director.drawMaterialAuraFront(ctx, ch, frame);
    assert.equal(director.getFrameIndex(), 41);
  }

  // 4. Character material metadata lookup works for every roster character
  for (const rosterChar of ALL_CHARACTERS) {
    const meta = getCharacterMaterialMeta(rosterChar);
    assert.ok(meta.material.id.length > 0);
  }

  // 5. Stage transform 1:1 math & backdrop/calibration rendering
  const t1to1 = computeStudioStageTransform(960, 540, 1.5, true);
  assert.ok(Math.abs(t1to1.scale - 540 / CONFIG.canvas.height) < 1e-6);
  for (const bd of STUDIO_BACKDROPS) {
    drawStudioBackdrop(ctx, bd.id, t1to1);
    drawScaleCalibrationOverlay(ctx, t1to1, ch.heightScale, bd.id);
  }

  assert.equal(shadowBlurTouched(), false, 'VFX Studio stage must never use ctx.shadowBlur');
});

test('Arena25dDirector steps and renders all 3 arenas x 3 aces x 4 presets with all 8 layers and zero shadowBlur', () => {
  assert.equal(ARENA_25D_THEMES.length, 3);
  assert.equal(ARENA_25D_ACES.length, 3);
  assert.equal(ARENA_25D_PRESETS.length, 4);

  const director = new Arena25dDirector();
  const { ctx, shadowBlurTouched } = createMockCtx();

  for (const theme of ARENA_25D_THEMES) {
    for (const ace of ARENA_25D_ACES) {
      for (const preset of ARENA_25D_PRESETS) {
        director.configure(theme.id, ace.id, preset.id, DEFAULT_ARENA_25D_LAYERS);
        director.reset();
        let sawImpactOrCutIn = false;
        // Step across full action cycle at 60Hz (sample rendering across key phases)
        for (let f = 0; f < 160; f++) {
          const tel = director.step(1 / 60, true);
          assert.ok(Number.isFinite(tel.speedKmh) && tel.speedKmh > 0);
          assert.ok(Number.isFinite(tel.jumpHeightM) && tel.jumpHeightM > 0);
          assert.ok(Number.isFinite(tel.dutchAngleDeg));
          if (tel.isImpactFrame || tel.isCutInActive || tel.isHitStop) {
            sawImpactOrCutIn = true;
          }
          if (f % 8 === 0 || tel.isImpactFrame || tel.isCutInActive) {
            director.render(ctx, 1280, 720);
          }
        }
        assert.equal(sawImpactOrCutIn, true, `Expected Cut-in/Impact/Hit-stop during ${preset.id}`);
      }
    }
  }

  assert.equal(shadowBlurTouched(), false, 'Arena 2.5D review tab must never use ctx.shadowBlur');
});

test('SettingsOverlay strictly gates mobile F3/F4 buttons on hasDebugFeature permission', () => {
  const baseSave = createDefaultSaveData();
  const baseProps = {
    settings: baseSave.settings,
    saveVersion: baseSave.version,
    coins: baseSave.coins,
    gems: baseSave.gems,
    isFullscreen: false,
    fullscreenSupported: true,
    canInstallPwa: false,
    onToggleFullscreen: () => {},
    onInstallPwa: () => {},
    onUpdateSettings: () => {},
    onOpenMobileLayoutEditor: () => {},
    onUploadSave: () => {}, uploadingSave: false, uploadNotice: '',
    onResetSave: () => {},
    onBack: () => {},
  };

  const lockedHtml = renderToStaticMarkup(
    React.createElement(SettingsOverlay, { ...baseProps, hasDebugFeature: false })
  );
  assert.equal(lockedHtml.includes('settings-debug-tools-card'), false);
  assert.equal(lockedHtml.includes('btn-settings-toggle-f3'), false);
  assert.equal(lockedHtml.includes('btn-settings-open-f4'), false);

  const unlockedOffHtml = renderToStaticMarkup(
    React.createElement(SettingsOverlay, {
      ...baseProps,
      hasDebugFeature: true,
      f3DebugEnabled: false,
    })
  );
  assert.equal(unlockedOffHtml.includes('settings-debug-tools-card'), true);
  assert.equal(unlockedOffHtml.includes('btn-settings-toggle-f3'), true);
  assert.equal(unlockedOffHtml.includes('btn-settings-open-f4'), true);
  assert.equal(unlockedOffHtml.includes('Bật F3 Debug'), true);

  const unlockedOnHtml = renderToStaticMarkup(
    React.createElement(SettingsOverlay, {
      ...baseProps,
      hasDebugFeature: true,
      f3DebugEnabled: true,
    })
  );
  assert.equal(unlockedOnHtml.includes('F3 Debug: Đang bật'), true);
});

test('Manhwa Character Engine renders all 6 JSON athletes x 2 LOD modes x 7 poses with thin outlines and zero shadowBlur', () => {
  assert.equal(MANHWA_CHARACTER_ROSTER.length, 6);
  assert.equal(MANHWA_POSE_META.length, 7);

  const expectedIds = ['nishikawa', 'akira', 'celeste', 'ren', 'kuro', 'daiki'];
  assert.deepEqual(
    MANHWA_CHARACTER_ROSTER.map((c) => c.id),
    expectedIds
  );

  const { ctx, shadowBlurTouched, getStrokeCount, resetStrokeCount, getTransformCalls } = createMockCtx();
  resetStrokeCount();

  for (const spec of MANHWA_CHARACTER_ROSTER) {
    assert.ok(spec.proportions.totalHeightH >= 7.2 && spec.proportions.totalHeightH <= 7.5);
    assert.ok(spec.proportions.legRatio >= 0.5 && spec.proportions.legRatio <= 0.55);
    assert.ok(spec.proportions.shoulderWidthH >= 2.0);
    assert.ok(spec.proportions.waistWidthH <= 1.15);
    assert.ok(spec.hair.primarySpikes.length >= 5);
    assert.ok(spec.hair.secondaryStrands.length >= 2);
    assert.ok(spec.palette.kneePadBase.length > 0 && spec.palette.shoeUpper.length > 0);
    assert.ok(spec.palette.jerseyNumberColor.length > 0);

    const spring = createManhwaSpringState();
    stepManhwaSpring(spring, spec, 920, -1100, 1 / 60);
    assert.ok(Number.isFinite(spring.hairAngle) && spring.hairAngle !== 0);

    for (const mode of ['GAMEPLAY', 'PORTRAIT'] as const) {
      for (const pose of MANHWA_POSE_META) {
        drawManhwaCharacter(ctx, spec, {
          x: 640,
          y: 590,
          scale: 2.0,
          facing: 1,
          mode,
          pose: pose.id,
          vx: 840,
          vy: -980,
          clockSec: 0.42,
          eyeTrail: mode === 'GAMEPLAY' ? 0 : 0.95,
          chromaticEnabled: true,
          showProportionOverlay: mode === 'PORTRAIT',
          springState: spring,
        });
      }
    }
  }

  const deform = computeVelocityDeformation(950, -1200, 1);
  assert.ok(deform.stretch > 0 && deform.stretch <= 0.065);
  assert.ok(deform.skewX < 0);
  assert.ok(getStrokeCount() > 0, 'Smooth cel character renderer draws subtle thin perimeter outlines and stripes/laces');
  assert.equal(shadowBlurTouched(), false, 'Character renderer must never use ctx.shadowBlur');
  assert.ok(getTransformCalls() >= 84, 'Velocity deformation ctx.transform must run for every rendered character');
});

test('Arena25dDirector also runs lod_lab stage mode across all 6 roster players without errors or shadowBlur', () => {
  const director = new Arena25dDirector();
  const { ctx, shadowBlurTouched } = createMockCtx();

  director.setStageMode('lod_lab');
  for (const spec of MANHWA_CHARACTER_ROSTER) {
    director.configureInspector({
      ...DEFAULT_LOD_INSPECTOR_CONFIG,
      charId: spec.id,
      lodMode: 'GAMEPLAY',
      autoOscillateVelocity: true,
    });
    for (let f = 0; f < 10; f++) {
      const tel = director.step(1 / 60, true);
      assert.ok(tel.phaseLabel.includes('LOD LAB'));
      director.render(ctx, 1280, 720);
    }
    director.configureInspector({
      ...DEFAULT_LOD_INSPECTOR_CONFIG,
      charId: spec.id,
      lodMode: 'PORTRAIT',
      vx: -900,
      vy: 600,
    });
    director.step(1 / 60, true);
    director.render(ctx, 1280, 720);
  }

  assert.equal(shadowBlurTouched(), false, 'LOD Lab mode must never use ctx.shadowBlur');
});

test('Vector Sample Character PARTS rig articulates all 9 animations across all 7 Art Lab styles with zero shadowBlur', () => {
  assert.equal(PARTS.length, 10);
  const partNames = PARTS.map((p) => p.name);
  assert.ok(partNames.includes('head'));
  assert.ok(partNames.includes('body'));
  assert.ok(partNames.includes('arm l1 '));
  assert.ok(partNames.includes('leg r1'));
  assert.ok(partNames.includes('leg l2'));

  assert.equal(VECTOR_ANIMATIONS.length, 9);

  const ch = ALL_CHARACTERS.find((c) => c.id === 'akira') ?? ALL_CHARACTERS[0];
  const rig = createInitialRig(0);
  const { ctx, shadowBlurTouched, getStrokeCount, resetStrokeCount } = createMockCtx();
  resetStrokeCount();

  // Direct drawParts helper sanity check
  drawParts(ctx, PARTS, 100, 100, 150);
  assert.equal(getStrokeCount(), 10);

  // Every animation clip evaluates finite joint angles and renders cleanly in all styles
  for (const clip of VECTOR_ANIMATIONS) {
    for (let step = 0; step <= 4; step++) {
      const t = (clip.cycleSec * step) / 4;
      const frame = evaluateVectorAnimation(clip.id, t);
      assert.ok(Number.isFinite(frame.torsoRot) && Number.isFinite(frame.liftNorm));
      assert.ok(frame.liftNorm >= 0 && frame.liftNorm < 0.35);
      assert.ok(frame.phaseLabel.length > 0);
      for (const style of ART_LAB_STYLES) {
        drawArtLabCharacter(ctx, style.id, 'vector_sample', rig, rig.blendPose, ch, {
          x: 640,
          y: 604,
          facing: 1,
          vectorFrame: frame,
          showJointGuides: true,
        });
      }
    }
  }

  // Verify sleeveless torso geometry (no wing sleeves protruding to 0.462 or 0.256)
  const bodyPart = PARTS.find((p) => p.name === 'body');
  assert.ok(bodyPart);
  const bodyXs = bodyPart.d.flatMap((cmd) => {
    const nums = cmd.slice(1).filter((v): v is number => typeof v === 'number');
    return nums.filter((_, idx) => idx % 2 === 0);
  });
  assert.ok(Math.min(...bodyXs) >= 0.285 && Math.max(...bodyXs) <= 0.445);

  // Verify spring hair momentum responds when simulateHairMotion=true and zeroes when false
  const swayActive = evaluateVectorAnimation('clip_spike', 0.35, undefined, true);
  const swayDisabled = evaluateVectorAnimation('clip_spike', 0.35, undefined, false);
  assert.ok(Number.isFinite(swayActive.hairSway) && swayActive.hairSway !== 0);
  assert.equal(swayDisabled.hairSway, 0);

  // Pose-to-clip mapping covers match poses
  assert.equal(mapPoseToVectorAnim('spike_swing'), 'clip_spike');
  assert.equal(mapPoseToVectorAnim('dive'), 'clip_dive');
  assert.equal(mapPoseToVectorAnim('win'), 'clip_win');

  // All 5 Art Lab expressions & blink render cleanly on vector_sample
  for (const expr of ['normal', 'determined', 'effort', 'happy', 'shocked'] as const) {
    rig.expression = expr;
    rig.isBlinking = expr === 'normal';
    const frame = evaluateVectorAnimation('pose_idle', 0.25);
    for (const style of ART_LAB_STYLES) {
      drawArtLabCharacter(ctx, style.id, 'vector_sample', rig, rig.blendPose, ch, {
        x: 640,
        y: 604,
        facing: expr === 'happy' ? -1 : 1,
        vectorFrame: frame,
      });
    }
  }

  assert.equal(shadowBlurTouched(), false, 'Vector sample character must never use ctx.shadowBlur');
});




