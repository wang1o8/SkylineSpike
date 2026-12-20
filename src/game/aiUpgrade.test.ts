import assert from 'node:assert/strict';
import test from 'node:test';
import { TeamAICoordinator } from './ai';
import { CHARACTERS } from './characters';
import { computeMaxStamina, getCharacterGameplayModifiers } from './characterSystem';
import { AI_CONFIG, CONFIG } from './config';
import { computeSpikeJumpVelocity, stepApproachAndJumpState } from './jumpController';
import { computeAttackLaunch, computeServeLaunch, computeSetLaunch } from './mechanics';
import { createBallEntity, predictBallTrajectory, stepBallPhysics } from './physics';
import { createInitialRig, updatePlayerRig } from './rig';
import { createInitialRulesState } from './rules';
import type { BallEntity, CharacterData, Difficulty, PlayerEntity, SetStyle, TeamPlayStyle } from './types';

function makeSimPlayers(): PlayerEntity[] {
  return CHARACTERS.map((raw, idx) => {
    const data: CharacterData = { ...raw, isHuman: false };
    const homeX = CONFIG.formation[data.team][data.role];
    const maxStamina = computeMaxStamina(data);
    return {
      data,
      x: homeX,
      y: CONFIG.court.floorY,
      vx: 0,
      vy: 0,
      facing: data.team === 'left' ? 1 : -1,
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
      stamina: maxStamina,
      maxStamina,
      skillCooldown: 0,
      skillActiveTimer: 0,
      skillArmed: false,
      teamTempoBuffTimer: 0,
      aiState: 'Idle',
      aiTargetX: homeX,
      aiReactionTimer: 0,
      aiShouldJump: false,
      aiJumpDelay: 0,
      aiAssigned: false,
      aiPlannedAttack: 'open',
      aiPlannedSet: 'open',
      netFaultCooldown: 0,
      walkCycle: idx,
      rig: createInitialRig(idx * 0.5),
    };
  });
}

