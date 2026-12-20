import assert from 'node:assert/strict';
import test from 'node:test';
import { TeamAICoordinator } from './ai';
import { CHARACTERS } from './characters';
import { getCharacterGameplayModifiers } from './characterSystem';
import { CONFIG } from './config';
import {
  computeAttackLaunch,
  computeReceiveLaunch,
  computeSetLaunch,
  isBallInSpikeContactZone,
  resolveBlockContact,
} from './mechanics';
import { createBallEntity, getBlockHitbox, predictBallTrajectory, stepBallPhysics } from './physics';
import { createInitialRig, updatePlayerRig } from './rig';
import { createInitialRulesState, registerBallTouch, resetRallyTouches } from './rules';
import type {
  AttackType,
  BallEntity,
  CharacterData,
  Difficulty,
  MatchRulesState,
  PlayerEntity,
  TeamSide,
  TimingGrade,
} from './types';

function makePlayer(data: CharacterData): PlayerEntity {
  const x = CONFIG.formation[data.team][data.role];
  return {
    data,
    x,
    y: CONFIG.court.floorY,
    prevX: x,
    prevY: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    grounded: true,
    facing: data.team === 'left' ? 1 : -1,
    actionCooldown: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    coyoteTimer: 0,
    jumpPeakY: CONFIG.court.floorY,
    jumpTime: 0,
    walkCycle: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    spikeWindowPhase: 'none',
    spikeWindowTimer: 0,
    spikeContactApplied: false,
    spikeDesiredAttackType: null,
    spikeAimX: 0,
    spikeAimY: 0,
    spikePowerScale: 1,
    spikeForcedGrade: null,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    netFaultCooldown: 0,
    stamina: CONFIG.stamina.baseMax,
    maxStamina: CONFIG.stamina.baseMax,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: x,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    aiDuty: 'SUPPORT',
    aiReactionTimer: 0,
    aiSepBias: 0,
    rig: createInitialRig(),
  };
}

interface SimState {
  players: PlayerEntity[];
  ball: BallEntity;
  rules: MatchRulesState;
  ai: TeamAICoordinator;
  difficulty: Difficulty;
  events: string[];
  touchesTotal: number;
  leftCrossesNet: number;
  rightCrossesNet: number;
  blocksCount: number;
  lastBallSide: TeamSide;
}

function createMatchRoster(humanId = 'hana'): CharacterData[] {
  return CHARACTERS.map((c) => ({
    ...c,
    isHuman: c.id === humanId,
  }));
}

function createSim(humanId = 'hana', difficulty: Difficulty = 'normal'): SimState {
  const roster = createMatchRoster(humanId);
  const players = roster.map(makePlayer);
  const ball = createBallEntity(CONFIG.court.netX + 180, 290);
  ball.active = true;
  ball.inPlay = true;
  const rules = resetRallyTouches(createInitialRulesState());
  return {
    players,
    ball,
    rules,
    ai: new TeamAICoordinator(),
    difficulty,
    events: [],
    touchesTotal: 0,
    leftCrossesNet: 0,
    rightCrossesNet: 0,
    blocksCount: 0,
    lastBallSide: ball.x <= CONFIG.court.netX ? 'left' : 'right',
  };
}

function moveHorizontal(p: PlayerEntity, dir: number, dt: number, speedFactor: number): void {
  const mods = getCharacterGameplayModifiers(p);
  const baseMax = CONFIG.physics.playerBaseSpeed * mods.speedMult * speedFactor;
  const maxSpeed = p.grounded ? baseMax : baseMax * CONFIG.physics.playerMaxAirSpeedFactor;
  const accel = (p.grounded ? CONFIG.physics.playerAccelGround : CONFIG.physics.playerAccelAir) * mods.speedMult;

  if (dir !== 0) {
    p.vx += dir * accel * dt;
    if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
  } else if (p.grounded) {
    const fric = CONFIG.physics.playerFrictionGround * dt;
    if (Math.abs(p.vx) <= fric) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * fric;
  } else {
    p.vx *= Math.exp(-2.8 * dt);
  }
  p.x += p.vx * dt;

  const minLeft = CONFIG.court.leftBoundX - 24;
  const maxRight = CONFIG.court.rightBoundX + 24;
  if (p.data.team === 'left') {
    p.x = Math.max(minLeft, Math.min(CONFIG.court.netX - CONFIG.court.playerNetBuffer, p.x));
    p.facing = 1;
  } else {
    p.x = Math.max(CONFIG.court.netX + CONFIG.court.playerNetBuffer, Math.min(maxRight, p.x));
    p.facing = -1;
  }
}

function integrateVertical(p: PlayerEntity, dt: number): void {
  if (!p.grounded) {
    p.vy += CONFIG.physics.playerGravity * dt;
    p.y += p.vy * dt;
    if (p.y >= CONFIG.court.floorY) {
      p.y = CONFIG.court.floorY;
      p.vy = 0;
      p.grounded = true;
      p.blockingActiveTimer = 0;
    }
  }
}

