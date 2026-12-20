import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, LEFT_TEAM_CHARACTERS, getCharacterById } from './characters';
import {
  activatePlayerSkill,
  canActivateSkill,
  computeMaxStamina,
  consumeActionStamina,
  consumeArmedSkill,
  getCharacterGameplayModifiers,
  shouldAIActivateSkill,
  sumCharacterAttributes,
  tickCharacterTimersAndStamina,
  validateCharacterBalance,
} from './characterSystem';
import { CONFIG } from './config';
import { createBallEntity, getBlockHitbox, predictBallTrajectory, stepBallPhysics } from './physics';
import {
  computeAttackLaunch,
  computeReceiveLaunch,
  computeServeLaunch,
  computeSetLaunch,
  resolveBlockContact,
} from './mechanics';
import { createInitialRig, updatePlayerRig } from './rig';
import {
  createInitialRulesState,
  evaluateSpikeTiming,
  registerBallTouch,
  resetRallyTouches,
  resolveFloorLanding,
} from './rules';
import { ensureCharState, hasCharacteristic } from './characteristics/index';
import { TeamAICoordinator } from './ai';
import type { CharacterData, PlayerEntity } from './types';

function createPlayer(data: CharacterData, x?: number, y?: number): PlayerEntity {
  const startX = x ?? CONFIG.formation[data.team][data.role];
  const startY = y ?? CONFIG.court.floorY;
  const maxStamina = computeMaxStamina(data);
  return {
    data,
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    facing: data.team === 'left' ? 1 : -1,
    grounded: startY >= CONFIG.court.floorY - 0.5,
    jumpPeakY: startY,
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
    aiTargetX: startX,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(),
  };
}

// ============================================================================
// 1. BALANCE VALIDATION (No Overpowered Characters Allowed)
// ============================================================================
test('All 6 roster characters strictly obey balance limits; overpowered characters are rejected', () => {
  assert.equal(CHARACTERS.length, 6);

  for (const ch of CHARACTERS) {
    const res = validateCharacterBalance(ch);
    assert.equal(
      res.valid,
      true,
      `${ch.name} failed balance validation: ${res.errors.join('; ')}`
    );
    assert.ok(
      res.totalStats <= CONFIG.characterBalance.maxTotalStatBudget,
      `${ch.name} total (${res.totalStats}) exceeded cap`
    );
  }

  // Attempt creating an overpowered character with stat > maxStat (99) & total > 640
  const overpowered: CharacterData = {
    ...CHARACTERS[0],
    id: 'broken_op',
    name: 'BrokenOP',
    attributes: {
      attack: 99,
      defense: 90,
      jump: 95,
      speed: 95,
      technique: 92,
      serve: 94,
      block: 92,
      stamina: 95,
    },
  };
  const opResult = validateCharacterBalance(overpowered);
  assert.equal(opResult.valid, false, 'Overpowered character MUST be rejected');
  assert.ok(opResult.errors.length >= 2);
  assert.ok(sumCharacterAttributes(overpowered.attributes) > CONFIG.characterBalance.maxTotalStatBudget);

  // Attempt creating a zero-cooldown / zero-cost non-passive skill character
  const brokenSkill: CharacterData = {
    ...CHARACTERS[0],
    skill: { ...CHARACTERS[0].skill, isPassive: false, cooldownSec: 0, staminaCost: 0 },
  };
  assert.equal(validateCharacterBalance(brokenSkill).valid, false);
});