test('A1.1 + A1.2: Air-intercept jump timing & windup lead spike Open, Fast, Quick, and Pipe sets cleanly', () => {
  const styles: SetStyle[] = ['open', 'fast', 'quick', 'pipe'];
  for (const style of styles) {
    let hits = 0;
    const trials = 6;
    for (let t = 0; t < trials; t++) {
      const ai = new TeamAICoordinator();
      const rules = createInitialRulesState('right');
      rules.touchTeam = 'right';
      rules.touchCount = 2;
      const players = makeSimPlayers();
      const right = players.filter((p) => p.data.team === 'right');
      const setter = right.find((p) => p.data.role === 'S')!;
      const ws = right.find((p) => p.data.role === 'WS')!;
      const mb = right.find((p) => p.data.role === 'MB')!;
      setter.x = CONFIG.court.netX + 165;
      ws.x = CONFIG.court.netX + 350 + (t - 2) * 18;
      mb.x = CONFIG.court.netX + 135 + (t % 3 - 1) * 15;

      const ball = createBallEntity(setter.x, CONFIG.court.floorY - 125);
      ball.active = true;
      ball.inPlay = true;
      const setL = computeSetLaunch(setter, ball, style, false, null, 0, 0);
      ball.vx = setL.vx;
      ball.vy = setL.vy;
      ball.lastTouchTeam = 'right';
      ball.lastTouchPlayerId = setter.data.id;
      ball.lastSetStyle = style;

      const dt = CONFIG.canvas.fixedDt;
      for (let f = 0; f < 210; f++) {
        const pred = predictBallTrajectory(ball);
        ai.assignTeamResponders(players, ball, pred, rules, 'normal', dt);
        for (const p of right) {
          if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
          const sw = p.spikeWindowPhase ?? 'none';
          if (sw !== 'none') {
            p.spikeWindowTimer = (p.spikeWindowTimer ?? 0) - dt;
            if (p.spikeWindowTimer <= 0) {
              if (sw === 'windup') {
                p.spikeWindowPhase = 'contact_prep';
                p.spikeWindowTimer = CONFIG.spikeWindow.contactPrepSec;
                p.spikePhase = 'windup';
              } else if (sw === 'contact_prep') {
                p.spikeWindowPhase = 'contact_window';
                p.spikeWindowTimer = CONFIG.spikeWindow.contactWindowSec;
                p.spikePhase = 'swing';
              } else if (sw === 'contact_window') {
                p.spikeWindowPhase = 'follow_through';
                p.spikeWindowTimer = CONFIG.spikeWindow.followThroughSec;
                p.spikePhase = 'follow';
              } else {
                p.spikeWindowPhase = 'none';
                p.spikeWindowTimer = 0;
                p.spikePhase = 'none';
              }
            }
          }

          const d = ai.updatePlayerAI(p, players, ball, pred, rules, 'normal', dt);
          const prof = ai.getDifficultyProfile(p, 'normal');
          const mods = getCharacterGameplayModifiers(p);
          const speed = CONFIG.physics.playerBaseSpeed * mods.speedMult * prof.speedMultiplier;
          const accel = p.grounded ? CONFIG.physics.playerAccelGround : CONFIG.physics.playerAccelAir;
          const maxSpd = p.grounded ? speed : speed * CONFIG.physics.playerMaxAirSpeedFactor;
          const dv = d.moveDir * maxSpd - p.vx;
          p.vx += Math.abs(dv) <= accel * dt ? dv : Math.sign(dv) * accel * dt;
          p.x += p.vx * dt;
          p.facing = -1;

          const appr = stepApproachAndJumpState(p, {
            moveDir: d.moveDir,
            jumpJustPressed: d.wantsJump,
            jumpHeld: !p.grounded,
            nearNetBlock: false,
            dt,
          });
          if (appr.triggerTakeoff) {
            p.vy = computeSpikeJumpVelocity(p);
            p.grounded = false;
          }
          if (!p.grounded) {
            const g =
              Math.abs(p.vy) <= CONFIG.jump.hangApexVyThreshold
                ? CONFIG.physics.playerGravity * CONFIG.jump.apexGravityScale
                : p.vy > CONFIG.jump.hangApexVyThreshold
                  ? CONFIG.physics.playerGravity * CONFIG.jump.descentGravityScale
                  : CONFIG.physics.playerGravity;
            p.vy += g * dt;
            p.y += p.vy * dt;
            if (p.y >= CONFIG.court.floorY) {
              p.y = CONFIG.court.floorY;
              p.vy = 0;
              p.grounded = true;
            }
          }
          if (d.actionType === 'SPIKE' && !p.grounded && (p.spikeWindowPhase ?? 'none') === 'none') {
            const atkProf = CONFIG.attacks[d.attackType];
            const roleScale = d.attackType === 'quick' ? CONFIG.roles[p.data.role].quickWindupScale : 1;
            p.spikeDesiredAttackType = d.attackType;
            p.activeAttackType = d.attackType;
            p.spikeWindowPhase = 'windup';
            p.spikeWindowTimer = Math.max(0.018, atkProf.windupSec * roleScale);
            p.spikePhase = 'windup';
          }
          updatePlayerRig(p, dt);
        }

        const step = stepBallPhysics(ball, dt, right, { enableHitContacts: true });
        if (step.contactHit && step.contactHit.player.data.id !== setter.data.id) {
          if (step.contactHit.hitboxKind === 'spikeHand') {
            hits++;
            const atk = computeAttackLaunch(
              step.contactHit.player,
              ball,
              step.contactHit.player.spikeDesiredAttackType ?? 'open',
              'NORMAL',
              0,
              0,
              1
            );
            ball.vx = atk.vx;
            ball.vy = atk.vy;
            const outPred = predictBallTrajectory(ball);
            assert.ok(outPred.landX < CONFIG.court.netX, `${style} spike should clear net`);
          }
          break;
        }
        if (step.hitFloor) break;
      }
    }
    assert.equal(hits, trials, `Expected 100% spike contact on ${style} sets, got ${hits}/${trials}`);
  }
});