function applySpikeNow(sim: SimState, p: PlayerEntity): boolean {
  if (p.spikeContactApplied) return false;
  if (sim.ball.contactLockTimer > 0) return false;
  if (
    sim.rules.touchTeam === p.data.team &&
    sim.ball.lastTouchPlayerId === p.data.id &&
    sim.rules.touchCount > 0
  ) {
    return false;
  }
  const hit = isBallInSpikeContactZone(p, sim.ball, p.data.isHuman ? 12 : 8);
  if (!hit.inZone) return false;

  p.spikeContactApplied = true;
  const attackType: AttackType = p.spikeDesiredAttackType ?? 'open';
  const grade: TimingGrade = p.spikeForcedGrade ?? 'GOOD';
  const launch = computeAttackLaunch(
    p,
    sim.ball,
    attackType,
    grade,
    p.spikeAimX ?? 0,
    p.spikeAimY ?? 0,
    p.spikePowerScale ?? 1
  );

  sim.ball.vx = launch.vx;
  sim.ball.vy = launch.vy;
  sim.ball.spin = launch.spin;
  sim.ball.angularVelocity = launch.angularVelocity;
  sim.ball.isFloatServe = false;
  sim.ball.isServeBall = false;
  sim.ball.lastTouchTeam = p.data.team;
  sim.ball.lastTouchPlayerId = p.data.id;
  sim.ball.lastActionWasSpike = true;
  sim.ball.lastActionWasBlock = false;
  sim.ball.lastAttackType = attackType;
  sim.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
  sim.ball.impulseSeq += 1;
  sim.ball.lastSpikePower = launch.speed;
  sim.ball.lastSpikeAngleDeg = launch.angleDeg;
  sim.ball.lastSpikeTargetX = launch.targetX;

  p.actionCooldown = CONFIG.actions.cooldown;
  const out = registerBallTouch(sim.rules, p.data.team, false);
  sim.rules = out.state;
  sim.touchesTotal += 1;
  sim.events.push(`${p.data.team}:${p.data.id}:SPIKE(${attackType})`);
  return true;
}

