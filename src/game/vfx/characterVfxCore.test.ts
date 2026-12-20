import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_CHARACTERS } from '../characters.ts';
import { CONFIG } from '../config.ts';
import { auditVfxRegistry } from '../skillVfx.ts';
import { createInitialRig } from '../rig.ts';
import { drawSoftImpactFrame } from './baseVfxSoftColor.ts';
import {
  drawBaseSpeedRibbon,
  drawBoard01RankAuraBack,
  drawBoard01RankAuraFront,
  drawBoard03ElementalImpact,
  drawBoard03ElementalTrail,
  drawCelParticle,
  drawSignatureBallTrail,
  getElementDefaultPalette,
} from './characterVfxCore.ts';
import {
  ALL_27_IMPACT_IDS,
  drawBespokeCharacterImpact,
  drawBespokeCharacterTrail,
  resolveBespokeImpactRadius,
} from './characterVfxRecipes.ts';
import {
  hitTestCharacterVfxBoardSheet,
  renderBoard01AuraSheet,
  renderBoard02TrailsSheet,
  renderBoard03ElementsSheet,
  renderBoard04To06RecipeSheet,
  renderBoard07ExclusiveSheet,
} from './characterVfxDemo.ts';
import {
  BOARD07_EXCLUSIVE_STATES,
  renderBoard07StateScene,
} from './exclusiveStoryboards.ts';
import {
  CHARACTER_VFX_SPECS,
  CHARACTER_VFX_SPEC_BY_ID,
  ELEMENT_FAMILY_ORDER,
  PARTICLE_SHAPE_SPECS,
  RANK_AURA_ORDER,
  RANK_AURA_SPECS,
  SIGNATURE_TRAIL_OWNERS,
  SPEED_RIBBON_ORDER,
  resolveSpeedRibbonTier,
} from './characterVfxSpec.ts';

interface MockCanvasAudit {
  ctx: CanvasRenderingContext2D;
  drawOps: number;
  shadowBlurWrites: number[];
  nonFiniteCount: number;
}

function createAuditCanvasContext(): MockCanvasAudit {
  let drawOps = 0;
  let nonFiniteCount = 0;
  const shadowBlurWrites: number[] = [];

  const checkArgs = (args: unknown[]) => {
    for (const a of args) {
      if (typeof a === 'number' && !Number.isFinite(a)) {
        nonFiniteCount += 1;
      }
    }
  };

  const gradientStub = {
    addColorStop: () => undefined,
  };

  let _shadowBlur = 0;
  const raw: Record<string, unknown> = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    get shadowBlur() {
      return _shadowBlur;
    },
    set shadowBlur(v: number) {
      _shadowBlur = v;
      if (v !== 0) shadowBlurWrites.push(v);
    },
    save: () => undefined,
    restore: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    clip: () => undefined,
    setLineDash: () => undefined,
    createLinearGradient: (...args: unknown[]) => {
      checkArgs(args);
      return gradientStub;
    },
    createRadialGradient: (...args: unknown[]) => {
      checkArgs(args);
      return gradientStub;
    },
    translate: (...args: unknown[]) => checkArgs(args),
    rotate: (...args: unknown[]) => checkArgs(args),
    scale: (...args: unknown[]) => checkArgs(args),
    moveTo: (...args: unknown[]) => checkArgs(args),
    lineTo: (...args: unknown[]) => checkArgs(args),
    quadraticCurveTo: (...args: unknown[]) => checkArgs(args),
    bezierCurveTo: (...args: unknown[]) => checkArgs(args),
    arc: (...args: unknown[]) => checkArgs(args),
    ellipse: (...args: unknown[]) => checkArgs(args),
    rect: (...args: unknown[]) => checkArgs(args),
    roundRect: (...args: unknown[]) => checkArgs(args),
    fill: () => {
      drawOps += 1;
    },
    stroke: () => {
      drawOps += 1;
    },
    fillRect: (...args: unknown[]) => {
      checkArgs(args);
      drawOps += 1;
    },
    strokeRect: (...args: unknown[]) => {
      checkArgs(args);
      drawOps += 1;
    },
    fillText: (_txt: string, ...args: unknown[]) => {
      checkArgs(args);
      drawOps += 1;
    },
    strokeText: (_txt: string, ...args: unknown[]) => {
      checkArgs(args);
      drawOps += 1;
    },
  };

  return {
    ctx: raw as unknown as CanvasRenderingContext2D,
    get drawOps() {
      return drawOps;
    },
    shadowBlurWrites,
    get nonFiniteCount() {
      return nonFiniteCount;
    },
  };
}

