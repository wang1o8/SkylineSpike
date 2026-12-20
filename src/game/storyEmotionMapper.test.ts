import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  resolveEmotionVisuals,
  type BaseAction,
  type BaseEmotion,
  type CssMicroAnim,
} from './storyEmotionMapper';

interface ConclusionSpec {
  emotionsUsedByCategory: Record<string, string[]>;
  recommendedBaseSpriteMapping: {
    fallbackEmotion: string;
    baseSprites: Array<{
      baseEmotion: BaseEmotion;
      mapsFrom: string[];
    }>;
  };
  recommendedBaseActions: {
    actions: Array<{
      actionId: BaseAction;
      coversTags: string[];
    }>;
  };
  cssMicroAnimations: {
    effects: Array<{
      effectId: CssMicroAnim;
      triggeredBy: string[];
    }>;
  };
}

const conclusionPath = resolve(process.cwd(), 'public/assets/aistudio/Conclusion_742e4058.json');
const conclusionSpec = JSON.parse(readFileSync(conclusionPath, 'utf8')) as ConclusionSpec;

test('maps 100% of recommendedBaseSpriteMapping tags to their exact 12 BaseEmotions', () => {
  assert.equal(conclusionSpec.recommendedBaseSpriteMapping.baseSprites.length, 12);
  for (const entry of conclusionSpec.recommendedBaseSpriteMapping.baseSprites) {
    for (const tag of entry.mapsFrom) {
      const result = resolveEmotionVisuals(tag);
      assert.equal(
        result.baseEmotion,
        entry.baseEmotion,
        `Expected tag "${tag}" to resolve to baseEmotion "${entry.baseEmotion}", got "${result.baseEmotion}"`
      );
    }
  }
});

test('maps 100% of recommendedBaseActions tags to their exact 8 BaseActions', () => {
  assert.equal(conclusionSpec.recommendedBaseActions.actions.length, 8);
  for (const action of conclusionSpec.recommendedBaseActions.actions) {
    for (const tag of action.coversTags) {
      const result = resolveEmotionVisuals(tag);
      assert.equal(
        result.baseAction,
        action.actionId,
        `Expected tag "${tag}" to resolve to baseAction "${action.actionId}", got "${result.baseAction}"`
      );
    }
  }
});

test('maps 100% of cssMicroAnimations triggeredBy tags to their exact 5 CssMicroAnims', () => {
  assert.equal(conclusionSpec.cssMicroAnimations.effects.length, 5);
  for (const eff of conclusionSpec.cssMicroAnimations.effects) {
    for (const tag of eff.triggeredBy) {
      const result = resolveEmotionVisuals(tag);
      assert.equal(
        result.microAnim,
        eff.effectId,
        `Expected tag "${tag}" to resolve to microAnim "${eff.effectId}", got "${result.microAnim}"`
      );
    }
  }
});

test('covers every single emotion tag listed in emotionsUsedByCategory without falling back unexpectedly', () => {
  const spriteExplicitlyMapped = new Set(
    conclusionSpec.recommendedBaseSpriteMapping.baseSprites.flatMap((s) => s.mapsFrom)
  );
  for (const tags of Object.values(conclusionSpec.emotionsUsedByCategory)) {
    for (const tag of tags) {
      assert.ok(
        spriteExplicitlyMapped.has(tag),
        `Tag "${tag}" from emotionsUsedByCategory should exist in recommendedBaseSpriteMapping`
      );
      const visuals = resolveEmotionVisuals(tag);
      assert.ok(visuals.baseEmotion.length > 0);
      assert.ok(visuals.baseAction.length > 0);
    }
  }
});

test('handles unknown, empty, undefined, and mixed-case emotion tags with safe fallback', () => {
  assert.deepEqual(resolveEmotionVisuals(undefined), {
    baseEmotion: 'neutral',
    baseAction: 'idle',
    microAnim: null,
  });
  assert.deepEqual(resolveEmotionVisuals('   '), {
    baseEmotion: 'neutral',
    baseAction: 'idle',
    microAnim: null,
  });
  assert.deepEqual(resolveEmotionVisuals('brand_new_unknown_tag'), {
    baseEmotion: 'neutral',
    baseAction: 'idle',
    microAnim: null,
  });
  assert.deepEqual(resolveEmotionVisuals('  SHOCKED  '), {
    baseEmotion: 'surprised',
    baseAction: 'idle',
    microAnim: 'anim_shock_jump',
  });
  assert.deepEqual(resolveEmotionVisuals('determined'), {
    baseEmotion: 'determined',
    baseAction: 'ready_stance',
    microAnim: 'anim_step_in',
  });
});