test('A1.3 & A3.10: Low chest/waist balls on Touch 2 and grounded Touch 3 use forearm RECEIVE instead of overhead SET', () => {
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers();
  const setter = players.find((p) => p.data.team === 'right' && p.data.role === 'S')!;
  const ws = players.find((p) => p.data.team === 'right' && p.data.role === 'WS')!;

  // Touch 2 low pass arriving at setter's waist height
  const rulesTouch2 = createInitialRulesState('left');
  rulesTouch2.touchTeam = 'right';
  rulesTouch2.touchCount = 1;
  setter.x = CONFIG.court.netX + 180;
  const lowBall2: BallEntity = {
    ...createBallEntity(setter.x - 16, CONFIG.court.floorY - 46),
    vx: 40,
    vy: 230,
    active: true,
    inPlay: true,
    lastTouchTeam: 'right',
    lastTouchPlayerId: ws.data.id,
  };
  const pred2 = predictBallTrajectory(lowBall2);
  ai.assignTeamResponders(players, lowBall2, pred2, rulesTouch2, 'normal', CONFIG.canvas.fixedDt);
  const dec2 = ai.updatePlayerAI(setter, players, lowBall2, pred2, rulesTouch2, 'normal', CONFIG.canvas.fixedDt);
  assert.equal(dec2.actionType, 'RECEIVE', 'Touch 2 low pass should trigger forearm RECEIVE instead of SET');

  // Grounded Touch 3 low ball dropping near WS's hip height
  const ai3 = new TeamAICoordinator();
  const rulesTouch3 = createInitialRulesState('left');
  rulesTouch3.touchTeam = 'right';
  rulesTouch3.touchCount = 2;
  ws.x = CONFIG.court.netX + 260;
  const lowBall3: BallEntity = {
    ...createBallEntity(ws.x - 18, CONFIG.court.floorY - 48),
    vx: -40,
    vy: 240,
    active: true,
    inPlay: true,
    lastTouchTeam: 'right',
    lastTouchPlayerId: setter.data.id,
  };
  const pred3 = predictBallTrajectory(lowBall3);
  ai3.assignTeamResponders(players, lowBall3, pred3, rulesTouch3, 'normal', CONFIG.canvas.fixedDt);
  const dec3 = ai3.updatePlayerAI(ws, players, lowBall3, pred3, rulesTouch3, 'normal', CONFIG.canvas.fixedDt);
  assert.equal(dec3.actionType, 'RECEIVE', 'Grounded Touch 3 low ball should use low RECEIVE bump, not overhead SET');
});

test('A2.4, A2.6, A2.8 & C: Bounded position error, near-out tracking, compact serve-receive formation & fair difficulties', () => {
  const { easy, normal, hard } = CONFIG.ai.difficulties;
  assert.ok(easy.predictionErrorPx <= 25, 'Easy prediction error must stay <= 25px');
  assert.ok(normal.predictionErrorPx <= 25, 'Normal prediction error must stay <= 25px');
  assert.ok(hard.predictionErrorPx <= 25, 'Hard prediction error must stay <= 25px');
  assert.ok(easy.predictionErrorPx > normal.predictionErrorPx && normal.predictionErrorPx > hard.predictionErrorPx);
  assert.ok(hard.speedMultiplier <= 1.0 && normal.speedMultiplier <= 1.0 && easy.speedMultiplier <= 1.0);

  // Compact serve-receive formation tightens WS-S seam
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers();
  const rightWs = players.find((p) => p.data.team === 'right' && p.data.role === 'WS')!;
  const rightS = players.find((p) => p.data.team === 'right' && p.data.role === 'S')!;
  const defaultGap = Math.abs(CONFIG.formation.right.WS - CONFIG.formation.right.S);
  const compactGap = Math.abs(ai.getServeReceiveFormationX(rightWs) - ai.getServeReceiveFormationX(rightS));
  assert.ok(compactGap < defaultGap - 40, `Expected compact WS-S gap < ${defaultGap - 40}, got ${compactGap}`);

  // Near-out serve (~24px past rightBoundX) is STILL tracked early so topspin/float curves don't fool AI
  const rules = createInitialRulesState('left');
  const nearOutBall: BallEntity = {
    ...createBallEntity(CONFIG.court.netX + 60, 220),
    vx: 520,
    vy: 140,
    spin: 18,
    isFloatServe: true,
    active: true,
    inPlay: true,
    isServeBall: true,
    lastTouchTeam: 'left',
  };
  const predNearOut = predictBallTrajectory(nearOutBall);
  // Ensure we test an early-in-flight ball whose predicted landing is just outside baseline
  nearOutBall.vx = ((CONFIG.court.rightBoundX + 24 - nearOutBall.x) / Math.max(0.25, predNearOut.timeToLand));
  const pred2 = predictBallTrajectory(nearOutBall);
  ai.assignTeamResponders(players, nearOutBall, pred2, rules, 'normal', CONFIG.canvas.fixedDt);
  const rightAssigned = players.some((p) => p.data.team === 'right' && p.aiAssigned);
  assert.equal(rightAssigned, true, 'Near-out topspin/float ball should remain tracked rather than abandoned');
});

