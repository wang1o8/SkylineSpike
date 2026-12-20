import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ADDITIVE_MASK_KEYS,
  ADDITIVE_TINT_CACHE_MAX,
  bakeAdditiveGrayscaleMask,
  clearAdditiveVfxAtlas,
  getAdditiveTintedSprite,
  getAdditiveVfxAtlasStats,
  quantizeTintHex,
} from './additiveVfxAtlas';
import {
  AdditiveMultiEmitterSystem,
  bezierImpactBurst,
  easeOutExpo,
  evaluateAdditiveAlpha,
  makeElementalPalette,
  sampleThreeColorRamp,
} from './additiveMultiEmitter';
import { ImpactPostFxController } from './impactPostFx';
import { EffectsManager } from '../effects';
import { createDefaultSaveData } from '../progression';
import {
  equipVfxPackInSave,
  getShopItemLimitStatus,
  purchaseClubShopItemInSave,
} from '../clubHub';

function createMockCtx() {
  let shadowBlurSetCount = 0;
  const calls: Array<{ name: string; args: unknown[] }> = [];
  const noopGrad = {
    addColorStop: (offset: number, color: string) => {
      assert.ok(Number.isFinite(offset) && offset >= 0 && offset <= 1);
      assert.equal(typeof color, 'string');
    },
  };
  const checkFinite = (name: string, args: unknown[]) => {
    for (const arg of args) {
      if (typeof arg === 'number') {
        assert.ok(Number.isFinite(arg), `Non-finite numeric arg in ${name}: ${arg}`);
      }
    }
  };
  const state: Record<string, unknown> = {
    fillStyle: '#fff',
    strokeStyle: '#fff',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
  };
  const ctx: Record<string, unknown> = {
    get shadowBlur() {
      return 0;
    },
    set shadowBlur(v: number) {
      if (v > 0) shadowBlurSetCount++;
    },
    createLinearGradient: (...args: number[]) => {
      checkFinite('createLinearGradient', args);
      return noopGrad;
    },
    createRadialGradient: (...args: number[]) => {
      checkFinite('createRadialGradient', args);
      return noopGrad;
    },
  };
  const methods = [
    'save',
    'restore',
    'translate',
    'scale',
    'rotate',
    'beginPath',
    'closePath',
    'moveTo',
    'lineTo',
    'quadraticCurveTo',
    'arc',
    'ellipse',
    'rect',
    'roundRect',
    'fill',
    'stroke',
    'fillRect',
    'clearRect',
    'drawImage',
  ];
  for (const m of methods) {
    ctx[m] = (...args: unknown[]) => {
      checkFinite(m, args);
      calls.push({ name: m, args });
    };
  }
  const proxy = new Proxy(ctx, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      return state[prop as string];
    },
    set(target, prop, value) {
      if (prop === 'shadowBlur') {
        target.shadowBlur = value;
        return true;
      }
      state[prop as string] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx: proxy, calls, getShadowBlurCount: () => shadowBlurSetCount };
}

test('all 14 procedural grayscale VFX masks bake cleanly with zero shadowBlur and finite geometry', () => {
  assert.equal(ALL_ADDITIVE_MASK_KEYS.length, 14);
  for (const maskKey of ALL_ADDITIVE_MASK_KEYS) {
    const mock = createMockCtx();
    bakeAdditiveGrayscaleMask(mock.ctx, maskKey, 128);
    assert.equal(mock.getShadowBlurCount(), 0, `${maskKey} used ctx.shadowBlur`);
    assert.ok(mock.calls.length > 0, `${maskKey} drew no primitives`);
  }
});

test('additive VFX tint cache enforces LRU cap and quantizes colors deterministically', () => {
  clearAdditiveVfxAtlas();
  assert.equal(quantizeTintHex('#ffffff'), '#ffffff');
  assert.equal(quantizeTintHex('#000000'), '#000000');

  for (let i = 0; i < ADDITIVE_TINT_CACHE_MAX + 24; i++) {
    const hex = `#${((i * 17) % 256).toString(16).padStart(2, '0')}${((i * 37) % 256)
      .toString(16)
      .padStart(2, '0')}${((i * 53) % 256).toString(16).padStart(2, '0')}`;
    getAdditiveTintedSprite(ALL_ADDITIVE_MASK_KEYS[i % ALL_ADDITIVE_MASK_KEYS.length], hex);
  }
  const stats = getAdditiveVfxAtlasStats();
  assert.ok(stats.tintedEntries <= ADDITIVE_TINT_CACHE_MAX);
  assert.equal(stats.tintedEntries, ADDITIVE_TINT_CACHE_MAX);
});

test('animation curves and 3-color ramp behave cleanly across [0, 1]', () => {
  assert.equal(easeOutExpo(0), 0);
  assert.equal(easeOutExpo(1), 1);
  assert.ok(bezierImpactBurst(0.18) > 0.42, 'bezierImpactBurst should expand rapidly in first 3 frames');
  assert.ok(bezierImpactBurst(1) >= 0.999);
  assert.equal(evaluateAdditiveAlpha(0), 0);
  assert.ok(evaluateAdditiveAlpha(0.1) > 0.9);
  assert.equal(evaluateAdditiveAlpha(1), 0);

  const start = sampleThreeColorRamp('#FFFFFF', '#38D9FF', '#1E3A8A', 0);
  const mid = sampleThreeColorRamp('#FFFFFF', '#38D9FF', '#1E3A8A', 0.45);
  const end = sampleThreeColorRamp('#FFFFFF', '#38D9FF', '#1E3A8A', 1);
  assert.equal(start.toLowerCase(), '#ffffff');
  assert.equal(mid.toLowerCase(), '#38d9ff');
  assert.equal(end.toLowerCase(), '#1e3a8a');
});