test('27-character VFX SSOT is complete, synced with character-vfx-spec.json, and passes auditVfxRegistry', () => {
  assert.equal(CHARACTER_VFX_SPECS.length, 27);
  assert.equal(ALL_CHARACTERS.length, 27);

  // Verify key element re-alignments from character-vfx-spec.json
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.sora.element, 'ice');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.kaya.element, 'lightning');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.kuroe.element, 'lightning');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.cn_nghiem.element, 'lightning');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.aoi.element, 'star');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.tsubaki.element, 'star');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.nc_nhan.element, 'star');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.mio.element, 'wind');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.shiori.element, 'wind');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.hinata.element, 'fire');
  assert.equal(CHARACTER_VFX_SPEC_BY_ID.toma.element, 'iron');

  // Verify every playable character in ALL_CHARACTERS exists in CHARACTER_VFX_SPEC_BY_ID
  for (const c of ALL_CHARACTERS) {
    const spec = CHARACTER_VFX_SPEC_BY_ID[c.id];
    assert.ok(spec, `Missing CharacterVfxSpec entry for ${c.id}`);
    assert.equal(spec.rank, c.rarity ?? 'C', `Rank mismatch for ${c.id}`);
  }

  // Verify live VFX audit registry passes with zero errors
  const externalRanks = Object.fromEntries(
    ALL_CHARACTERS.map((c) => [c.id, c.rarity ?? 'C'])
  );
  const report = auditVfxRegistry(externalRanks);
  assert.equal(report.ok, true, `auditVfxRegistry failed: ${report.errors.join('; ')}`);
  assert.equal(report.errors.length, 0);
});

test('Board 01 Aura Rank rules & Speed Ribbon thresholds match spec and CONFIG', () => {
  assert.equal(RANK_AURA_SPECS.C.motes, 0);
  assert.equal(RANK_AURA_SPECS.C.monochromeOnly, true);
  assert.equal(RANK_AURA_SPECS.B.motes, 2);
  assert.equal(RANK_AURA_SPECS.B.twoToneHardBand, true);
  assert.equal(RANK_AURA_SPECS.A.motes, 4);
  assert.equal(RANK_AURA_SPECS.S.motes, 6);
  assert.equal(RANK_AURA_SPECS['S+'].motes, 8);
  assert.equal(RANK_AURA_SPECS.SS.motes, 8);
  assert.equal(RANK_AURA_SPECS.SS.shoulderEchoCount, 2);

  const cfg = CONFIG.vfx.speedRibbons;
  assert.equal(resolveSpeedRibbonTier(cfg.medSpeedPx - 50), 'low');
  assert.equal(resolveSpeedRibbonTier(cfg.medSpeedPx + 10), 'med');
  assert.equal(resolveSpeedRibbonTier(cfg.fastSpeedPx + 10), 'fast');
  assert.equal(resolveSpeedRibbonTier(cfg.peakSpeedPx + 10), 'peak');
});