// ============================================================================
// 2. ALL 8 ATTRIBUTES & 3 ROLES DIRECTLY AFFECT GAMEPLAY PHYSICS & OUTCOMES
// ============================================================================
test('All 8 character attributes (Attack, Defense, Jump, Speed, Technique, Serve, Block, Stamina) directly impact gameplay', () => {
  const hana = createPlayer(getCharacterById('hana'), CONFIG.court.netX - 95, CONFIG.court.floorY - 165);
  const mio = createPlayer(getCharacterById('mio'), CONFIG.court.netX - 95, CONFIG.court.floorY - 165);
  const rin = createPlayer(getCharacterById('rin'), CONFIG.court.netX - 38, CONFIG.court.floorY - 155);

  const hanaMods = getCharacterGameplayModifiers(hana);
  const mioMods = getCharacterGameplayModifiers(mio);
  const rinMods = getCharacterGameplayModifiers(rin);

  // 1) ATTACK: Hana (ATK 91, WS) spikes noticeably faster with stronger spin than Mio (ATK 66, S)
  const spikeBall = createBallEntity(CONFIG.court.netX - 75, CONFIG.court.netTopY - 68);
  spikeBall.active = true;
  const hanaSpike = computeAttackLaunch(hana, spikeBall, 'open', 'GOOD', 0, 0.5, 1.0, () => 0.5);
  const mioSpike = computeAttackLaunch(mio, spikeBall, 'open', 'GOOD', 0, 0.5, 1.0, () => 0.5);
  assert.ok(hanaSpike.speed > mioSpike.speed + 80, `Hana speed (${hanaSpike.speed}) should exceed Mio (${mioSpike.speed})`);
  assert.ok(hanaSpike.spin > mioSpike.spin);

  // 2) DEFENSE: Hitboxes are identical by stats (heightScale only); Defense improves receive stability/accuracy
  assert.equal(mioMods.defenseReachMult, 1.0);
  assert.equal(hanaMods.defenseReachMult, 1.0);
  assert.ok(mioMods.defenseErrorMult < hanaMods.defenseErrorMult);
  const recvBall = createBallEntity(260, CONFIG.court.floorY - 70);
  const mioRecv = computeReceiveLaunch(mio, recvBall, 450, 'NORMAL', 0, () => 0.95);
  const hanaRecv = computeReceiveLaunch(hana, recvBall, 450, 'NORMAL', 0, () => 0.95);
  assert.ok(Math.abs(mioRecv.vx - hanaRecv.vx) > 2, 'Defense attribute must change receive accuracy trajectory');

  // 3) JUMP: Rin (JMP 92) jumps significantly higher than Mio (JMP 72)
  assert.ok(rinMods.jumpMult > hanaMods.jumpMult && hanaMods.jumpMult > mioMods.jumpMult);

  // 4) SPEED: Mio (SPD 86) runs faster and animates snappier than Rin (SPD 70)
  assert.ok(mioMods.speedMult > hanaMods.speedMult && hanaMods.speedMult > rinMods.speedMult);
  assert.ok(mioMods.animSpeedMult > rinMods.animSpeedMult);

  // 5) TECHNIQUE: Mio (TEC 94, S) gets wider Perfect spike timing window & tighter set precision than Rin (TEC 72)
  assert.ok(mioMods.timingWindowMult > rinMods.timingWindowMult);
  assert.ok(mioMods.accuracyNoiseMult < rinMods.accuracyNoiseMult);
  assert.equal(mioMods.setReachMult, 1.0);
  assert.equal(hanaMods.setReachMult, 1.0);
  // Boundary timing check: vy=152 is PERFECT for high-Technique Mio, but only GOOD for low-Technique Rin!
  assert.equal(evaluateSpikeTiming(152, 260, 250, mioMods.timingWindowMult), 'PERFECT');
  assert.equal(evaluateSpikeTiming(152, 260, 250, rinMods.timingWindowMult), 'GOOD');

  // 6) SERVE: Hana (SRV 85) serves faster than Rin (SRV 70)
  assert.ok(hanaMods.serveSpeedMult > rinMods.serveSpeedMult);
  const srvBall = createBallEntity(CONFIG.court.serveLeftX + 18, CONFIG.court.floorY - 115);
  const hanaSrv = computeServeLaunch(hana, srvBall, 'jump', 'PERFECT', 0, 0, () => 0.5);
  const rinSrv = computeServeLaunch(rin, srvBall, 'jump', 'PERFECT', 0, 0, () => 0.5);
  assert.ok(Math.hypot(hanaSrv.vx, hanaSrv.vy) > Math.hypot(rinSrv.vx, rinSrv.vy));

  // 7) BLOCK: Base block hitbox scales strictly by visible character heightScale (no extra reach padding); Block stat strengthens rebound
  rin.grounded = false;
  rin.blockingActiveTimer = 0.35;
  hana.x = CONFIG.court.netX - 38;
  hana.grounded = false;
  hana.blockingActiveTimer = 0.35;
  const rinBox = getBlockHitbox(rin);
  const hanaBox = getBlockHitbox(hana);
  assert.ok(Math.abs(rinBox.height / rin.data.heightScale - hanaBox.height / hana.data.heightScale) < 0.01);
  assert.ok(Math.abs(rinBox.width / rin.data.heightScale - hanaBox.width / hana.data.heightScale) < 0.01);

  const incomingBall = createBallEntity(CONFIG.court.netX + 6, CONFIG.court.netTopY - 25);
  incomingBall.vx = -960;
  incomingBall.vy = 160;
  rin.vy = -20;
  hana.vy = -20;
  const rinBlock = resolveBlockContact(rin, incomingBall, () => 0.5);
  const hanaBlock = resolveBlockContact(hana, incomingBall, () => 0.5);
  assert.ok(Math.abs(rinBlock.vx) > Math.abs(hanaBlock.vx), 'Higher Block stat must produce stronger rebound');

  // 8) STAMINA: Mio (STA 86) has larger stamina pool, lower drain, faster regen; fatigue reduces speed/jump
  assert.ok(mio.maxStamina > hana.maxStamina);
  assert.ok(mioMods.staminaDrainMult < hanaMods.staminaDrainMult);
  assert.ok(mioMods.staminaRegenMult > hanaMods.staminaRegenMult);

  const freshSpeed = hanaMods.speedMult;
  const freshJump = hanaMods.jumpMult;
  hana.stamina = 0; // Exhausted
  const tiredMods = getCharacterGameplayModifiers(hana);
  assert.ok(tiredMods.fatigueRatio > 0.9);
  assert.ok(tiredMods.speedMult < freshSpeed * 0.92, 'Exhausted player must slow down');
  assert.ok(tiredMods.jumpMult < freshJump * 0.92, 'Exhausted player must jump lower');
});