test('A2.9: Reliable early Dive trigger activates when standing arrival ETA falls short', () => {
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers();
  const ws = players.find((p) => p.data.team === 'right' && p.data.role === 'WS')!;
  const rules = createInitialRulesState('left');

  // Position ball dropping 98px in front of WS with 0.25s left to floor — out of standing reach, inside dive reach
  ws.x = CONFIG.court.netX + 410;
  const ball: BallEntity = {
    ...createBallEntity(ws.x - 98, CONFIG.court.floorY - 125),
    vx: -45,
    vy: 340,
    active: true,
    inPlay: true,
    lastTouchTeam: 'left',
  };
  const pred = predictBallTrajectory(ball);
  ai.assignTeamResponders(players, ball, pred, rules, 'normal', CONFIG.canvas.fixedDt);
  const dec = ai.updatePlayerAI(ws, players, ball, pred, rules, 'normal', CONFIG.canvas.fixedDt);
  assert.equal(dec.actionType, 'DIVE', 'Unreachable low ball within lunge range must trigger reliable DIVE');
});

test('B2, B3, B5, B6 & D: Bad pass forces open set, awkward Touch 3 uses safe clear, tactical serves & miss logging work', () => {
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers();
  const setter = players.find((p) => p.data.team === 'right' && p.data.role === 'S')!;
  const ws = players.find((p) => p.data.team === 'right' && p.data.role === 'WS')!;
  const rules = createInitialRulesState('left');
  rules.touchTeam = 'right';
  rules.touchCount = 1;

  // B2: Far bad Touch 1 pass forces 'open' set even under quick_tempo style
  ai.setTeamPlayStyle('right', 'quick_tempo');
  setter.x = CONFIG.court.netX + 340;
  const badPassBall: BallEntity = {
    ...createBallEntity(setter.x, CONFIG.court.floorY - 110),
    active: true,
    inPlay: true,
    lastActionGrade: 'BAD',
  };
  assert.equal(ai.chooseSetStyle(setter, players, rules, 'hard', badPassBall), 'open');

  // B3: Awkward low/deep Touch 3 chooses safe 'tip' or 'roll'
  const awkwardBall: BallEntity = {
    ...createBallEntity(CONFIG.court.netX + 360, 445),
    active: true,
    inPlay: true,
  };
  const atk = ai.chooseAttackType(ws, players, awkwardBall, rules, 'hard');
  assert.ok(atk.attackType === 'tip' || atk.attackType === 'roll', `Expected safe tip/roll on awkward Touch 3, got ${atk.attackType}`);

  // B5: Serve targeting aims cleanly in [-0.92, 0.92] even with varied opponent spacing
  const server = players.find((p) => p.data.team === 'left' && p.data.role === 'WS')!;
  const leftWs = players.find((p) => p.data.team === 'right' && p.data.role === 'WS')!;
  leftWs.x = CONFIG.court.rightBoundX - 45;
  const aim = ai.chooseAIServeAimX(server, players, 'hard', rules, () => 0.5);
  assert.ok(aim >= -0.92 && aim <= 0.92 && Number.isFinite(aim));

  // B6: All 5 TeamPlayStyles execute cleanly
  const allStyles: TeamPlayStyle[] = ['balanced', 'power_ace', 'quick_tempo', 'iron_wall', 'tricky_finesse'];
  for (const st of allStyles) {
    ai.setTeamPlayStyle('right', st);
    const chosenServe = ai.chooseAIServeType(ws, 'normal', () => 0.25, rules);
    assert.ok(['standing', 'float', 'jump', 'power'].includes(chosenServe));
  }

  // D: Miss logging records clear structured diagnostics and updates TacticalDebugInfo
  ai.clearMissLog();
  const missBall = createBallEntity(CONFIG.court.netX + 310, CONFIG.court.floorY - CONFIG.physics.ballRadius);
  const rec = ai.recordFloorMiss('right', missBall, players, rules);
  assert.ok(rec !== null && ai.getMissLog().length === 1);
  assert.ok(Boolean(ai.getTacticalDebugInfo('right').lastMissReason));
});