function stepSimTick(
  sim: SimState,
  dt: number,
  humanStep?: (human: PlayerEntity, sim: SimState, dt: number) => void,
  allAiMode = false
): { hitFloor: boolean; floorX: number; blocked: boolean } {
  const prediction = predictBallTrajectory(sim.ball);
  sim.ai.assignTeamResponders(sim.players, sim.ball, prediction, sim.rules, sim.difficulty, dt);

  for (const p of sim.players) {
    p.prevX = p.x;
    p.prevY = p.y;
  }

  for (const p of sim.players) {
    if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
    if (p.blockingActiveTimer > 0) p.blockingActiveTimer = Math.max(0, p.blockingActiveTimer - dt);

    // 5-stage spike contact window state machine
    const sw = p.spikeWindowPhase ?? 'none';
    if (sw !== 'none') {
      if (p.grounded && (sw === 'windup' || sw === 'contact_prep' || sw === 'contact_window')) {
        p.spikeWindowPhase = 'recovery';
        p.spikeWindowTimer = 0.05;
        p.spikePhase = 'follow';
        p.actionAnimPhase = 'recovery';
      } else {
        if (sw === 'contact_window' && !p.spikeContactApplied) {
          applySpikeNow(sim, p);
        }
        p.spikeWindowTimer = (p.spikeWindowTimer ?? 0) - dt;
        if ((p.spikeWindowTimer ?? 0) <= 0) {
          if (sw === 'windup') {
            p.spikeWindowPhase = 'contact_prep';
            p.spikeWindowTimer = CONFIG.spikeWindow.contactPrepSec;
            p.spikePhase = 'windup';
            p.actionAnimPhase = 'anticipation';
          } else if (sw === 'contact_prep') {
            p.spikeWindowPhase = 'contact_window';
            p.spikeWindowTimer = CONFIG.spikeWindow.contactWindowSec;
            p.spikePhase = 'swing';
            p.actionAnimPhase = 'execution';
          } else if (sw === 'contact_window') {
            p.spikeWindowPhase = 'follow_through';
            p.spikeWindowTimer = CONFIG.spikeWindow.followThroughSec;
            p.spikePhase = 'follow';
            p.actionAnimPhase = 'recovery';
          } else if (sw === 'follow_through') {
            p.spikeWindowPhase = 'recovery';
            p.spikeWindowTimer = CONFIG.spikeWindow.recoverySec;
            p.spikePhase = 'follow';
            p.actionAnimPhase = 'recovery';
          } else {
            p.spikeWindowPhase = 'none';
            p.spikeContactApplied = false;
            p.spikePhase = 'none';
            p.actionAnimKind = 'none';
            p.actionAnimPhase = 'none';
          }
        }
      }
    }

    if (p.data.isHuman && !allAiMode) {
      if (humanStep) {
        humanStep(p, sim, dt);
      } else {
        moveHorizontal(p, 0, dt, 1);
        integrateVertical(p, dt);
      }
      continue;
    }

    const decision = sim.ai.updatePlayerAI(
      p,
      sim.players,
      sim.ball,
      prediction,
      sim.rules,
      sim.difficulty,
      dt
    );
    const prof = sim.ai.getDifficultyProfile(p, sim.difficulty);
    moveHorizontal(p, decision.moveDir, dt, prof.speedMultiplier);
    if (decision.wantsJump && p.grounded) {
      const mods = getCharacterGameplayModifiers(p);
      p.vy = -CONFIG.physics.playerBaseJumpVel * mods.jumpMult;
      p.grounded = false;
    }
    integrateVertical(p, dt);

    if (decision.actionType && p.actionCooldown <= 0) {
      if (decision.actionType === 'RECEIVE' || decision.actionType === 'DIVE') {
        if (sim.ball.contactLockTimer <= 0) {
          const setter = sim.players.find(
            (m) => m.data.team === p.data.team && m.data.role === 'S' && m.data.id !== p.data.id
          );
          const optSetterX = sim.ai.getOptimalSetterX(p.data.team, prediction);
          const targetSetterX = setter ? setter.x * 0.45 + optSetterX * 0.55 : optSetterX;
          const launch = computeReceiveLaunch(
            p,
            sim.ball,
            targetSetterX,
            decision.grade,
            decision.aimXBias
          );
          sim.ball.vx = launch.vx;
          sim.ball.vy = launch.vy;
          sim.ball.spin = launch.spin;
          sim.ball.isFloatServe = false;
          sim.ball.isServeBall = false;
          sim.ball.lastTouchTeam = p.data.team;
          sim.ball.lastTouchPlayerId = p.data.id;
          sim.ball.lastActionWasSpike = false;
          sim.ball.lastActionWasBlock = false;
          sim.ball.lastSetStyle = null;
          sim.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
          sim.ball.impulseSeq += 1;
          p.actionCooldown = CONFIG.actions.cooldown;
          const out = registerBallTouch(sim.rules, p.data.team, false);
          sim.rules = out.state;
          sim.touchesTotal += 1;
          sim.events.push(`${p.data.team}:${p.data.id}:${decision.actionType}`);
        }
      } else if (decision.actionType === 'SET') {
        if (sim.ball.contactLockTimer <= 0) {
          const team = p.data.team;
          const spikers = sim.players.filter(
            (m) => m.data.team === team && m.data.id !== p.data.id && (m.data.role === 'WS' || m.data.role === 'MB')
          );
          const humanAttacker = spikers.find((m) => m.data.isHuman);
          const humanActive =
            !!humanAttacker &&
            (!humanAttacker.grounded ||
              Math.abs(humanAttacker.vx) > 25 ||
              (team === 'left'
                ? humanAttacker.x > CONFIG.formation.left.WS + 55
                : humanAttacker.x < CONFIG.formation.right.WS - 55));
          const targetSpiker =
            (humanActive && humanAttacker) ||
            spikers.find((m) => !m.data.isHuman && m.data.role === 'WS') ||
            spikers.find((m) => !m.data.isHuman) ||
            spikers[0];

          const isThird = sim.rules.touchTeam === team && sim.rules.touchCount >= 2;
          const launch = computeSetLaunch(
            p,
            sim.ball,
            decision.setStyle,
            isThird,
            targetSpiker?.x ?? null,
            decision.aimXBias,
            decision.aimYBias
          );
          sim.ball.vx = launch.vx;
          sim.ball.vy = launch.vy;
          sim.ball.spin = launch.spin;
          sim.ball.isFloatServe = false;
          sim.ball.isServeBall = false;
          sim.ball.lastTouchTeam = team;
          sim.ball.lastTouchPlayerId = p.data.id;
          sim.ball.lastActionWasSpike = false;
          sim.ball.lastActionWasBlock = false;
          sim.ball.lastSetStyle = decision.setStyle;
          sim.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
          sim.ball.impulseSeq += 1;
          p.actionCooldown = CONFIG.actions.cooldown;
          const out = registerBallTouch(sim.rules, team, false);
          sim.rules = out.state;
          sim.touchesTotal += 1;
          sim.events.push(`${team}:${p.data.id}:SET(${decision.setStyle})`);
        }
      } else if (decision.actionType === 'SPIKE') {
        const cur = p.spikeWindowPhase ?? 'none';
        if (cur === 'none' || cur === 'recovery') {
          p.spikeDesiredAttackType = decision.attackType;
          p.spikeAimX = decision.aimXBias;
          p.spikeAimY = decision.aimYBias;
          p.spikePowerScale = prof.spikePowerFactor;
          p.spikeForcedGrade = decision.grade;
          p.spikeContactApplied = false;
          p.actionAnimKind = 'spike';
          p.activeAttackType = decision.attackType;
          const contactNow = isBallInSpikeContactZone(p, sim.ball, 0);
          p.spikeWindowPhase = contactNow.inZone ? 'contact_prep' : 'windup';
          p.spikeWindowTimer = contactNow.inZone ? 0.016 : 0.03;
          p.spikePhase = 'windup';
          p.actionAnimPhase = 'anticipation';
        }
      } else if (decision.actionType === 'BLOCK') {
        p.blockingActiveTimer = Math.max(p.blockingActiveTimer, CONFIG.block.activeDuration);
        p.actionCooldown = 0.24;
      }
    }
  }

  for (const p of sim.players) {
    updatePlayerRig(p, dt);
    if ((p.spikeWindowPhase ?? 'none') === 'contact_window' && !p.spikeContactApplied) {
      applySpikeNow(sim, p);
    }
  }

  const step = stepBallPhysics(sim.ball, dt, sim.players);
  let blocked = false;
  if (step.blockedByPlayer) {
    const bp = step.blockedByPlayer;
    if (sim.ball.contactLockTimer <= 0 && sim.ball.lastTouchPlayerId !== bp.data.id) {
      const reb = resolveBlockContact(bp, sim.ball);
      sim.ball.vx = reb.vx;
      sim.ball.vy = reb.vy;
      sim.ball.spin = reb.spin;
      sim.ball.lastTouchTeam = bp.data.team;
      sim.ball.lastTouchPlayerId = bp.data.id;
      sim.ball.lastActionWasBlock = true;
      sim.ball.lastActionWasSpike = false;
      sim.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
      sim.ball.impulseSeq += 1;
      bp.blockingActiveTimer = 0;
      const out = registerBallTouch(sim.rules, bp.data.team, true);
      sim.rules = out.state;
      sim.touchesTotal += 1;
      sim.blocksCount += 1;
      sim.events.push(`${bp.data.team}:${bp.data.id}:BLOCK`);
      blocked = true;
    }
  }

  const curSide: TeamSide = sim.ball.x <= CONFIG.court.netX ? 'left' : 'right';
  if (curSide !== sim.lastBallSide) {
    if (sim.lastBallSide === 'left' && curSide === 'right') sim.leftCrossesNet += 1;
    if (sim.lastBallSide === 'right' && curSide === 'left') sim.rightCrossesNet += 1;
    sim.lastBallSide = curSide;
  }

  return { hitFloor: step.hitFloor, floorX: sim.ball.x, blocked };
}