// ============================================================================
// 3. ANIMATION DECOUPLING (Anticipation / Execution / Recovery never move ball!)
// ============================================================================
test('Character skeletal animation blending and skill poses NEVER alter ball or player physics coordinates', () => {
  const hana = createPlayer(getCharacterById('hana'), 480, CONFIG.court.floorY - 120);
  hana.grounded = false;
  hana.vx = 180;
  hana.vy = -90;
  const ball = createBallEntity(510, 320);
  ball.vx = 620;
  ball.vy = -120;

  const snap = { bx: ball.x, by: ball.y, bvx: ball.vx, bvy: ball.vy, px: hana.x, py: hana.y };

  // Step through anticipation -> execution -> recovery & skill pose
  const phases: Array<PlayerEntity['actionAnimPhase']> = ['anticipation', 'execution', 'recovery'];
  for (const phase of phases) {
    hana.actionAnimKind = 'spike';
    hana.actionAnimPhase = phase;
    hana.spikePhase = phase === 'anticipation' ? 'windup' : phase === 'execution' ? 'swing' : 'follow';
    for (let i = 0; i < 6; i++) {
      updatePlayerRig(hana, CONFIG.canvas.fixedDt);
    }
  }
  const rin = createPlayer(getCharacterById('rin'), 480, CONFIG.court.floorY - 120);
  activatePlayerSkill(rin);
  for (let i = 0; i < 10; i++) {
    updatePlayerRig(rin, CONFIG.canvas.fixedDt);
  }

  // Ball & player physical coordinates must remain 100% untouched by animation updates
  assert.equal(ball.x, snap.bx);
  assert.equal(ball.y, snap.by);
  assert.equal(ball.vx, snap.bvx);
  assert.equal(ball.vy, snap.bvy);
  assert.equal(hana.x, snap.px);
  assert.equal(hana.y, snap.py);
  assert.ok(rin.rig.skillAuraIntensity > 0.3, 'Skill aura visual must engage during skill animation');
});