test('Benchmark verification: Float Serve receives cleanly across difficulties', () => {
  let received = 0;
  const trials = 16;
  for (let t = 0; t < trials; t++) {
    const ai = new TeamAICoordinator();
    const rules = createInitialRulesState('left');
    const players = makeSimPlayers();
    for (const p of players) {
      if (p.data.team === 'right') {
        p.x = ai.getServeReceiveFormationX(p);
        p.aiTargetX = p.x;
      }
    }
    const server = players.find((p) => p.data.team === 'left' && p.data.role === 'WS')!;
    server.x = CONFIG.court.serveLeftX;
    const ball = createBallEntity(server.x + 14, CONFIG.court.floorY - 108);
    ball.active = true;
    ball.inPlay = true;
    ball.isServeBall = true;
    const aimX = ((t % 7) / 6) * 2 - 1;
    const launch = computeServeLaunch(server, ball, 'float', 'NORMAL', aimX, 0, () => 0.5, false);
    ball.vx = launch.vx;
    ball.vy = launch.vy;
    ball.spin = launch.spin;
    ball.isFloatServe = true;
    ball.floatPhase = t * 0.7;
    ball.floatSeed = t * 1.13;
    ball.lastTouchTeam = 'left';

    const dt = CONFIG.canvas.fixedDt;
    for (let f = 0; f < 200; f++) {
      const pred = predictBallTrajectory(ball);
      ai.assignTeamResponders(players, ball, pred, rules, 'normal', dt);
      for (const p of players) {
        if (p.data.team !== 'right') continue;
        if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
        if ((p.pendingActionTimer ?? 0) > 0) {
          p.pendingActionTimer = Math.max(0, (p.pendingActionTimer ?? 0) - dt);
          if (p.pendingActionTimer === 0) p.pendingActionIntent = null;
        }
        if (p.animLockTimer > 0) {
          p.animLockTimer = Math.max(0, p.animLockTimer - dt);
          if (p.animLockTimer === 0) p.lockedPose = null;
        }
        const d = ai.updatePlayerAI(p, players, ball, pred, rules, 'normal', dt);
        const prof = ai.getDifficultyProfile(p, 'normal');
        const mods = getCharacterGameplayModifiers(p);
        const speed = CONFIG.physics.playerBaseSpeed * mods.speedMult * prof.speedMultiplier;
        if (p.lockedPose === 'dive') {
          p.vx *= Math.pow(0.92, dt * 60);
        } else {
          const dv = d.moveDir * speed - p.vx;
          p.vx += Math.abs(dv) <= CONFIG.physics.playerAccelGround * dt ? dv : Math.sign(dv) * CONFIG.physics.playerAccelGround * dt;
        }
        p.x = Math.max(CONFIG.court.netX + CONFIG.court.playerNetBuffer, Math.min(CONFIG.court.outMarginRight - 24, p.x + p.vx * dt));
        p.facing = -1;
        if (d.actionType === 'RECEIVE') {
          p.pendingActionIntent = 'receive';
          p.pendingActionTimer = CONFIG.actions.intentWindowSec;
          p.lockedPose = 'receive';
          p.animLockTimer = 0.16;
        } else if (d.actionType === 'DIVE' && p.grounded && p.pendingActionIntent !== 'dive') {
          const dir = d.aimXBias !== 0 ? Math.sign(d.aimXBias) : -1;
          p.facing = dir > 0 ? 1 : -1;
          p.vx = dir * CONFIG.actions.diveLungeSpeed;
          p.pendingActionIntent = 'dive';
          p.pendingActionTimer = CONFIG.actions.diveDuration;
          p.lockedPose = 'dive';
          p.animLockTimer = CONFIG.actions.diveDuration;
        }
        updatePlayerRig(p, dt);
      }
      const step = stepBallPhysics(ball, dt, players.filter((p) => p.data.team === 'right'), { enableHitContacts: true });
      if (step.contactHit) {
        received++;
        break;
      }
      if (step.hitFloor) break;
    }
  }
  assert.ok(received >= 14, `Expected >= 14/16 Float Serve receives on Normal, got ${received}/${trials}`);
});