test('Boards 01-03 primitives render with zero shadowBlur and finite geometry', () => {
  const audit = createAuditCanvasContext();
  const xs = new Float32Array(20);
  const ys = new Float32Array(20);
  for (let i = 0; i < 20; i++) {
    xs[i] = 100 + i * 24;
    ys[i] = 280 - Math.sin((i / 19) * Math.PI) * 70;
  }

  // Board 01: All 6 Aura ranks (back + front)
  for (const rank of RANK_AURA_ORDER) {
    const s = RANK_AURA_SPECS[rank];
    const params = {
      x: 320,
      y: 260,
      groundY: 420,
      height: 220,
      facing: 1 as const,
      rank,
      primaryColor: s.showcasePalette[0],
      secondaryColor: s.showcasePalette[1],
      coreColor: s.showcasePalette[2],
      deepColor: s.deepColor,
      moteType: 'diamond' as const,
      poseTime: 0.42,
      intensity: 1,
      seed: 19,
      quality: 'high' as const,
    };
    drawBoard01RankAuraBack(audit.ctx, params);
    drawBoard01RankAuraFront(audit.ctx, params);
  }

  // Board 02: All 4 Speed Ribbons (straight + curved) & all 8 Signature Trails
  for (const tier of SPEED_RIBBON_ORDER) {
    drawBaseSpeedRibbon(audit.ctx, xs, ys, 20, tier, false, 18);
    drawBaseSpeedRibbon(audit.ctx, xs, ys, 20, tier, true, 18);
  }
  for (const owner of SIGNATURE_TRAIL_OWNERS) {
    drawSignatureBallTrail(audit.ctx, owner, xs, ys, 20, 0.5, 18, 1.0);
  }

  // Board 03: All 5 Elements + Iron (trail + impact) & all 10 Particles x 3 variants
  for (const elem of [...ELEMENT_FAMILY_ORDER, 'iron' as const]) {
    const pal =
      elem === 'iron'
        ? { primary: '#E2E4E0', secondary: '#B8BCBC', core: '#FFFFFF', deep: '#4E5255' }
        : getElementDefaultPalette(elem);
    drawBoard03ElementalTrail(
      audit.ctx,
      elem,
      xs,
      ys,
      20,
      'S',
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      0.5,
      18
    );
    drawBoard03ElementalImpact(
      audit.ctx,
      elem,
      240,
      360,
      46,
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      0.95,
      7
    );
  }
  for (const p of PARTICLE_SHAPE_SPECS) {
    for (const v of [0, 1, 2] as const) {
      drawCelParticle(
        audit.ctx,
        p.type,
        42,
        p.primaryColor,
        p.secondaryColor,
        p.deepColor,
        0.95,
        v
      );
    }
  }

  assert.equal(audit.shadowBlurWrites.length, 0, 'Expected zero ctx.shadowBlur usage');
  assert.equal(audit.nonFiniteCount, 0, 'Expected zero NaN/Infinity canvas coordinates');
  assert.ok(audit.drawOps > 250, `Expected substantial vector draw calls, got ${audit.drawOps}`);
});

test('All 7 Contact Sheet renderers and hit-testing run cleanly with zero shadowBlur', () => {
  const audit = createAuditCanvasContext();
  const baseChar = ALL_CHARACTERS[0];

  renderBoard01AuraSheet(audit.ctx, 1500, 980, baseChar, 'S+', null, 0.4);
  renderBoard02TrailsSheet(audit.ctx, 1320, 1320, 'sig_sora', 0.5);
  renderBoard03ElementsSheet(audit.ctx, 1500, 980, 'elem_ice', 0.5);
  renderBoard04To06RecipeSheet(audit.ctx, 1380, 1260, 0, '04 / CHARACTER RECIPES 01-09', 'mei', 0.5);
  renderBoard04To06RecipeSheet(audit.ctx, 1380, 1260, 9, '05 / CHARACTER RECIPES 10-18', 'rin', 0.5);
  renderBoard04To06RecipeSheet(audit.ctx, 1380, 1260, 18, '06 / CHARACTER RECIPES 19-27', 'sora', 0.5);
  renderBoard07ExclusiveSheet(audit.ctx, 1440, 1920, 'nishikawa_energize', 0.5);

  assert.equal(hitTestCharacterVfxBoardSheet('board01', 0.15, 0.25), 'C');
  assert.equal(hitTestCharacterVfxBoardSheet('board01', 0.85, 0.78), 'SS');
  assert.equal(hitTestCharacterVfxBoardSheet('board02', 0.12, 0.14), 'spike_low');
  assert.equal(hitTestCharacterVfxBoardSheet('board02', 0.62, 0.84), 'sig_sora');
  assert.equal(hitTestCharacterVfxBoardSheet('board03', 0.1, 0.2), 'elem_lightning');
  assert.equal(hitTestCharacterVfxBoardSheet('board03', 0.9, 0.88), 'part_prism');
  assert.equal(hitTestCharacterVfxBoardSheet('board07', 0.12, 0.1), 'nishikawa_energize');
  assert.equal(hitTestCharacterVfxBoardSheet('board07', 0.88, 0.94), 'cn_nghiem_prism_glitch');

  assert.equal(audit.shadowBlurWrites.length, 0, 'Contact sheets must never use ctx.shadowBlur');
  assert.equal(audit.nonFiniteCount, 0, 'Contact sheets must emit finite coordinates only');
});