test('AdditiveMultiEmitterSystem spawns staggered 4-layer spike burst and renders with zero shadowBlur', () => {
  const emitter = new AdditiveMultiEmitterSystem();
  const pal = makeElementalPalette('#38D9FF', '#1E40AF');
  emitter.emitSpikeBurst(640, 320, 1, 0.35, pal, 1.3, 1.0);
  assert.ok(emitter.getActiveCount() >= 14, 'Expected staggered 4-layer particle emission');

  const backMock = createMockCtx();
  const frontMock = createMockCtx();
  emitter.update(0.03);
  emitter.drawLayer(backMock.ctx, 'back');
  emitter.drawLayer(frontMock.ctx, 'front');
  assert.equal(backMock.getShadowBlurCount(), 0);
  assert.equal(frontMock.getShadowBlurCount(), 0);
  assert.ok(frontMock.calls.length > 0);

  // Advance past all lifetimes -> pool cleanly drains to 0
  for (let i = 0; i < 40; i++) emitter.update(0.04);
  assert.equal(emitter.getActiveCount(), 0);
});

test('ImpactPostFxController renders Tier 2 heavy and Tier 3 ultimate impact frames cleanly', () => {
  const fx = new ImpactPostFxController();
  fx.trigger({ tier: 'heavy', x: 640, y: 310, accentColor: '#FFD447' });
  assert.equal(fx.isActive(), true);
  const m1 = createMockCtx();
  assert.equal(fx.draw(m1.ctx, 'high', false), true);
  assert.equal(m1.getShadowBlurCount(), 0);

  fx.trigger({ tier: 'ultimate', x: 640, y: 310, accentColor: '#FF3864', secondaryColor: '#38D9FF' });
  const m2 = createMockCtx();
  assert.equal(fx.draw(m2.ctx, 'high', false), true);
  assert.equal(m2.getShadowBlurCount(), 0);

  // Low quality mode still renders safely without shadowBlur
  const mLow = createMockCtx();
  assert.equal(fx.draw(mLow.ctx, 'low', false), true);
  assert.equal(mLow.getShadowBlurCount(), 0);

  for (let i = 0; i < 15; i++) fx.update(0.03);
  assert.equal(fx.isActive(), false);
});

test('EffectsManager defaults to additive_atlas and toggles cleanly with classic_cel', () => {
  const effects = new EffectsManager();
  assert.equal(effects.getVfxPack(), 'additive_atlas');

  // Tier 1 normal hit -> additive particles active, no impact post-fx flash
  effects.spawnImpactBurst(500, 320, 'NORMAL', false, 0.85, undefined, 1, 0.2);
  assert.ok(effects.getAdditiveActiveCount() > 0);
  assert.equal(effects.isImpactPostFxActive(), false);

  // Tier 2 PERFECT hit -> activates heavy impact post-fx
  effects.spawnImpactBurst(640, 300, 'PERFECT', true, 1.3, '#FFD447', 1, 0.3);
  assert.equal(effects.isImpactPostFxActive(), true);

  // Switching to classic_cel clears additive pool and preserves classic rendering
  effects.setVfxPack('classic_cel');
  assert.equal(effects.getVfxPack(), 'classic_cel');
  assert.equal(effects.getAdditiveActiveCount(), 0);
  assert.equal(effects.isImpactPostFxActive(), false);

  effects.spawnImpactBurst(640, 300, 'PERFECT', true, 1.2, undefined, 1, 0.2);
  assert.equal(effects.getAdditiveActiveCount(), 0, 'classic_cel must not emit additive pool particles');
});

test('Shop allows buying classic_cel VFX pack with coins and swapping back to default additive_atlas', () => {
  let save = createDefaultSaveData();
  assert.equal(save.equippedVfxPackId, 'additive_atlas');
  assert.deepEqual(save.unlockedVfxPacks, ['additive_atlas']);

  // Cannot equip locked classic_cel before purchasing
  const lockedAttempt = equipVfxPackInSave(save, 'classic_cel');
  assert.equal(lockedAttempt.equippedVfxPackId, 'additive_atlas');

  // Purchase classic_cel in Shop -> Cosmetics for 1,000 coins
  save = { ...save, coins: 1500 };
  const buyRes = purchaseClubShopItemInSave(save, 'shop_vfx_classic_cel');
  assert.equal(buyRes.purchased, true);
  assert.equal(buyRes.save.coins, 500);
  assert.ok(buyRes.save.unlockedVfxPacks.includes('classic_cel'));
  assert.equal(buyRes.save.equippedVfxPackId, 'classic_cel');

  const statusAfter = getShopItemLimitStatus(buyRes.save, 'shop_vfx_classic_cel');
  assert.equal(statusAfter.ownedCosmetic, true);
  assert.equal(statusAfter.equippedCosmetic, true);

  // Swap freely back to default additive_atlas
  const backToNew = equipVfxPackInSave(buyRes.save, 'additive_atlas');
  assert.equal(backToNew.equippedVfxPackId, 'additive_atlas');
});