// ============================================================================
// 13 MANDATORY AUTOMATED GAMEPLAY OVERHAUL TESTS
// ============================================================================

test('1. Human standing right next to AI teammate: AI STILL moves & receives incoming ball', () => {
  const sim = createSim('hana', 'normal');
  const human = sim.players.find((p) => p.data.isHuman)!;
  const mio = sim.players.find((p) => p.data.id === 'mio')!;
  const rin = sim.players.find((p) => p.data.id === 'rin')!;

  // Place human right next to Rin (within 18px!) near the incoming ball landing spot
  human.x = 345;
  rin.x = 363;
  mio.x = 490;

  // Send an incoming arc landing at x=350 on left side
  sim.ball.x = 840;
  sim.ball.y = 290;
  sim.ball.vx = -370;
  sim.ball.vy = -340;
  sim.ball.lastTouchTeam = 'right';
  sim.ball.lastTouchPlayerId = 'sora';
  sim.lastBallSide = 'right';

  let aiReceived = false;
  for (let i = 0; i < 160; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt);
    if (sim.events.some((e) => e.startsWith('left:') && !e.includes(':hana:') && (e.includes('RECEIVE') || e.includes('DIVE')))) {
      aiReceived = true;
      break;
    }
    if (res.hitFloor) break;
  }

  assert.equal(aiReceived, true, `Expected AI teammate to receive despite human standing right beside them. Events: ${sim.events.join(', ')}`);
});

test('2. Human standing directly blocking AI teammate path: AI moves smoothly without oscillation or stalling', () => {
  const sim = createSim('hana', 'normal');
  const human = sim.players.find((p) => p.data.isHuman)!;
  const rin = sim.players.find((p) => p.data.id === 'rin')!;
  const mio = sim.players.find((p) => p.data.id === 'mio')!;

  // Ball will land at x=230; Rin starts at x=470; Human stands directly between them at x=350
  rin.x = 470;
  human.x = 350;
  mio.x = 535;

  sim.ball.x = 920;
  sim.ball.y = 260;
  sim.ball.vx = -490;
  sim.ball.vy = -380;
  sim.ball.lastTouchTeam = 'right';
  sim.ball.lastTouchPlayerId = 'sora';
  sim.lastBallSide = 'right';

  let directionFlips = 0;
  let lastSign = 0;
  let minDistToTarget = Infinity;
  let received = false;

  for (let i = 0; i < 150; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt);
    const sign = Math.abs(rin.vx) > 35 ? Math.sign(rin.vx) : 0;
    if (sign !== 0 && lastSign !== 0 && sign !== lastSign) {
      directionFlips += 1;
    }
    if (sign !== 0) lastSign = sign;
    minDistToTarget = Math.min(minDistToTarget, Math.abs(rin.x - 230));
    if (sim.events.some((e) => e.startsWith('left:') && (e.includes('RECEIVE') || e.includes('DIVE')))) {
      received = true;
      break;
    }
    if (res.hitFloor) break;
  }

  assert.equal(received, true, `AI should cross past stationary human and receive. minDist=${minDistToTarget.toFixed(1)}, events=${sim.events.join(',')}`);
  assert.ok(directionFlips <= 2, `AI should move smoothly without oscillating (flips=${directionFlips})`);
});

