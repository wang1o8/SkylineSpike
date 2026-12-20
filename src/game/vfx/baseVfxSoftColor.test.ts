import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_CHARACTERS } from '../characters.ts';
import { EffectsManager } from '../effects.ts';
import {
  BASE_VFX_CATALOG,
  BASE_VFX_GROUPS,
  SOFT_COLOR_PALETTE,
  drawSoftCalloutPlate,
  drawSoftGroundDecal,
  drawSoftImpactFrame,
  drawSoftSpeedLines,
} from './baseVfxSoftColor.ts';
import {
  BASE_STAGE_H,
  BASE_STAGE_W,
  evaluateBaseVfxStagePose,
  renderBaseVfx5x5Sheet,
  triggerBaseVfxScenario,
} from './baseVfxDemo.ts';

function createAuditCanvasContext(): {
  ctx: CanvasRenderingContext2D;
  drawCalls: number;
  maxShadowBlur: number;
  nonFiniteArgs: number;
} {
  const tracker = {
    drawCalls: 0,
    maxShadowBlur: 0,
    nonFiniteArgs: 0,
  };
  let shadowBlurVal = 0;

  const checkArgs = (args: unknown[]) => {
    for (const a of args) {
      if (typeof a === 'number' && !Number.isFinite(a)) {
        tracker.nonFiniteArgs += 1;
      }
    }
  };

  const noop = (...args: unknown[]) => {
    checkArgs(args);
  };
  const drawOp = (...args: unknown[]) => {
    checkArgs(args);
    tracker.drawCalls += 1;
  };

  const ctx = {
    get shadowBlur() {
      return shadowBlurVal;
    },
    set shadowBlur(v: number) {
      shadowBlurVal = v;
      if (v > tracker.maxShadowBlur) tracker.maxShadowBlur = v;
    },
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
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    fill: drawOp,
    stroke: drawOp,
    fillRect: drawOp,
    strokeRect: drawOp,
    fillText: drawOp,
    strokeText: drawOp,
    setLineDash: noop,
    measureText: (t: string) => ({ width: t.length * 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  } as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    get drawCalls() {
      return tracker.drawCalls;
    },
    get maxShadowBlur() {
      return tracker.maxShadowBlur;
    },
    get nonFiniteArgs() {
      return tracker.nonFiniteArgs;
    },
  };
}

test('BASE_VFX_CATALOG defines all 25 numbered Soft Color effects cleanly', () => {
  assert.equal(BASE_VFX_CATALOG.length, 25);
  assert.equal(BASE_VFX_GROUPS.length, 5);
  assert.equal(SOFT_COLOR_PALETTE.ink, '#3A2A2A');

  const seenIds = new Set<string>();
  for (let i = 0; i < BASE_VFX_CATALOG.length; i++) {
    const entry = BASE_VFX_CATALOG[i];
    const expectedNum = String(i + 1).padStart(2, '0');
    assert.equal(entry.number, expectedNum);
    assert.ok(!seenIds.has(entry.id), `Duplicate ID: ${entry.id}`);
    seenIds.add(entry.id);
    assert.ok(entry.enTitle.length > 0);
    assert.ok(entry.viTitle.length > 0);
  }
});

test('all 25 Base VFX trigger via EffectsManager and render with zero shadowBlur and finite coords', () => {
  const effects = new EffectsManager();

  for (const entry of BASE_VFX_CATALOG) {
    const audit = createAuditCanvasContext();
    triggerBaseVfxScenario(effects, entry.id);

    const pose = evaluateBaseVfxStagePose(entry.id, 0.2);
    assert.ok(Number.isFinite(pose.ballX) && Number.isFinite(pose.ballY));

    // Step 4 frames at 60Hz and render full VFX stack
    for (let f = 0; f < 4; f++) {
      effects.update(1 / 60);
    }

    effects.drawFloorDecals(audit.ctx);
    effects.drawParticlesBack(audit.ctx);
    effects.drawParticlesFront(audit.ctx);
    effects.drawSpeedLines(audit.ctx);
    effects.drawImpactFrame(audit.ctx);
    effects.drawCallouts(audit.ctx);

    assert.ok(audit.drawCalls > 0, `Expected draw calls for ${entry.id}`);
    assert.equal(audit.maxShadowBlur, 0, `ctx.shadowBlur forbidden for ${entry.id}`);
    assert.equal(audit.nonFiniteArgs, 0, `Non-finite draw coordinate in ${entry.id}`);
  }
});

test('renderBaseVfx5x5Sheet draws all 25 panels with zero shadowBlur and finite coords', () => {
  const audit = createAuditCanvasContext();
  const sampleChar = ALL_CHARACTERS[0];
  renderBaseVfx5x5Sheet(audit.ctx, 1160, 1020, sampleChar, '10_perfect_spike');

  assert.ok(audit.drawCalls > 200, 'Expected rich procedural geometry across 25 panels');
  assert.equal(audit.maxShadowBlur, 0);
  assert.equal(audit.nonFiniteArgs, 0);
});

test('direct Soft Color primitives render cleanly across all variants', () => {
  const audit = createAuditCanvasContext();
  const decals = ['scorch', 'frost_patch', 'wind_swirl', 'crack_ring'] as const;
  for (const d of decals) {
    drawSoftGroundDecal(audit.ctx, d, 56, 18, 0.9, 3, 0.25);
  }
  drawSoftSpeedLines(audit.ctx, BASE_STAGE_W, BASE_STAGE_H, 640, 360, 0.9, 7);
  drawSoftImpactFrame(audit.ctx, BASE_STAGE_W, BASE_STAGE_H, 'bw', 640, 360, true);
  drawSoftImpactFrame(audit.ctx, BASE_STAGE_W, BASE_STAGE_H, 'invert', 640, 360, true);
  drawSoftImpactFrame(audit.ctx, BASE_STAGE_W, BASE_STAGE_H, 'glitch', 640, 360, true);
  drawSoftCalloutPlate(audit.ctx, 'PERFECT!', 640, 260, 1, 1, 'gold', false);
  drawSoftCalloutPlate(audit.ctx, 'ACE!', 640, 260, 1, 1, 'gold', true);

  assert.equal(audit.maxShadowBlur, 0);
  assert.equal(audit.nonFiniteArgs, 0);
});
