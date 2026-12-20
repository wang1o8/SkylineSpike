import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ANIMATION_ACTIONS,
  ANIMATION_BOARDS,
  createSampledKeyframePose,
  getAnimationAction,
  sampleActionByFrameCursor,
  sampleActionByTimeSec,
  type AnimationInterpMode,
} from './animationKeyframes.ts';

describe('18-Action × 6-Keyframe Animation Library (SSOT)', () => {
  it('defines all 6 boards and all 18 actions with 6 keyframes each (108 poses)', () => {
    assert.equal(ANIMATION_BOARDS.length, 6);
    assert.equal(ANIMATION_ACTIONS.length, 18);

    const seenIds = new Set<string>();
    for (const board of ANIMATION_BOARDS) {
      assert.equal(board.actionIds.length, 3);
      for (const id of board.actionIds) {
        seenIds.add(id);
        const spec = getAnimationAction(id);
        assert.equal(spec.boardId, board.id);
        assert.equal(spec.frames.length, 6);
      }
    }
    assert.equal(seenIds.size, 18);
  });

  it('matches animation-timing.json suggestedFrameHoldMs and suggestedTotalMs for all 18 actions', () => {
    const timingPath = path.resolve(
      process.cwd(),
      'public/assets/aistudio/animation-timing_5c30f5c0.json'
    );
    if (!fs.existsSync(timingPath)) return;

    const json = JSON.parse(fs.readFileSync(timingPath, 'utf8')) as {
      actions: Array<{
        id: string;
        loop: boolean;
        holdLast: boolean;
        suggestedFrameHoldMs: number[];
        suggestedTotalMs: number;
        contactPoseFrame: number | null;
      }>;
    };

    assert.equal(json.actions.length, 18);
    for (const refAction of json.actions) {
      const spec = ANIMATION_ACTIONS.find((a) => a.id === refAction.id);
      assert.ok(spec, `Missing action ${refAction.id}`);
      assert.deepEqual([...spec.suggestedFrameHoldMs], refAction.suggestedFrameHoldMs);
      assert.equal(spec.suggestedTotalMs, refAction.suggestedTotalMs);
      assert.equal(spec.loop, Boolean(refAction.loop));
      assert.equal(spec.contactPoseFrame, refAction.contactPoseFrame ?? null);
    }

    assert.equal(getAnimationAction('win').holdLast, true);
    assert.equal(getAnimationAction('lose').holdLast, true);
    assert.equal(getAnimationAction('windup').holdLast, true);
    assert.equal(getAnimationAction('serve_toss').holdLast, true);
  });

  it('enforces finite joint angles and strict one-way elbow [0..145°] and knee [0..140°] limits across all 108 poses', () => {
    for (const action of ANIMATION_ACTIONS) {
      for (let i = 0; i < action.frames.length; i++) {
        const f = action.frames[i];
        const tag = `${action.id}:F${i + 1}`;
        assert.ok(Number.isFinite(f.torsoX) && Number.isFinite(f.torsoY), tag);
        assert.ok(Number.isFinite(f.torsoRotDeg) && Number.isFinite(f.headRotDeg), tag);
        assert.ok(f.leftElbowDeg >= 0 && f.leftElbowDeg <= 145, `${tag} leftElbow`);
        assert.ok(f.rightElbowDeg >= 0 && f.rightElbowDeg <= 145, `${tag} rightElbow`);
        assert.ok(f.leftKneeDeg >= 0 && f.leftKneeDeg <= 140, `${tag} leftKnee`);
        assert.ok(f.rightKneeDeg >= 0 && f.rightKneeDeg <= 140, `${tag} rightKnee`);
        const minHip = f.allowDiveLegs ? -85 : -25;
        assert.ok(f.leftHipDeg >= minHip && f.leftHipDeg <= 55, `${tag} leftHip=${f.leftHipDeg}`);
        assert.ok(f.rightHipDeg >= minHip && f.rightHipDeg <= 55, `${tag} rightHip=${f.rightHipDeg}`);
      }
    }
  });

  it('alternates Run v2 NEAR (F1–F3) vs FAR (F4–F6) lead legs symmetrically', () => {
    const run = getAnimationAction('run');
    // F1–F3 NEAR (left) leg drives forward; F4–F6 FAR (right) leg drives forward
    assert.ok(run.frames[0].leftHipDeg > run.frames[0].rightHipDeg, 'Run F1 NEAR leg forward');
    assert.ok(run.frames[3].rightHipDeg > run.frames[3].leftHipDeg, 'Run F4 FAR leg forward');
    assert.equal(run.frames[0].leftHipDeg, run.frames[3].rightHipDeg);
    assert.equal(run.frames[0].rightHipDeg, run.frames[3].leftHipDeg);
    assert.equal(run.frames[2].leftHipDeg, run.frames[5].rightHipDeg);
    assert.equal(run.frames[2].rightHipDeg, run.frames[5].leftHipDeg);
  });

  it('preserves continuity from Windup F6 into Swing F1 and Serve Toss F6 into Serve Hit F1', () => {
    const windupF6 = getAnimationAction('windup').frames[5];
    const swingF1 = getAnimationAction('swing').frames[0];
    assert.ok(Math.abs(windupF6.torsoRotDeg - swingF1.torsoRotDeg) <= 10);
    assert.ok(Math.abs(windupF6.rightShoulderDeg - swingF1.rightShoulderDeg) <= 15);

    const tossF6 = getAnimationAction('serve_toss').frames[5];
    const hitF1 = getAnimationAction('serve_hit').frames[0];
    assert.ok(Math.abs(tossF6.torsoRotDeg - hitF1.torsoRotDeg) <= 10);
    assert.ok(Math.abs(tossF6.rightShoulderDeg - hitF1.rightShoulderDeg) <= 15);
  });

  it('samples smoothly across all 3 interpolation modes without NaN and triggers contact beat on contact actions', () => {
    const out = createSampledKeyframePose();
    const modes: AnimationInterpMode[] = ['smooth_snap', 'smooth', 'stepped'];

    for (const mode of modes) {
      for (const action of ANIMATION_ACTIONS) {
        let sawContactBeat = false;
        const totalSec = action.suggestedTotalMs / 1000;
        for (let step = 0; step <= 24; step++) {
          const t = (step / 24) * totalSec;
          sampleActionByTimeSec(action.id, t, mode, out);
          assert.ok(Number.isFinite(out.torsoX) && Number.isFinite(out.torsoY));
          assert.ok(Number.isFinite(out.leftShoulderRot) && Number.isFinite(out.rightShoulderRot));
          assert.ok(out.frameIndex0 >= 0 && out.frameIndex0 <= 5);
          if (out.isContactBeat) sawContactBeat = true;
        }
        if (mode === 'smooth_snap' && action.contactPoseFrame !== null) {
          assert.ok(sawContactBeat, `Expected contact snap-hold beat on ${action.id}`);
        }
      }
    }

    // Cursor sampling wraps cleanly on looping actions and clamps on one-shot actions
    sampleActionByFrameCursor('run', 5.3, 'smooth', out);
    assert.equal(out.frameIndex0, 5);
    sampleActionByFrameCursor('run', 5.7, 'smooth', out);
    assert.equal(out.frameIndex0, 0);
    sampleActionByFrameCursor('win', 99, 'smooth', out);
    assert.equal(out.frameIndex0, 5);
  });
});