test('3. Human completely idle: AI teammates autonomously execute Receive -> Set -> Spike over net', () => {
  const sim = createSim('hana', 'hard');
  const human = sim.players.find((p) => p.data.isHuman)!;
  human.x = 185; // Human stands idle in deep corner

  // Opponent sends clean high ball to left court
  sim.ball.x = 920;
  sim.ball.y = 280;
  sim.ball.vx = -410;
  sim.ball.vy = -340;
  sim.ball.lastTouchTeam = 'right';
  sim.ball.lastTouchPlayerId = 'sora';
  sim.lastBallSide = 'right';

  for (let i = 0; i < 300; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt);
    if (sim.leftCrossesNet >= 1 && sim.events.some((e) => e.startsWith('left:') && e.includes('SPIKE'))) {
      break;
    }
    if (res.hitFloor) break;
  }

  const hasReceive = sim.events.some((e) => e.startsWith('left:') && (e.includes('RECEIVE') || e.includes('DIVE')));
  const hasSet = sim.events.some((e) => e.startsWith('left:') && e.includes('SET'));
  const hasSpike = sim.events.some((e) => e.startsWith('left:') && e.includes('SPIKE'));

  assert.equal(hasReceive, true, `Expected AI Receive. Events: ${sim.events.join(', ')}`);
  assert.equal(hasSet, true, `Expected AI Set. Events: ${sim.events.join(', ')}`);
  assert.equal(hasSpike, true, `Expected AI Spike. Events: ${sim.events.join(', ')}`);
  assert.ok(sim.leftCrossesNet >= 1, `Expected AI Spike to cross the net! Events: ${sim.events.join(', ')}`);
});

test('4. AI Setter sets ball accurately into attacking human player reach zone', () => {
  const sim = createSim('hana', 'normal');
  const human = sim.players.find((p) => p.data.isHuman)!;
  const mio = sim.players.find((p) => p.data.id === 'mio')!;

  // Team left already made Touch 1 (receive), ball arcing neatly toward Mio (Setter)
  human.x = 395;
  mio.x = 530;
  sim.ball.x = 460;
  sim.ball.y = 330;
  sim.ball.vx = 115;
  sim.ball.vy = -210;
  sim.ball.lastTouchTeam = 'left';
  sim.ball.lastTouchPlayerId = 'rin';
  sim.rules.touchTeam = 'left';
  sim.rules.touchCount = 1;
  sim.lastBallSide = 'left';

  let setLandX: number | null = null;
  let setApexY = Infinity;

  // Human actively approaches toward attack zone (moving right toward 475)
  for (let i = 0; i < 160; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt, (h, _s, dt) => {
      const dir = h.x < 470 ? 1 : 0;
      moveHorizontal(h, dir, dt, 1);
      integrateVertical(h, dt);
    });
    if (sim.events.some((e) => e.includes('mio:SET'))) {
      if (setLandX === null) {
        const pred = predictBallTrajectory(sim.ball);
        setLandX = pred.landX;
      }
      setApexY = Math.min(setApexY, sim.ball.y);
    }
    if (res.hitFloor) break;
  }

  assert.ok(setLandX !== null, `Expected Mio to set the ball. Events: ${sim.events.join(', ')}`);
  assert.ok(
    setLandX! >= 360 && setLandX! <= CONFIG.court.netX - 24,
    `Set landing X (${setLandX!.toFixed(1)}) should be cleanly inside left attacking zone near human (${human.x.toFixed(1)})`
  );
  assert.ok(setApexY < CONFIG.court.netTopY - 35, `Set apex (${setApexY.toFixed(1)}) should rise cleanly above net top (${CONFIG.court.netTopY})`);
});