test('Boards 04-06: All 27 bespoke impacts and character trails render cleanly with zero shadowBlur', () => {
  const audit = createAuditCanvasContext();
  assert.equal(ALL_27_IMPACT_IDS.length, 27);

  const xs = new Float32Array(20);
  const ys = new Float32Array(20);
  for (let i = 0; i < 20; i++) {
    xs[i] = 120 + i * 22;
    ys[i] = 300 - Math.sin((i / 19) * Math.PI) * 54;
  }

  const seenImpacts = new Set<string>();
  for (const spec of CHARACTER_VFX_SPECS) {
    assert.ok(
      ALL_27_IMPACT_IDS.includes(spec.impactId as (typeof ALL_27_IMPACT_IDS)[number]),
      `Unrecognized impactId "${spec.impactId}" for ${spec.id}`
    );
    seenImpacts.add(spec.impactId);

    const r = resolveBespokeImpactRadius(spec.id, 46);
    assert.ok(r > 20 && Number.isFinite(r), `Invalid radius for ${spec.id}`);
    drawBespokeCharacterImpact(audit.ctx, spec.impactId, 320, 260, r, spec, 0.96, 0.15, spec.index * 7);
    drawBespokeCharacterTrail(audit.ctx, spec.id, xs, ys, 20, 0.45, 18, 1.0);
  }

  assert.equal(seenImpacts.size, 27, 'All 27 characters must map 1:1 to 27 distinct impact IDs');
  assert.equal(audit.shadowBlurWrites.length, 0, 'Bespoke impacts/trails must never use shadowBlur');
  assert.equal(audit.nonFiniteCount, 0, 'Bespoke impacts/trails must emit finite geometry');
});

test('Board 07: All 24 Exclusive Storyboard states and both SS Impact Frames render cleanly with zero shadowBlur', () => {
  const audit = createAuditCanvasContext();
  assert.equal(BOARD07_EXCLUSIVE_STATES.length, 24);
  assert.equal(CONFIG.vfx.exclusiveOverlays.ssImpactFrameCount, 4);

  const rig = createInitialRig();
  for (const st of BOARD07_EXCLUSIVE_STATES) {
    const charData = ALL_CHARACTERS.find((c) => c.id === st.ownerId) ?? ALL_CHARACTERS[0];
    renderBoard07StateScene(audit.ctx, st.id, 0, 0, 340, 280, 235, 0.45, 0.55, charData, rig);
  }

  // Explicitly exercise both SS Impact Frames at full 1280x720 stage resolution
  drawSoftImpactFrame(audit.ctx, 1280, 720, 'crimson_invert', 940, 220, true);
  drawSoftImpactFrame(audit.ctx, 1280, 720, 'prism_glitch', 960, 210, false);

  assert.equal(audit.shadowBlurWrites.length, 0, 'Board 07 states & SS Impact Frames must never use shadowBlur');
  assert.equal(audit.nonFiniteCount, 0, 'Board 07 states & SS Impact Frames must emit finite geometry');
});