// ============================================================================
// 4. ALL 6 CORE CHARACTERS' CHARACTERISTICS MECHANICALLY VERIFIED
// ============================================================================
test('All 6 core characters execute data-driven Characteristics with measurable gameplay bonuses', () => {
  // 1) Hana: Crimson Impact (quick_set_bonus -> boosts Quick/Fast set spikes & steepens angle)
  const hana = createPlayer(getCharacterById('hana'), CONFIG.court.netX - 90, CONFIG.court.floorY - 175);
  const openBall = createBallEntity(CONFIG.court.netX - 70, CONFIG.court.netTopY - 72);
  const quickBall = createBallEntity(CONFIG.court.netX - 70, CONFIG.court.netTopY - 72);
  quickBall.lastSetStyle = 'quick';
  const baseHanaSpike = computeAttackLaunch(hana, openBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
  const quickHanaSpike = computeAttackLaunch(hana, quickBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
  assert.ok(quickHanaSpike.speed > baseHanaSpike.speed + 50, 'Hana quick_set_bonus must boost quick-set spike speed');
  assert.equal(hasCharacteristic(hana, 'quick_set_bonus'), true);

  // 2) Mio: Blue Tempo (quick_set_bonus on Setter -> faster quick set & teamTempoOnSet teammate buff)
  const mio = createPlayer(getCharacterById('mio'), CONFIG.court.netX - 155, CONFIG.court.floorY);
  const setBall = createBallEntity(mio.x + 12, mio.y - 90);
  const openSet = computeSetLaunch(mio, setBall, 'open', false, CONFIG.court.netX - 78, 0, 0);
  const quickSet = computeSetLaunch(mio, setBall, 'quick', false, CONFIG.court.netX - 78, 0, 0);
  assert.ok(Math.abs(quickSet.vx) > Math.abs(openSet.vx), 'Mio quick set must deliver faster horizontal tempo');
  assert.equal(getCharacterGameplayModifiers(mio).attackMult > 0, true);

  // Verify teammate tempo buff boosts Rin's quick attack
  const rinAttacker = createPlayer(getCharacterById('rin'), CONFIG.court.netX - 75, CONFIG.court.floorY - 170);
  const baseRinQuick = computeAttackLaunch(rinAttacker, openBall, 'quick', 'GOOD', 0, 0.3, 1.0, () => 0.5);
  rinAttacker.teamTempoBuffTimer = CONFIG.skills.blueTempoBuffDuration;
  const buffedRinQuick = computeAttackLaunch(rinAttacker, openBall, 'quick', 'GOOD', 0, 0.3, 1.0, () => 0.5);
  assert.ok(buffedRinQuick.speed > baseRinQuick.speed + 60, 'Teammate tempo buff must empower Quick Attack');

  // 3) Rin: Shadow Wall (rally_buff toggle + ace_blocker_stack)
  const rin = createPlayer(getCharacterById('rin'), CONFIG.court.netX - 38, CONFIG.court.floorY - 150);
  rin.grounded = false;
  rin.blockingActiveTimer = 0.35;
  const baseRinBox = getBlockHitbox(rin);
  assert.equal(activatePlayerSkill(rin), true);
  assert.equal(ensureCharState(rin).rallyActive, true);
  const wallRinBox = getBlockHitbox(rin);
  assert.ok(wallRinBox.height > baseRinBox.height * 1.1, 'Shadow Wall rally_buff must expand block hitbox height');
  assert.ok(wallRinBox.width > baseRinBox.width * 1.05, 'Shadow Wall rally_buff must expand block hitbox width');

  // 4) Sora: Scarlet Meteor (midair_hold_charge + height_threshold_spike + directional_cut_spike)
  const sora = createPlayer(getCharacterById('sora'), CONFIG.court.netX + 90, CONFIG.court.floorY - 175);
  sora.grounded = false;
  const oppBall = createBallEntity(CONFIG.court.netX + 70, CONFIG.court.netTopY - 72);
  const baseSoraSpike = computeAttackLaunch(sora, oppBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
  ensureCharState(sora).midairChargeRatio = 0.95;
  ensureCharState(sora).gauge = 0.95;
  const meteorSpike = computeAttackLaunch(sora, oppBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
  assert.ok(meteorSpike.speed > baseSoraSpike.speed + 60, 'Scarlet Meteor midair charge must boost rival spike speed');

  // 5) Yuki: Frost Orchestrator (far_stable_toss + quick_set_bonus + read_block)
  const yuki = createPlayer(getCharacterById('yuki'), CONFIG.court.netX + 155, CONFIG.court.floorY);
  assert.equal(hasCharacteristic(yuki, 'far_stable_toss'), true);
  assert.equal(hasCharacteristic(yuki, 'read_block'), true);
  assert.equal(getCharacterGameplayModifiers(yuki).timingWindowMult > 1.0, true);

  // 6) Kaya: Iron Aegis (rally_buff + solid_blocking + block_evasion)
  const kaya = createPlayer(getCharacterById('kaya'), CONFIG.court.netX + 38, CONFIG.court.floorY - 150);
  assert.equal(hasCharacteristic(kaya, 'block_evasion'), true);
  kaya.grounded = false;
  kaya.blockingActiveTimer = 0.35;
  kaya.vy = -25;
  const baseKayaBox = getBlockHitbox(kaya);
  const leftSpike = createBallEntity(CONFIG.court.netX - 6, CONFIG.court.netTopY - 24);
  leftSpike.vx = 980;
  leftSpike.vy = 150;
  const baseKayaBlock = resolveBlockContact(kaya, leftSpike, () => 0.5);
  assert.equal(activatePlayerSkill(kaya), true);
  const aegisBox = getBlockHitbox(kaya);
  const aegisBlock = resolveBlockContact(kaya, leftSpike, () => 0.5);
  assert.ok(aegisBox.height > baseKayaBox.height * 1.1, 'Iron Aegis rally_buff must enlarge rival block hitbox');
  assert.ok(Math.abs(aegisBlock.vx) > Math.abs(baseKayaBlock.vx) + 15, 'Iron Aegis must increase block rebound force');

  // Verify Rin cannot double-activate rally_buff while already active in the same rally
  assert.equal(canActivateSkill(rin), false);
});

// ============================================================================
// 5. CHARACTER SWITCHING + CHARACTERISTIC SKILLS VERIFIED INSIDE LIVE 3V3 MATCHES
// ============================================================================
test('Switching selected character (Hana / Mio / Rin) runs error-free matches and triggers Characteristic rally skills', () => {
  const dt = CONFIG.canvas.fixedDt;
  const skillsTriggeredInMatches = new Set<string>();

  for (const selected of LEFT_TEAM_CHARACTERS) {
    const players = CHARACTERS.map((raw) =>
      createPlayer({
        ...raw,
        // Mark selected player as controlled while letting AI drive match simulation cleanly
        isHuman: false,
      })
    );
    const chosenIndex = LEFT_TEAM_CHARACTERS.findIndex((c) => c.id === selected.id);
    assert.ok(chosenIndex >= 0);

    const ai = new TeamAICoordinator();
    let rules = createInitialRulesState('left');
    rules.leftServerIndex = chosenIndex;
    const ball = createBallEntity(CONFIG.court.serveLeftX, CONFIG.court.floorY - 120);

    let rallies = 0;
    while (rules.winner === null && rallies < 60) {
      rallies++;
      rules = resetRallyTouches(rules);
      ai.reset();
      for (const p of players) {
        p.x = CONFIG.formation[p.data.team][p.data.role];
        p.y = CONFIG.court.floorY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = true;
        p.actionCooldown = 0;
        p.blockingActiveTimer = 0;
        p.stamina = p.maxStamina;
        p.skillCooldown = Math.max(0, p.skillCooldown - 4);
      }

      const teamPlayers = players.filter((p) => p.data.team === rules.servingTeam);
      const srvIdx = rules.servingTeam === 'left' ? rules.leftServerIndex : rules.rightServerIndex;
      const server = teamPlayers[srvIdx % teamPlayers.length];
      server.x = rules.servingTeam === 'left' ? CONFIG.court.serveLeftX : CONFIG.court.serveRightX;
      ball.x = server.x + (rules.servingTeam === 'left' ? 18 : -18);
      ball.y = server.y - 115;
      ball.active = true;
      ball.inPlay = true;
      ball.lastTouchTeam = rules.servingTeam;
      ball.lastTouchPlayerId = server.data.id;
      ball.lastSetStyle = null;
      ball.isServeBall = true;

      const srv = computeServeLaunch(server, ball, ai.chooseAIServeType(server, 'normal'), 'GOOD', 0, 0);
      ball.vx = srv.vx;
      ball.vy = srv.vy;
      ball.spin = srv.spin;
      ball.isFloatServe = srv.isFloatServe;

      for (let step = 0; step < 22 * 60; step++) {
        const pred = predictBallTrajectory(ball);
        ai.assignTeamResponders(players, ball, pred, rules, 'normal');

        for (const p of players) {
          if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
          if (p.blockingActiveTimer > 0) p.blockingActiveTimer = Math.max(0, p.blockingActiveTimer - dt);
          tickCharacterTimersAndStamina(p, dt, true);

          const dec = ai.updatePlayerAI(p, players, ball, pred, rules, 'normal', dt);
          if (shouldAIActivateSkill(p, ball, rules, dec.actionType) && activatePlayerSkill(p)) {
            skillsTriggeredInMatches.add(p.data.id);
          }

          const mods = getCharacterGameplayModifiers(p);
          const maxSpd = CONFIG.physics.playerBaseSpeed * mods.speedMult;
          if (dec.moveDir !== 0) {
            p.vx = Math.max(-maxSpd, Math.min(maxSpd, p.vx + dec.moveDir * CONFIG.physics.playerAccelGround * dt));
          } else {
            p.vx *= 0.72;
          }
          if (dec.wantsJump && p.grounded) {
            p.vy = -CONFIG.physics.playerBaseJumpVel * mods.jumpMult;
            p.grounded = false;
            consumeActionStamina(p, 'jump');
          }
          if (!p.grounded) p.vy += CONFIG.physics.playerGravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y >= CONFIG.court.floorY) {
            p.y = CONFIG.court.floorY;
            p.vy = 0;
            p.grounded = true;
          }

          const minX =
            p.data.team === 'left'
              ? CONFIG.court.outMarginLeft + 24
              : CONFIG.court.netX + CONFIG.court.playerNetBuffer;
          const maxX =
            p.data.team === 'left'
              ? CONFIG.court.netX - CONFIG.court.playerNetBuffer
              : CONFIG.court.outMarginRight - 24;
          p.x = Math.max(minX, Math.min(maxX, p.x));

          if (dec.actionType === 'BLOCK') {
            p.blockingActiveTimer = CONFIG.block.activeDuration;
            p.actionCooldown = CONFIG.actions.cooldown;
            consumeActionStamina(p, 'block');
          } else if (dec.actionType && p.actionCooldown <= 0) {
            const touchOut = registerBallTouch(rules, p.data.team, false);
            rules = touchOut.state;
            if (touchOut.fault) break;

            ball.isServeBall = false;
            ball.isFloatServe = false;
            ball.lastTouchTeam = p.data.team;
            ball.lastTouchPlayerId = p.data.id;
            p.actionCooldown = CONFIG.actions.cooldown;

            if (dec.actionType === 'RECEIVE') {
              consumeActionStamina(p, 'receive');
              const setter = players.find((m) => m.data.team === p.data.team && m.data.role === 'S');
              const r = computeReceiveLaunch(p, ball, setter ? setter.x : CONFIG.formation[p.data.team].S, dec.grade, dec.aimXBias);
              ball.vx = r.vx;
              ball.vy = r.vy;
              ball.spin = r.spin;
            } else if (dec.actionType === 'SET') {
              consumeActionStamina(p, 'set');
              const isThird = rules.touchTeam === p.data.team && rules.touchCount >= 3;
              const s = computeSetLaunch(p, ball, dec.setStyle, isThird, null, dec.aimXBias, dec.aimYBias);
              if (hasCharacteristic(p, 'quick_set_bonus') && (s.setStyle === 'quick' || s.setStyle === 'fast')) {
                for (const mate of players) {
                  if (mate.data.team === p.data.team && mate.data.id !== p.data.id) {
                    mate.teamTempoBuffTimer = CONFIG.skills.blueTempoBuffDuration;
                  }
                }
              }
              ball.vx = s.vx;
              ball.vy = s.vy;
              ball.spin = s.spin;
              ball.lastSetStyle = s.setStyle;
            } else if (dec.actionType === 'SPIKE') {
              consumeActionStamina(p, 'spike');
              const sp = computeAttackLaunch(p, ball, dec.attackType, dec.grade, dec.aimXBias, dec.aimYBias, 0.94);
              p.teamTempoBuffTimer = 0;
              ball.vx = sp.vx;
              ball.vy = sp.vy;
              ball.spin = sp.spin;
            }
          }
        }

        if (rules.lastFaultReason === 'FOUR_TOUCHES' && rules.touchCount > 3) break;

        const bRes = stepBallPhysics(ball, dt, players);
        assert.ok(!Number.isNaN(ball.x) && !Number.isNaN(ball.y), 'Ball physics must never produce NaN');

        if (bRes.blockedByPlayer) {
          const blk = bRes.blockedByPlayer;
          const res = resolveBlockContact(blk, ball);
          rules = registerBallTouch(rules, blk.data.team, true).state;
          ball.vx = res.vx;
          ball.vy = res.vy;
          ball.spin = res.spin;
          ball.lastTouchTeam = blk.data.team;
          ball.lastTouchPlayerId = blk.data.id;
          blk.actionCooldown = CONFIG.actions.cooldown;
          blk.blockingActiveTimer = 0;
        }

        if (bRes.hitFloor) {
          rules = resolveFloorLanding(rules, ball.x, ball.lastTouchTeam).state;
          // Reset rally-active flags cleanly at point end
          for (const pl of players) {
            ensureCharState(pl).rallyActive = false;
          }
          break;
        }
      }
    }

    assert.ok(
      rules.winner === 'left' || rules.winner === 'right',
      `Match starting with ${selected.name} must complete cleanly`
    );
  }

  // Verify toggle-rally defenders (Rin Shadow Wall & Kaya Iron Aegis) triggered during live matches
  for (const cid of ['rin', 'kaya']) {
    assert.ok(
      skillsTriggeredInMatches.has(cid),
      `Expected character '${cid}' rally skill to trigger during live 3v3 matches; triggered=[${[...skillsTriggeredInMatches].join(', ')}]`
    );
  }
});