test('5. Human plays Setter (Mio) and sets -> AI Spiker (Hana/Rin) runs approach, jumps, and spikes over net', () => {
  const sim = createSim('mio', 'hard');
  const humanSetter = sim.players.find((p) => p.data.isHuman)!; // Mio
  assert.equal(humanSetter.data.role, 'S');

  // Position human setter under incoming touch-1 pass; AI spikers Hana/Rin ready to attack
  humanSetter.x = 525;
  sim.ball.x = 525;
  sim.ball.y = 485;
  sim.ball.vx = 10;
  sim.ball.vy = 135;
  sim.ball.lastTouchTeam = 'left';
  sim.ball.lastTouchPlayerId = 'rin';
  sim.rules.touchTeam = 'left';
  sim.rules.touchCount = 1;
  sim.lastBallSide = 'left';

  let humanDidSet = false;
  for (let i = 0; i < 220; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt, (h, s, dt) => {
      moveHorizontal(h, 0, dt, 1);
      integrateVertical(h, dt);
      if (!humanDidSet && Math.abs(s.ball.x - h.x) < 60 && Math.abs(s.ball.y - (h.y - 80)) < 85) {
        humanDidSet = true;
        const aiSpiker = s.players.find((m) => m.data.team === 'left' && !m.data.isHuman && m.data.role === 'WS')!;
        const launch = computeSetLaunch(h, s.ball, 'open', false, aiSpiker.x + 85, 0, 0);
        s.ball.vx = launch.vx;
        s.ball.vy = launch.vy;
        s.ball.spin = launch.spin;
        s.ball.lastTouchTeam = 'left';
        s.ball.lastTouchPlayerId = h.data.id;
        s.ball.lastSetStyle = 'open';
        s.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
        s.ball.impulseSeq += 1;
        s.rules = registerBallTouch(s.rules, 'left', false).state;
        s.events.push('left:mio:HUMAN_SET');
      }
    });
    if (sim.leftCrossesNet >= 1 && sim.events.some((e) => e.startsWith('left:') && e.includes('SPIKE'))) {
      break;
    }
    if (res.hitFloor) break;
  }

  assert.equal(humanDidSet, true, 'Human Setter (Mio) should execute Set');
  assert.ok(
    sim.events.some((e) => e.startsWith('left:') && !e.includes('mio') && e.includes('SPIKE')),
    `AI Spiker should jump & spike after human Setter sets! Events: ${sim.events.join(', ')}`
  );
  assert.ok(sim.leftCrossesNet >= 1, 'AI Spiker hit after human Set must cross net into opponent court');
});

test('6. AI continuously receives, sets, and attacks across multiple back-and-forth exchanges', () => {
  const sim = createSim('', 'hard');
  sim.ball.x = 860;
  sim.ball.y = 260;
  sim.ball.vx = -380;
  sim.ball.vy = -300;
  sim.ball.lastTouchTeam = 'right';
  sim.ball.lastTouchPlayerId = 'sora';
  sim.lastBallSide = 'right';

  for (let i = 0; i < 600; i++) {
    const res = stepSimTick(sim, CONFIG.canvas.fixedDt, undefined, true);
    if (res.hitFloor) break;
  }

  const leftSpikes = sim.events.filter((e) => e.startsWith('left:') && e.includes('SPIKE')).length;
  const rightSpikes = sim.events.filter((e) => e.startsWith('right:') && e.includes('SPIKE')).length;
  assert.ok(leftSpikes >= 1 && rightSpikes >= 1, `Expected both teams to execute attacks (L=${leftSpikes}, R=${rightSpikes}). Events: ${sim.events.slice(0, 15).join(', ')}`);
  assert.ok(sim.leftCrossesNet + sim.rightCrossesNet >= 3, `Expected multiple net crossings (${sim.leftCrossesNet}+${sim.rightCrossesNet})`);
});

test('7. PERFECT Spike clears net cleanly, lands in opponent court, and delivers highest power', () => {
  const roster = createMatchRoster('hana');
  const hana = makePlayer(roster.find((c) => c.id === 'hana')!);
  hana.x = 535;
  hana.y = CONFIG.court.floorY - 165;
  hana.grounded = false;
  hana.vx = 280;

  const ballPerfect = createBallEntity(556, hana.y - 115);
  ballPerfect.active = true;
  const perfect = computeAttackLaunch(hana, ballPerfect, 'open', 'PERFECT', 0, 0, 1);

  const ballNormal = createBallEntity(556, hana.y - 115);
  ballNormal.active = true;
  const normal = computeAttackLaunch(hana, ballNormal, 'open', 'NORMAL', 0, 0, 1);

  assert.ok(perfect.speed > normal.speed, `PERFECT (${perfect.speed.toFixed(1)}) must exceed NORMAL (${normal.speed.toFixed(1)})`);

  // Forward-simulate actual ball physics to verify landing in opponent court
  ballPerfect.vx = perfect.vx;
  ballPerfect.vy = perfect.vy;
  ballPerfect.spin = perfect.spin;
  let hitNet = false;
  let landX = 0;
  for (let i = 0; i < 200; i++) {
    const r = stepBallPhysics(ballPerfect, CONFIG.canvas.fixedDt);
    if (r.hitNet) hitNet = true;
    if (r.hitFloor) {
      landX = ballPerfect.x;
      break;
    }
  }
  assert.equal(hitNet, false, 'PERFECT spike should clear net cleanly without hitting net');
  assert.ok(
    landX > CONFIG.court.netX + 30 && landX <= CONFIG.court.rightBoundX,
    `PERFECT spike should land in-bounds on opponent court (landX=${landX.toFixed(1)})`
  );
});

