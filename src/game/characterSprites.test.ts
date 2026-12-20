import { displayFrame } from './visualMotion';
import {
  ANIMATION_ACTIONS,
  createSampledKeyframePose,
  sampleActionByFrameCursor,
} from './animationKeyframes';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ALL_CHARACTERS } from './characters';
import { CHARACTER_CUTOUT_MAP } from './characterAssets';
import { spritePalette } from './spritePalette';
import { getSprite, loadSprite, drawSpriteHead } from './characterSprites';
import { createInitialRig } from './rig';
import { getArtStyle } from './artStyle';
import { ReplayBuffer } from './presentation';
import { REALISTIC_METRICS, solveStrikeArm } from './realisticRenderer';
import type { PlayerEntity } from './types';

test('All 27 character IDs have a reference and an independent layered atlas', () => {
  const ids = ALL_CHARACTERS.map((d) => d.id).sort();
  assert.equal(ids.length, 27);
  assert.deepEqual(ids, Object.keys(spritePalette).sort());
  assert.deepEqual(ids, Object.keys(CHARACTER_CUTOUT_MAP).sort());
  const art = new Set<string>();
  for (const id of ids) {
    assert.ok(existsSync('public' + CHARACTER_CUTOUT_MAP[id]));
    const svg = readFileSync('public/assets/characters/' + id + '/layers.svg', 'utf8');
    assert.match(svg, /viewBox="0 0 192 64"/);
    for (const x of [32, 80, 112, 144, 176]) assert.ok(svg.includes('translate(' + x + ' 24)'));
    assert.ok(svg.includes('translate(144 56)'), 'Missing court face for '+id);
    assert.doesNotMatch(svg, /NaN|undefined|<script|href=/);
    art.add(svg);
  }
  assert.equal(art.size, 27);
});

test('No storage or image APIs are needed to select anime and render a fallback', async () => {
  assert.equal(getArtStyle(), 'realistic');
  for (const id of ['hana', 'unknown', 'constructor']) {
    assert.equal(await loadSprite(id), undefined);
    assert.equal(getSprite(id), undefined);
  }
});

test('Strike IK reaches the near side of a ball and never stretches the bones', () => {
  const a = REALISTIC_METRICS.upperArmLen,
    b = REALISTIC_METRICS.foreArmLen + 4;
  for (const [x, y] of [
    [30, -30],
    [-12, -40],
    [40, 0],
    [100, -120],
    [0, 0],
  ]) {
    const { rotation: r, bend: k } = solveStrikeArm(x, y);
    const hx = -a * Math.sin(r) - b * Math.sin(r - k),
      hy = a * Math.cos(r) + b * Math.cos(r - k);
    assert.ok(Math.hypot(hx, hy) <= a + b + 1e-6);
    if (Math.hypot(x, y) === 0 || Math.hypot(x, y) > a + b + 9) continue;
    assert.ok(Math.abs(Math.hypot(x - hx, y - hy) - 9) < 1e-5);
  }
});

test('Replay captures motion and strike state independently of later player mutations', () => {
  const buffer = new ReplayBuffer(24, 2);
  const players = ALL_CHARACTERS.slice(0, 2).map((data, i) => ({
    data,
    x: 230,
    y: 320,
    vx: i * 100,
    vy: -50,
    grounded: false,
    facing: 1,
    rig: createInitialRig(),
  })) as PlayerEntity[];
  const rig = players[0].rig;
  rig.currentPose = 'spike_swing';
  rig.poseTime = 0.116;
  rig.strikeTarget = { x: 260, y: 200, remaining: 0.09 };
  for (let i = 0; i < 20; i++) buffer.record(260, 200, 0, true, 0, 0, players);
  rig.strikeTarget.x = 0;
  rig.currentPose = 'idle';
  assert.ok(buffer.startPlayback(20, 1, 'test', 260, 200));
  const [first, second] = buffer.getCurrentFrame()!.players;
  assert.equal(first.currentPose, 'spike_swing');
  assert.equal(first.poseTime, 0.116);
  assert.equal(first.strikeTarget.x, 260);
  assert.equal(second.vx, 100);
  assert.equal(second.strikeTarget.remaining, 0);
});

test('All 18 visual tracks preserve the authored simulation pose and contact keys', () => {
  const frame = createSampledKeyframePose();
  for (const act of ANIMATION_ACTIONS) {
    for (let i = 0; i <= 20; i++) {
      sampleActionByFrameCursor(act.id, i / 4, 'smooth_snap', frame);
      const previous = { ...frame };
      const next = displayFrame(act.id, frame);
      assert.deepEqual(previous, frame);
      assert.ok(Number.isFinite(next.torsoRot));
      if (frame.isContactBeat) assert.deepEqual(next, frame);
    }
  }
});

test('Moving between keys does not jump when the closest key changes', () => {
  const frame = createSampledKeyframePose();
  for (const act of ANIMATION_ACTIONS) {
    const values = [0.49999, 0.50001].map((t) => {
      sampleActionByFrameCursor(act.id, t, 'smooth', frame);
      return displayFrame(act.id, frame).torsoRot;
    });
    assert.ok(Math.abs(values[1] - values[0]) < 0.001, act.id);
  }
});

test('Match and replay always use the blank face layer, even during a blink or a reaction', () => {
  const rig = createInitialRig();
  const samples: number[][] = [];
  const ctx = {
    drawImage(_atlas: unknown, x: number, y: number) { samples.push([x, y]); },
    save() {}, restore() {}, translate() {}, rotate() {},
  } as unknown as CanvasRenderingContext2D;
  for (const expression of ['happy', 'effort', 'normal', 'shocked', 'focused', 'determined'] as const) {
    rig.expression = expression;
    rig.isBlinking = !rig.isBlinking;
    samples.length = 0;
    drawSpriteHead(ctx, {} as HTMLCanvasElement, rig, 0, false);
    // Blank skin, hair, accessory. No eyes, mouth, or portrait base.
    assert.deepEqual(samples, [[512, 128], [512, 0], [640, 0]]);
  }
});