test('8. NORMAL Spike clears net cleanly and lands inside opponent court', () => {
  const roster = createMatchRoster('hana');
  const hana = makePlayer(roster.find((c) => c.id === 'hana')!);
  hana.x = 520;
  hana.y = CONFIG.court.floorY - 155;
  hana.grounded = false;

  const ball = createBallEntity(540, hana.y - 110);
  ball.active = true;
  const normal = computeAttackLaunch(hana, ball, 'open', 'NORMAL', 0, 0, 1);

  ball.vx = normal.vx;
  ball.vy = normal.vy;
  ball.spin = normal.spin;
  let hitNet = false;
  let landX = 0;
  for (let i = 0; i < 220; i++) {
    const r = stepBallPhysics(ball, CONFIG.canvas.fixedDt);
    if (r.hitNet) hitNet = true;
    if (r.hitFloor) {
      landX = ball.x;
      break;
    }
  }

  assert.equal(hitNet, false, 'NORMAL spike should clear the net cleanly');
  assert.ok(
    landX > CONFIG.court.netX + 25 && landX <= CONFIG.court.rightBoundX,
    `NORMAL spike should land in opponent court (landX=${landX.toFixed(1)})`
  );
});

test('9. BAD Spike significantly loses power/accuracy and can fail (clip net or go out)', () => {
  const roster = createMatchRoster('hana');
  const hana = makePlayer(roster.find((c) => c.id === 'hana')!);
  // Low jump / mistimed contact height
  hana.x = 500;
  hana.y = CONFIG.court.floorY - 45;
  hana.grounded = false;

  const ballPerfect = createBallEntity(518, hana.y - 82);
  const perf = computeAttackLaunch(hana, ballPerfect, 'open', 'PERFECT', 0, 0, 1);

  let failCount = 0;
  let badPowerSum = 0;
  const trials = 25;
  for (let t = 0; t < trials; t++) {
    const b = createBallEntity(518, hana.y - 82);
    b.active = true;
    const bad = computeAttackLaunch(hana, b, 'open', 'BAD', 0, 0, 1);
    badPowerSum += bad.speed;
    b.vx = bad.vx;
    b.vy = bad.vy;
    b.spin = bad.spin;
    let hitNet = false;
    let landX = 0;
    for (let i = 0; i < 220; i++) {
      const r = stepBallPhysics(b, CONFIG.canvas.fixedDt);
      if (r.hitNet) hitNet = true;
      if (r.hitFloor) {
        landX = b.x;
        break;
      }
    }
    const failed = hitNet || landX <= CONFIG.court.netX || landX > CONFIG.court.rightBoundX;
    if (failed) failCount += 1;
  }

  const avgBadPower = badPowerSum / trials;
  assert.ok(avgBadPower < perf.speed * 0.72, `BAD spike avg power (${avgBadPower.toFixed(1)}) should be much weaker than PERFECT (${perf.speed.toFixed(1)})`);
  assert.ok(failCount > 0, `Expected mistimed low BAD spikes to occasionally fail (clip net/out), got failCount=${failCount}`);
});

test('10. Cross-court Spike lands sharply inside cross-court zone (closer to net than Straight Spike)', () => {
  const roster = createMatchRoster('hana');
  const hana = makePlayer(roster.find((c) => c.id === 'hana')!);
  // High apex jump above net tape so steep cross-court angle clears net cleanly
  hana.x = 548;
  hana.y = CONFIG.court.floorY - 175;
  hana.grounded = false;

  const simLand = (aimX: number, aimY: number): { landX: number; hitNet: boolean } => {
    const b = createBallEntity(568, hana.y - 122);
    b.active = true;
    const launch = computeAttackLaunch(hana, b, 'open', 'PERFECT', aimX, aimY, 1);
    b.vx = launch.vx;
    b.vy = launch.vy;
    b.spin = launch.spin;
    let hitNet = false;
    for (let i = 0; i < 220; i++) {
      const r = stepBallPhysics(b, CONFIG.canvas.fixedDt);
      if (r.hitNet) hitNet = true;
      if (r.hitFloor) return { landX: b.x, hitNet };
    }
    return { landX: b.x, hitNet };
  };

  const cross = simLand(0, 1); // Down = Cross-court steep angle
  const straight = simLand(1, 0); // Forward = Straight deep angle

  assert.equal(cross.hitNet, false, 'Cross-court spike must clear net');
  assert.equal(straight.hitNet, false, 'Straight spike must clear net');
  assert.ok(
    cross.landX > CONFIG.court.netX + 60 && cross.landX < CONFIG.court.netX + 340,
    `Cross-court spike should land sharply in front/mid cross-court zone (landX=${cross.landX.toFixed(1)})`
  );
  assert.ok(
    cross.landX + 65 < straight.landX,
    `Cross-court (${cross.landX.toFixed(1)}) must land meaningfully closer to net than Straight (${straight.landX.toFixed(1)})`
  );
});

test('11. Block contact applies strictly ONE impulse (no double-impulse across consecutive ticks)', () => {
  const roster = createMatchRoster('hana');
  const blocker = makePlayer(roster.find((c) => c.id === 'rin')!);
  // Blocker jumped above net tape with hands raised
  blocker.x = CONFIG.court.netX - 38;
  blocker.y = CONFIG.court.floorY - 165;
  blocker.grounded = false;
  blocker.blockingActiveTimer = CONFIG.block.activeDuration;

  const box = getBlockHitbox(blocker);
  assert.equal(box.active, true);

  // Incoming spike clearing the net right into the upper portion of the block hitbox
  const ball = createBallEntity(box.x + box.width + 26, box.handTopY + 18);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = -620;
  ball.vy = 20;
  ball.lastTouchTeam = 'right';
  ball.lastTouchPlayerId = 'sora';

  let blockHits = 0;
  for (let i = 0; i < 12; i++) {
    const step = stepBallPhysics(ball, CONFIG.canvas.fixedDt, [blocker]);
    if (step.blockedByPlayer) {
      const reb = resolveBlockContact(step.blockedByPlayer, ball);
      ball.vx = reb.vx;
      ball.vy = reb.vy;
      ball.spin = reb.spin;
      ball.lastTouchTeam = blocker.data.team;
      ball.lastTouchPlayerId = blocker.data.id;
      ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
      ball.impulseSeq += 1;
      blockHits += 1;
    }
  }

  assert.equal(blockHits, 1, `Block must apply strictly 1 impulse (got ${blockHits})`);
  assert.equal(ball.impulseSeq, 1, `impulseSeq must increment exactly once (got ${ball.impulseSeq})`);
  assert.ok(ball.vx > 0, `Blocked ball should rebound cleanly back toward right side (vx=${ball.vx.toFixed(1)})`);
});

test('12. Net collision responds accurately without tunneling even on high-speed spikes', () => {
  // Test A: High-speed horizontal spike directly into middle of net mesh -> must bounce back, NEVER tunnel!
  const ballMesh = createBallEntity(CONFIG.court.netX - 36, CONFIG.court.netTopY + 75);
  ballMesh.active = true;
  ballMesh.vx = 1350;
  ballMesh.vy = 20;

  let hitNet = false;
  let tunneled = false;
  for (let i = 0; i < 15; i++) {
    const r = stepBallPhysics(ballMesh, CONFIG.canvas.fixedDt);
    if (r.hitNet) hitNet = true;
    if (ballMesh.x > CONFIG.court.netX + CONFIG.court.netThickness) tunneled = true;
  }
  assert.equal(hitNet, true, 'High-speed spike into net mesh must detect net collision');
  assert.equal(tunneled, false, 'High-speed spike must NEVER tunnel through net');
  assert.ok(ballMesh.vx < 0, `Ball hitting left side of net mesh must rebound left (vx=${ballMesh.vx.toFixed(1)})`);

  // Test B: Ball clipping top tape of net -> bounces upward/deflects cleanly
  const ballTape = createBallEntity(CONFIG.court.netX - 30, CONFIG.court.netTopY - 8);
  ballTape.active = true;
  ballTape.vx = 520;
  ballTape.vy = 140;
  let tapeHit = false;
  for (let i = 0; i < 12; i++) {
    const r = stepBallPhysics(ballTape, CONFIG.canvas.fixedDt);
    if (r.hitNet) {
      tapeHit = true;
      break;
    }
  }
  assert.equal(tapeHit, true, 'Ball grazing net top tape must register net collision');
});

test('13. Sustained rally reaches at least 20 back-and-forth touches between both teams', () => {
  // Use a deterministic PRNG so sustained rally verification is 100% reproducible (no random BAD-spike flake)
  const origRandom = Math.random;
  let seed = 424242;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    const sim = createSim('', 'hard');
    // Seed clean serve-like entry arc into left court
    sim.ball.x = 1040;
    sim.ball.y = 310;
    sim.ball.vx = -470;
    sim.ball.vy = -340;
    sim.ball.lastTouchTeam = 'right';
    sim.ball.lastTouchPlayerId = 'sora';
    sim.lastBallSide = 'right';

    // Run full 60Hz 3v3 AI rally up to 30 seconds (1800 ticks)
    for (let i = 0; i < 1800; i++) {
      const res = stepSimTick(sim, CONFIG.canvas.fixedDt, undefined, true);
      if (sim.touchesTotal >= 20 && sim.leftCrossesNet >= 3 && sim.rightCrossesNet >= 3) {
        break;
      }
      if (res.hitFloor) {
        break;
      }
    }

    assert.ok(
      sim.touchesTotal >= 20,
      `Expected sustained rally >= 20 touches, got ${sim.touchesTotal} (L->R: ${sim.leftCrossesNet}, R->L: ${sim.rightCrossesNet}). Events: ${sim.events.join(', ')}`
    );
    assert.ok(
      sim.leftCrossesNet >= 2 && sim.rightCrossesNet >= 2,
      `Expected true back-and-forth exchanges across net (L->R=${sim.leftCrossesNet}, R->L=${sim.rightCrossesNet})`
    );
  } finally {
    Math.random = origRandom;
  }
});
