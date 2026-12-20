import {
  canTriggerDoubleAirSwing,
  ensureCharState,
  evaluateAiApproachGauge,
  findCharacteristic,
  getPlayerKit,
  getSpecNum,
  hasCharacteristic,
  shouldTriggerBlockEvasion,
  shouldTriggerSetterDumpGap,
} from './characteristics/index.ts';
import { AI_CONFIG, CONFIG, HITBOX } from './config.ts';
import { getConditionGameplayModifiers } from './conditionSystem.ts';
import { getCharacterGameplayModifiers, shouldAIActivateSkill } from './characterSystem.ts';
import { computeEffectiveAirGravity, computeSpikeJumpVelocity } from './jumpController.ts';
import { getPlayerHitboxes, sweptSegmentToPointDistance } from './physics.ts';
import { getSetterPersonality } from './setterPersonality.ts';
import type {
  AIMissReason,
  AIMissRecord,
  AttackType,
  BallEntity,
  BallPrediction,
  BallReservation,
  Difficulty,
  MatchRulesState,
  PlayerEntity,
  ServeType,
  SetStyle,
  TacticalDuty,
  TacticalPhase,
  TeamPlayStyle,
  TeamSide,
  TeamTacticalDebugInfo,
  TimingGrade,
} from './types';

// Volleyball Tactical AI Coordinator:
// 1. Central Team Coordinator per team with explicit TacticalPhase (DEFENSE / RECEIVE / SET / ATTACK / SUPPORT),
//    explicit TacticalDuty per player (RECEIVER / SETTER / ATTACKER / BLOCKER / SUPPORT), and
//    a strict single-owner BallReservation system with timeout, reachability checks, and auto-handoff.
// 2. Physically accurate air-intercept jump timing + windup lead prediction for Spike (A1),
//    continuous Float tracking, near-out anticipation, velocity-scaled Receive & early reliable Dive (A2),
//    and height-aware Set vs forearm Bump on Touch 2 & grounded Touch 3 (A3).
// 3. Tactical offense/defense/serve targeting across all 5 TeamPlayStyles (Balanced, Power Ace,
//    Quick Tempo, Iron Wall, Tricky Finesse) with fairness enforced (zero hitbox advantage, no input reading).

export interface AIDecision {
  moveDir: -1 | 0 | 1;
  wantsJump: boolean;
  wantsDive: boolean;
  wantsSkill: boolean;
  actionType: 'RECEIVE' | 'DIVE' | 'SET' | 'SPIKE' | 'BLOCK' | null;
  attackType: AttackType;
  setStyle: SetStyle;
  aimXBias: number; // -1..1
  aimYBias: number; // -1..1
  grade: TimingGrade;
}

export interface OpponentGapAnalysis {
  frontGapScore: number; // Tip zone right behind net/blockers
  midGapScore: number; // Cross-court mid-court zone
  deepGapScore: number; // Straight-line deep backcourt zone
  bestZone: 'front' | 'mid' | 'deep';
  blockerAirborne: boolean;
  frontMinDefenderDist: number;
  midMinDefenderDist: number;
  deepMinDefenderDist: number;
}

export interface AttackHabitSample {
  category: 'tip' | 'mid' | 'deep';
  direction: 'short' | 'cross' | 'line';
  landX: number;
}

export interface AttackHabitMemory {
  sampleCount: number;
  tipWeight: number;
  midWeight: number;
  deepWeight: number;
  crossWeight: number;
  lineWeight: number;
  lastLandX: number | null;
}

export interface TeamFrameSnapshot {
  team: TeamSide;
  primaryOwnerId: string | null;
  blockerId: string | null;
  coverId: string | null;
  supportId: string | null;
  humanApproaching: boolean;
  adaptiveShiftPx: number;
}

export interface AttackThreatRead {
  spiker: PlayerEntity | null;
  predictedStyle: 'quick' | 'pipe' | 'cross' | 'straight' | 'tip';
  recommendedBlockOffset: number;
  recommendedCoverX: number;
}

export interface AirInterceptResult {
  x: number;
  y: number;
  time: number;
  descending: boolean;
  peakX: number;
  peakY: number;
  peakTime: number;
}

export interface JumpProfileEstimate {
  apexHandY: number;
  peakFeetY: number;
  timeToApex: number;
  timeToTargetY: number;
}

/**
 * Human-like AI Blocker reaction delay after opposing spiker takeoff (115–190ms).
 * Enables authentic The-Spike-style Block Baiting (fake jumps, feints, tips, delayed spikes).
 */
export function getBlockReactionDelaySec(
  difficulty: Difficulty,
  style: TeamPlayStyle = 'balanced'
): number {
  const base = difficulty === 'hard' ? 0.115 : difficulty === 'normal' ? 0.15 : 0.19;
  return style === 'iron_wall' ? base * 0.82 : base;
}

export class TeamAICoordinator {
  private reservationByTeam: Record<TeamSide, BallReservation | null> = {
    left: null,
    right: null,
  };
  private responderIdByTeam: Record<TeamSide, string | null> = {
    left: null,
    right: null,
  };
  private receiverIdByTeam: Record<TeamSide, string | null> = {
    left: null,
    right: null,
  };
  private blockerIdByTeam: Record<TeamSide, string | null> = {
    left: null,
    right: null,
  };
  private attackerIdByTeam: Record<TeamSide, string | null> = {
    left: null,
    right: null,
  };
  private playStyleByTeam: Record<TeamSide, TeamPlayStyle> = {
    left: 'balanced',
    right: 'balanced',
  };
  private predictedNoiseByPlayer: Map<string, number> = new Map();
  private lastBallSignature: string = '';
  private tacticalCycleCounter: Record<TeamSide, number> = { left: 0, right: 0 };
  private ignoredOutBallByTeam: Record<TeamSide, boolean> = { left: false, right: false };
  private spikerJumpAgeByTeam: Record<TeamSide, number> = { left: 0, right: 0 };
  private jumpAgeByPlayerId: Map<string, number> = new Map();
  private coverIdByTeam: Record<TeamSide, string | null> = { left: null, right: null };
  private frameSnapshotByTeam: Record<TeamSide, TeamFrameSnapshot | null> = {
    left: null,
    right: null,
  };
  private attackHabitByTeam: Record<TeamSide, AttackHabitMemory> = {
    left: this.createEmptyHabitMemory(),
    right: this.createEmptyHabitMemory(),
  };
  private teamShieldRatioByTeam: Record<TeamSide, number> = { left: 1, right: 1 };
  private missLog: AIMissRecord[] = [];
  private tacticalDebug: Record<TeamSide, TeamTacticalDebugInfo> = {
    left: this.createDefaultDebugInfo('left'),
    right: this.createDefaultDebugInfo('right'),
  };

  private createEmptyHabitMemory(): AttackHabitMemory {
    return {
      sampleCount: 0,
      tipWeight: 0,
      midWeight: 0,
      deepWeight: 0,
      crossWeight: 0,
      lineWeight: 0,
      lastLandX: null,
    };
  }

  private createDefaultDebugInfo(team: TeamSide): TeamTacticalDebugInfo {
    return {
      team,
      tacticalPhase: 'SUPPORT',
      receiverId: null,
      blockerId: null,
      attackerId: null,
      reservationOwnerId: null,
      reservationDuty: null,
      reservationTimeLeft: 0,
      setterTargetX: CONFIG.formation[team].S,
      predictedLandX: CONFIG.court.netX + (team === 'left' ? -220 : 220),
      plannedAttack: 'open',
      plannedSet: 'open',
      tacticNote: 'Đội hình chuẩn bị',
      lastMissReason: undefined,
    };
  }

  public reset(): void {
    this.reservationByTeam.left = null;
    this.reservationByTeam.right = null;
    this.responderIdByTeam.left = null;
    this.responderIdByTeam.right = null;
    this.receiverIdByTeam.left = null;
    this.receiverIdByTeam.right = null;
    this.blockerIdByTeam.left = null;
    this.blockerIdByTeam.right = null;
    this.attackerIdByTeam.left = null;
    this.attackerIdByTeam.right = null;
    this.ignoredOutBallByTeam.left = false;
    this.ignoredOutBallByTeam.right = false;
    this.spikerJumpAgeByTeam.left = 0;
    this.spikerJumpAgeByTeam.right = 0;
    this.jumpAgeByPlayerId.clear();
    this.coverIdByTeam.left = null;
    this.coverIdByTeam.right = null;
    this.frameSnapshotByTeam.left = null;
    this.frameSnapshotByTeam.right = null;
    this.teamShieldRatioByTeam.left = 1;
    this.teamShieldRatioByTeam.right = 1;
    this.predictedNoiseByPlayer.clear();
    this.lastBallSignature = '';
    this.tacticalDebug.left = this.createDefaultDebugInfo('left');
    this.tacticalDebug.right = this.createDefaultDebugInfo('right');
  }

  /**
   * Clears match-scoped opponent attack habit memory when starting a brand-new match.
   */
  public resetMatchMemory(): void {
    this.attackHabitByTeam.left = this.createEmptyHabitMemory();
    this.attackHabitByTeam.right = this.createEmptyHabitMemory();
  }

  /**
   * Records one actually executed attack from `attackingTeam` for in-match tactical adaptation.
   * Applies 15% decay to prior history before adding the new sample. Ignored during replay playback.
   */
  public recordExecutedAttack(
    attackingTeam: TeamSide,
    sample: AttackHabitSample,
    isReplay: boolean = false
  ): void {
    if (isReplay) return;
    const mem = this.attackHabitByTeam[attackingTeam];
    const decay = AI_CONFIG.adaptation.historyDecayFactor;
    mem.tipWeight *= decay;
    mem.midWeight *= decay;
    mem.deepWeight *= decay;
    mem.crossWeight *= decay;
    mem.lineWeight *= decay;

    if (sample.category === 'tip') mem.tipWeight += 1;
    else if (sample.category === 'deep') mem.deepWeight += 1;
    else mem.midWeight += 1;

    if (sample.direction === 'line') mem.lineWeight += 1;
    else if (sample.direction === 'cross') mem.crossWeight += 1;

    mem.sampleCount += 1;
    mem.lastLandX = sample.landX;
  }

  public getAttackHabitMemory(attackingTeam: TeamSide): Readonly<AttackHabitMemory> {
    return { ...this.attackHabitByTeam[attackingTeam] };
  }

  public getTeamFrameSnapshot(team: TeamSide): Readonly<TeamFrameSnapshot> | null {
    return this.frameSnapshotByTeam[team];
  }

  public getPlayerJumpAge(playerId: string): number {
    return this.jumpAgeByPlayerId.get(playerId) ?? 0;
  }

  /**
   * Resolves effective tactical difficulty independently for teammate AI ('left')
   * so changing opponent difficulty never weakens human's teammates.
   */
  private resolveEffectiveDifficulty(team: TeamSide, opponentDifficulty: Difficulty): Difficulty {
    return team === 'left' ? 'normal' : opponentDifficulty;
  }

  /**
   * Computes bounded defensive waiting-position shift (<= 8% half-court width)
   * based on opponent's repeated attack tendencies after >= 3 observed samples.
   * Positive = shift deeper toward baseline; negative = creep forward toward net.
   */
  public getAdaptiveDefenseShiftPx(defendingTeam: TeamSide, difficulty: Difficulty): number {
    const oppTeam: TeamSide = defendingTeam === 'left' ? 'right' : 'left';
    const mem = this.attackHabitByTeam[oppTeam];
    if (mem.sampleCount < AI_CONFIG.adaptation.minSamplesToAdapt) {
      return 0;
    }
    const total = mem.tipWeight + mem.midWeight + mem.deepWeight;
    if (total <= 1e-4) return 0;

    const deepShare = mem.deepWeight / total;
    const tipShare = mem.tipWeight / total;
    // Signed bias in [-1, 1]: repeated deep hits shift back (+), repeated tips shift forward (-)
    const rawBias = Math.max(-1, Math.min(1, (deepShare - tipShare) * 1.45));
    if (Math.abs(rawBias) < 0.14) return 0;

    const effDiff = this.resolveEffectiveDifficulty(defendingTeam, difficulty);
    const diffScale = AI_CONFIG.adaptation.difficultyAdaptScale[effDiff];
    const halfCourtW = CONFIG.court.rightBoundX - CONFIG.court.netX;
    const maxShiftPx = halfCourtW * AI_CONFIG.adaptation.maxWaitShiftHalfCourtRatio;
    return rawBias * maxShiftPx * diffScale;
  }

  public clearMissLog(): void {
    this.missLog.length = 0;
  }

  public setTeamShieldRatios(leftRatio: number, rightRatio: number): void {
    this.teamShieldRatioByTeam.left = Math.max(0, Math.min(1, Number.isFinite(leftRatio) ? leftRatio : 1));
    this.teamShieldRatioByTeam.right = Math.max(0, Math.min(1, Number.isFinite(rightRatio) ? rightRatio : 1));
  }

  public getTeamShieldRatio(team: TeamSide): number {
    return this.teamShieldRatioByTeam[team];
  }

  public getSpikerJumpAge(team: TeamSide): number {
    return this.spikerJumpAgeByTeam[team];
  }

  /**
   * Releases any active AI reservation/role lock targeting `playerId` when a human
   * switches into this character mid-rally so control hands off with zero hitch.
   */
  public releasePlayerOverride(playerId: string): void {
    const teams: TeamSide[] = ['left', 'right'];
    for (const team of teams) {
      if (this.reservationByTeam[team]?.playerId === playerId) {
        this.reservationByTeam[team] = null;
      }
      if (this.responderIdByTeam[team] === playerId) this.responderIdByTeam[team] = null;
      if (this.receiverIdByTeam[team] === playerId) this.receiverIdByTeam[team] = null;
      if (this.blockerIdByTeam[team] === playerId) this.blockerIdByTeam[team] = null;
      if (this.attackerIdByTeam[team] === playerId) this.attackerIdByTeam[team] = null;
    }
  }

  public getMissLog(): readonly AIMissRecord[] {
    return this.missLog;
  }

  private pushMissRecord(record: AIMissRecord): void {
    this.missLog.push(record);
    if (this.missLog.length > AI_CONFIG.debug.maxMissLogEntries) {
      this.missLog.shift();
    }
    this.tacticalDebug[record.team].lastMissReason = `${record.playerName}: ${record.reason} (${record.detail})`;
  }

  /**
   * Logs why an AI spike swing whiffed during contact_window (for F3 debug & diagnostics).
   */
  public recordSwingWhiff(player: PlayerEntity, ball: BallEntity): void {
    if (player.data.isHuman) return;
    const hb = getPlayerHitboxes(player);
    const dy = ball.y - hb.spikeHand.y;
    const dx = Math.abs(ball.x - hb.spikeHand.x);
    let reason: AIMissReason = 'whiff_swing';
    if (dy > 42 && player.vy >= -80) {
      reason = 'late_jump';
    } else if (dy < -42 && player.vy > 40) {
      reason = 'early_jump';
    } else if (dx > ball.radius + hb.spikeHand.radius + 20) {
      reason = 'out_of_reach';
    }
    this.pushMissRecord({
      team: player.data.team,
      playerId: player.data.id,
      playerName: player.data.name,
      phase: 'ATTACK',
      reason,
      detail: `dx=${Math.round(dx)} dy=${Math.round(dy)} pVy=${Math.round(player.vy)}`,
      ballX: ball.x,
      ballY: ball.y,
    });
  }

  /**
   * Diagnoses and records why an AI team let an in-bounds ball hit the floor (for F3 debug & benchmark).
   */
  public recordFloorMiss(
    landedTeam: TeamSide,
    ball: BallEntity,
    players: readonly PlayerEntity[],
    rules: MatchRulesState
  ): AIMissRecord | null {
    const teamPlayers = players.filter((p) => p.data.team === landedTeam && !p.data.isHuman);
    if (teamPlayers.length === 0) return null;

    const myTouches = rules.touchTeam === landedTeam ? rules.touchCount : 0;
    const phase: TacticalPhase = myTouches === 0 ? 'RECEIVE' : myTouches === 1 ? 'SET' : 'ATTACK';
    const assigned =
      teamPlayers.find((p) => p.aiAssigned) ??
      teamPlayers.reduce((best, p) =>
        Math.abs(p.x - ball.x) < Math.abs(best.x - ball.x) ? p : best
      );

    const distX = Math.abs(assigned.x - ball.x);
    let reason: AIMissReason = 'out_of_reach';
    let detail = `dX=${Math.round(distX)}px`;

    if (this.ignoredOutBallByTeam[landedTeam]) {
      reason = 'ignored_as_out';
      detail = `landX=${Math.round(ball.x)} (tưởng ra ngoài)`;
    } else if (ball.isFloatServe && distX <= 110) {
      reason = 'float_drift';
      detail = `float dX=${Math.round(distX)}px`;
    } else if (assigned.aiReactionTimer > 0.01) {
      reason = 'reaction_late';
      detail = `react=${Math.round(assigned.aiReactionTimer * 1000)}ms dX=${Math.round(distX)}px`;
    } else if (
      assigned.pendingActionIntent === 'set' &&
      ball.y > assigned.y - AI_CONFIG.set.lowPassThresholdAboveFeetPx * assigned.data.heightScale
    ) {
      reason = 'wrong_hitbox_height';
      detail = `SET on low ball y=${Math.round(ball.y)}`;
    } else if (phase === 'ATTACK' && !assigned.grounded) {
      reason = assigned.vy > 120 ? 'early_jump' : 'late_jump';
      detail = `air pVy=${Math.round(assigned.vy)} dX=${Math.round(distX)}px`;
    } else {
      reason = 'out_of_reach';
      detail = `dX=${Math.round(distX)}px spd=${Math.round(Math.hypot(ball.vx, ball.vy))}`;
    }

    const rec: AIMissRecord = {
      team: landedTeam,
      playerId: assigned.data.id,
      playerName: assigned.data.name,
      phase,
      reason,
      detail,
      ballX: ball.x,
      ballY: ball.y,
    };
    this.pushMissRecord(rec);
    return rec;
  }

  public setTeamPlayStyle(team: TeamSide, style: TeamPlayStyle): void {
    this.playStyleByTeam[team] = style;
  }

  public getTacticalDebugInfo(team: TeamSide): TeamTacticalDebugInfo {
    return this.tacticalDebug[team];
  }

  public getReservation(team: TeamSide): BallReservation | null {
    return this.reservationByTeam[team];
  }

  public getReceiverId(team: TeamSide): string | null {
    return this.receiverIdByTeam[team];
  }

  public getHomeX(player: PlayerEntity): number {
    return CONFIG.formation[player.data.team][player.data.role];
  }

  /**
   * Compact serve-receive formation reducing the wide WS-S seam (~140px gap instead of ~203px).
   */
  public getServeReceiveFormationX(player: PlayerEntity): number {
    const dir = player.data.team === 'left' ? -1 : 1;
    const offset = AI_CONFIG.receive.formationOffsetsFromNet[player.data.role];
    return CONFIG.court.netX + dir * offset;
  }

  public getDifficultyProfile(player: PlayerEntity, difficulty: Difficulty) {
    if (player.data.team === 'left') {
      return CONFIG.ai.teammate;
    }
    return CONFIG.ai.difficulties[difficulty];
  }

  /**
   * Picks an AI serve type based on difficulty, team play style, score pressure, and role.
   */
  public chooseAIServeType(
    server: PlayerEntity,
    difficulty: Difficulty,
    randomFn: () => number = Math.random,
    rules?: MatchRulesState
  ): ServeType {
    const prof = this.getDifficultyProfile(server, difficulty);
    const style = this.playStyleByTeam[server.data.team];
    const myScore = rules
      ? server.data.team === 'left'
        ? rules.leftScore
        : rules.rightScore
      : 0;
    const oppScore = rules
      ? server.data.team === 'left'
        ? rules.rightScore
        : rules.leftScore
      : 0;
    const leadingSafely = rules ? myScore >= oppScore + 2 && myScore < rules.targetScore - 1 : false;
    const trailingOrClutch = rules ? myScore < oppScore || oppScore >= rules.targetScore - 1 : false;

    let jumpChance = prof.jumpServeChance;
    let floatChance = prof.floatServeChance;

    if (style === 'power_ace') jumpChance += 0.22;
    else if (style === 'tricky_finesse') floatChance += 0.28;
    else if (style === 'iron_wall') floatChance += 0.14;
    if (leadingSafely) {
      // More steady serves when comfortably ahead
      jumpChance *= 0.72;
      floatChance += 0.12;
    } else if (trailingOrClutch) {
      jumpChance += 0.14;
    }

    const kit = getPlayerKit(server);
    const servePref = kit?.aiHints.servePreference;
    if (servePref === 'float' || servePref === 'hybrid_float') {
      floatChance += 0.42;
      jumpChance *= 0.45;
    } else if (servePref === 'skyball') {
      if (randomFn() < 0.72) return 'float';
      return 'standing';
    } else if (servePref === 'power') {
      jumpChance += 0.28;
    }

    const r = randomFn();
    if (r < Math.min(0.86, jumpChance)) {
      return (server.data.role === 'WS' || servePref === 'power') &&
        (trailingOrClutch || servePref === 'power' || randomFn() < 0.55)
        ? 'power'
        : 'jump';
    }
    if (r < Math.min(0.96, jumpChance + floatChance)) {
      return 'float';
    }
    return 'standing';
  }

  /**
   * B5: Tactical serve targeting — aims toward the weakest receiver (lowest defense) or the largest
   * horizontal gap between two opponent defenders, modulated by difficulty & score state.
   */
  public chooseAIServeAimX(
    server: PlayerEntity,
    allPlayers: readonly PlayerEntity[],
    difficulty: Difficulty,
    rules?: MatchRulesState,
    randomFn: () => number = Math.random
  ): number {
    const prof = this.getDifficultyProfile(server, difficulty);
    const team = server.data.team;
    const dir: 1 | -1 = team === 'left' ? 1 : -1;
    const oppTeam: TeamSide = team === 'left' ? 'right' : 'left';
    const oppPlayers = allPlayers
      .filter((p) => p.data.team === oppTeam)
      .sort((a, b) => a.x - b.x);

    if (oppPlayers.length === 0) {
      return (randomFn() - 0.5) * 0.8;
    }

    const oppMinX = dir === 1 ? CONFIG.court.netX + 115 : CONFIG.court.leftBoundX + 55;
    const oppMaxX = dir === 1 ? CONFIG.court.rightBoundX - 55 : CONFIG.court.netX - 115;
    const oppMidX = (oppMinX + oppMaxX) * 0.5;
    const spread = Math.max(80, (oppMaxX - oppMinX) * 0.44);

    // 1. Weakest receiver by defense stat
    let weakest = oppPlayers[0];
    for (const op of oppPlayers) {
      if (op.data.attributes.defense < weakest.data.attributes.defense) {
        weakest = op;
      }
    }

    // 2. Widest horizontal gap between adjacent receivers (or sideline edge)
    let bestGapX = oppMidX;
    let bestGapWidth = 0;
    const anchors = [oppMinX - 15, ...oppPlayers.map((p) => p.x), oppMaxX + 15];
    for (let i = 0; i < anchors.length - 1; i++) {
      const w = anchors[i + 1] - anchors[i];
      if (w > bestGapWidth) {
        bestGapWidth = w;
        bestGapX = (anchors[i] + anchors[i + 1]) * 0.5;
      }
    }

    const myScore = rules ? (team === 'left' ? rules.leftScore : rules.rightScore) : 0;
    const oppScore = rules ? (team === 'left' ? rules.rightScore : rules.leftScore) : 0;
    const leadingSafely = rules ? myScore >= oppScore + 2 : false;

    const weakScore = (95 - weakest.data.attributes.defense) * 3.8 * AI_CONFIG.tactics.serveWeakDefenseWeight;
    const gapScore = bestGapWidth * AI_CONFIG.tactics.serveGapTargetWeight;

    const targetFloatSpec = findCharacteristic(server, 'target_float_serve');
    if (targetFloatSpec?.params?.targetLowestDefenseReceiver === true) {
      const minBackX =
        dir === 1 ? CONFIG.court.netX + CONFIG.court.attackLineOffset + 24 : oppMinX;
      const maxBackX =
        dir === 1 ? oppMaxX : CONFIG.court.netX - CONFIG.court.attackLineOffset - 24;
      const backWeakX = Math.max(minBackX, Math.min(maxBackX, weakest.x));
      const rawWeakAim = ((backWeakX - oppMidX) / spread) * dir;
      return Math.max(-0.92, Math.min(0.92, rawWeakAim));
    }

    const optimalTargetX = gapScore >= weakScore ? bestGapX : weakest.x;
    const safeTargetX = oppMidX * 0.55 + optimalTargetX * 0.45;
    const chosenTargetX = leadingSafely ? safeTargetX : optimalTargetX;

    // Blend between tactical target and random court placement based on difficulty skill
    const randomX = oppMidX + (randomFn() - 0.5) * 1.4 * spread;
    const finalTargetX = randomX * (1 - prof.gapExploitSkill) + chosenTargetX * prof.gapExploitSkill;

    const rawAim = ((finalTargetX - oppMidX) / spread) * dir;
    return Math.max(-0.92, Math.min(0.92, rawAim));
  }

  /**
   * Rolls a 4-tier timing grade factoring in difficulty, character Technique, and mistakeRate.
   */
  public rollAIGrade(
    player: PlayerEntity,
    difficulty: Difficulty,
    randomFn: () => number = Math.random,
    isDifficultBall: boolean = false
  ): TimingGrade {
    const prof = this.getDifficultyProfile(player, difficulty);
    const mods = getCharacterGameplayModifiers(player);
    const condMods = getConditionGameplayModifiers(player.condition?.kind);
    const tecBonus = (mods.timingWindowMult - 1) * 0.25;
    const hardPenalty = isDifficultBall ? 0.12 : 0;
    const effectiveMistakeRate = Math.max(
      0,
      prof.mistakeRate + condMods.aiMistakeRateAdd + (isDifficultBall ? 0.05 : 0)
    );

    if (randomFn() < effectiveMistakeRate) {
      return 'BAD';
    }

    const r = randomFn();
    const perfCutoff = Math.max(
      0.04,
      prof.perfectTimingChance * condMods.aiPerfectChanceMult + tecBonus - hardPenalty
    );
    const goodCutoff = Math.max(
      perfCutoff + 0.15,
      prof.goodTimingChance * (condMods.aiPerfectChanceMult < 1 ? 0.92 : 1.0) +
        tecBonus -
        hardPenalty * 0.6
    );

    if (r < perfCutoff) return 'PERFECT';
    if (r < goodCutoff) return 'GOOD';
    if (r < 0.95) return 'NORMAL';
    return 'BAD';
  }

  /**
   * Analyzes opponent defender positions across Front (Tip), Mid (Cross), and Deep (Line) zones.
   */
  public analyzeOpponentGaps(
    attackingTeam: TeamSide,
    allPlayers: readonly PlayerEntity[]
  ): OpponentGapAnalysis {
    const oppTeam: TeamSide = attackingTeam === 'left' ? 'right' : 'left';
    const oppPlayers = allPlayers.filter((p) => p.data.team === oppTeam);

    const netX = CONFIG.court.netX;
    const dir = attackingTeam === 'left' ? 1 : -1;

    const frontX = netX + dir * 135;
    const midX = netX + dir * 285;
    const deepX = netX + dir * 445;

    const minDistToZone = (zoneX: number): { effective: number; raw: number } => {
      let bestEff = 600;
      let bestRaw = 600;
      for (const op of oppPlayers) {
        const raw = Math.abs(op.x - zoneX);
        const airPenalty = !op.grounded && Math.abs(op.x - netX) < 130 ? 95 : 0;
        const eff = raw + airPenalty;
        if (eff < bestEff) bestEff = eff;
        if (raw < bestRaw) bestRaw = raw;
      }
      return { effective: bestEff, raw: bestRaw };
    };

    const front = minDistToZone(frontX);
    const mid = minDistToZone(midX);
    const deep = minDistToZone(deepX);

    const blockerAirborne = oppPlayers.some(
      (op) => !op.grounded && Math.abs(op.x - netX) <= HITBOX.block.netProximity
    );

    let bestZone: 'front' | 'mid' | 'deep' = 'mid';
    if (front.effective >= mid.effective && front.effective >= deep.effective && (blockerAirborne || front.raw > 140)) {
      bestZone = 'front';
    } else if (deep.effective > mid.effective + 20) {
      bestZone = 'deep';
    } else if (mid.effective >= front.effective) {
      bestZone = 'mid';
    } else {
      bestZone = 'front';
    }

    return {
      frontGapScore: front.effective,
      midGapScore: mid.effective,
      deepGapScore: deep.effective,
      bestZone,
      blockerAirborne,
      frontMinDefenderDist: front.raw,
      midMinDefenderDist: mid.raw,
      deepMinDefenderDist: deep.raw,
    };
  }

  /**
   * Reads opponent attack formation STRICTLY from observable ball & spiker kinematics
   * (zero access to opponent internal AI tasks, aiState, aiDuty, or unexecuted inputs).
   * Scores every opposing candidate deterministically so reordering `allPlayers` never changes the target.
   */
  public readOpponentAttack(
    defendingTeam: TeamSide,
    allPlayers: readonly PlayerEntity[],
    ball: BallEntity,
    readAccuracy: number,
    difficulty: Difficulty = 'normal'
  ): AttackThreatRead {
    const oppTeam: TeamSide = defendingTeam === 'left' ? 'right' : 'left';
    const netX = CONFIG.court.netX;
    const defDir = defendingTeam === 'left' ? -1 : 1;
    const oppDir = oppTeam === 'left' ? 1 : -1;

    let oppSpiker: PlayerEntity | null = null;
    let bestThreatScore = -Infinity;

    for (const op of allPlayers) {
      if (op.data.team !== oppTeam) continue;
      const distNet = Math.abs(op.x - netX);
      const distBallX = Math.abs(ball.x - op.x);
      if (distNet >= 310 || distBallX >= 255) continue;

      const airHeight = Math.max(0, CONFIG.court.floorY - op.y);
      const isAirborne = !op.grounded || airHeight > 12;
      const approachForwardSpd = Math.max(0, op.vx * oppDir);
      const approachRatio = Math.min(1, approachForwardSpd / Math.max(120, CONFIG.physics.playerBaseSpeed));
      const ballToHandDist = Math.hypot(ball.x - op.x, ball.y - (op.y - 98 * op.data.heightScale));
      const approxEta = ballToHandDist / Math.max(180, CONFIG.physics.playerBaseSpeed);

      // Must show observable attacking kinematics (airborne, forward approach, or close overhead contact window)
      const observableThreat =
        isAirborne ||
        approachForwardSpd > 85 ||
        (distBallX < 135 && ball.y < CONFIG.court.netTopY + 75);
      if (!observableThreat) continue;

      const score =
        (isAirborne ? 180 : 0) +
        airHeight * 0.72 +
        approachRatio * 68 -
        distBallX * 0.48 -
        distNet * 0.12 -
        approxEta * 90;

      const isTie = Math.abs(score - bestThreatScore) <= 1e-4;
      if (score > bestThreatScore || (isTie && oppSpiker && op.data.id < oppSpiker.data.id)) {
        bestThreatScore = score;
        oppSpiker = op;
      }
    }

    const adaptiveShift = this.getAdaptiveDefenseShiftPx(defendingTeam, difficulty);

    if (!oppSpiker) {
      return {
        spiker: null,
        predictedStyle: 'cross',
        recommendedBlockOffset: 40,
        recommendedCoverX: netX + defDir * (295 + adaptiveShift),
      };
    }

    const spikerDistNet = Math.abs(oppSpiker.x - netX);
    let predictedStyle: AttackThreatRead['predictedStyle'] = 'cross';
    let blockOffset = 38;
    let coverDist = 285;

    if (ball.lastSetStyle === 'pipe' || spikerDistNet >= CONFIG.court.attackLineOffset - 12) {
      predictedStyle = 'pipe';
      blockOffset = 48;
      coverDist = 375;
    } else if (ball.lastSetStyle === 'quick' || (oppSpiker.data.role === 'MB' && spikerDistNet < 105)) {
      predictedStyle = 'quick';
      blockOffset = 34;
      coverDist = 230;
    } else if (ball.y > CONFIG.court.netTopY - 26 && oppSpiker.vy > 80) {
      predictedStyle = 'tip';
      blockOffset = 46;
      coverDist = 185;
    } else if (Math.abs(oppSpiker.vx) > 150) {
      predictedStyle = 'straight';
      blockOffset = 42;
      coverDist = 360;
    } else {
      predictedStyle = 'cross';
      blockOffset = 38;
      coverDist = 275;
    }

    const misreadShift = (1 - readAccuracy) * 42;
    const minCoverDist = 145;
    const maxCoverDist = CONFIG.court.rightBoundX - netX - 48;
    const adaptedCoverDist = Math.max(
      minCoverDist,
      Math.min(maxCoverDist, coverDist - misreadShift * 0.45 + adaptiveShift)
    );
    return {
      spiker: oppSpiker,
      predictedStyle,
      recommendedBlockOffset: blockOffset + misreadShift * 0.28,
      recommendedCoverX: netX + defDir * adaptedCoverDist,
    };
  }

  /**
   * Forward-predicts ball (x, y, vx, vy) over a short lead interval (0..0.15s) using exact gravity,
   * Magnus spin, and exponential drag (fair: never reads hidden Float flutter seed).
   */
  public predictBallStateAt(
    ball: Pick<BallEntity, 'x' | 'y' | 'vx' | 'vy' | 'spin' | 'dragFactor'>,
    leadSec: number
  ): { x: number; y: number; vx: number; vy: number } {
    let x = ball.x;
    let y = ball.y;
    let vx = ball.vx;
    let vy = ball.vy;
    let spin = ball.spin ?? 0;
    const drag = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
    const steps = Math.max(1, Math.ceil(leadSec / (1 / 120)));
    const dt = leadSec / steps;

    for (let i = 0; i < steps; i++) {
      vy += (CONFIG.physics.ballGravity + spin * CONFIG.physics.ballMagnusCoeff) * dt;
      const dragMult = Math.exp(-drag * dt);
      vx *= dragMult;
      vy *= dragMult;
      spin *= Math.exp(-0.22 * dt);
      x += vx * dt;
      y += vy * dt;
      if (y >= CONFIG.court.floorY - CONFIG.physics.ballRadius) {
        y = CONFIG.court.floorY - CONFIG.physics.ballRadius;
        break;
      }
    }
    return { x, y, vx, vy };
  }

  /**
   * Forward-predicts an airborne player's (x, y, vy) over a short lead interval matching
   * jumpController vertical gravity AND active horizontal mid-air steering.
   */
  private predictAirPlayerAt(
    player: PlayerEntity,
    leadSec: number,
    targetX?: number,
    speedMult: number = 1
  ): { x: number; y: number; vy: number } {
    let x = player.x;
    let y = player.y;
    let vx = player.vx;
    let vy = player.vy;
    const steps = Math.max(1, Math.ceil(leadSec / (1 / 120)));
    const dt = leadSec / steps;
    const jumpHeld = player.jumpHeldThisJump ?? !player.grounded;
    const mods = getCharacterGameplayModifiers(player);
    const maxAirSpeed = Math.max(
      140,
      CONFIG.physics.playerBaseSpeed *
        mods.speedMult *
        speedMult *
        CONFIG.physics.playerMaxAirSpeedFactor
    );
    const baseAirAccel = CONFIG.physics.playerAccelAir * mods.speedMult;
    const approachCommit = Math.min(1, player.approachMomentum ?? 0);

    for (let i = 0; i < steps; i++) {
      const inApex = Math.abs(vy) <= CONFIG.jump.hangApexVyThreshold;
      const g =
        inApex && jumpHeld
          ? CONFIG.physics.playerGravity * CONFIG.jump.apexGravityScale
          : vy > CONFIG.jump.hangApexVyThreshold
            ? CONFIG.physics.playerGravity * CONFIG.jump.descentGravityScale
            : CONFIG.physics.playerGravity;

      if (targetX !== undefined) {
        const dx = targetX - x;
        const moveDir = Math.abs(dx) > 6 ? (dx > 0 ? 1 : -1) : 0;
        if (moveDir !== 0) {
          const reversing = vx !== 0 && Math.sign(moveDir) !== Math.sign(vx);
          const reversalScale = reversing
            ? Math.max(0.58, 1 - approachCommit * CONFIG.jump.airReversalMomentumDamping)
            : 1;
          let accel = baseAirAccel * (inApex ? CONFIG.jump.airApexSteeringBoost : 1);
          if (reversing) accel *= CONFIG.jump.airBrakeBoost * reversalScale;
          vx += moveDir * accel * dt;
          if (Math.abs(vx) > maxAirSpeed) {
            vx = Math.sign(vx) * maxAirSpeed;
          }
        } else {
          vx *= Math.exp(-CONFIG.jump.airCoastDamping * 0.85 * dt);
        }
      }

      vy += g * dt;
      x += vx * dt;
      y += vy * dt;
      if (y >= CONFIG.court.floorY) {
        y = CONFIG.court.floorY;
        vy = 0;
        break;
      }
    }
    return { x, y, vy };
  }

  /**
   * Computes exact air-intercept point (x, y, time) where the ball crosses targetY on the way down,
   * OR its peak (apex) if the ball's arc never climbs above targetY (e.g. fast/low quick sets).
   */
  public findAirIntercept(
    prediction: BallPrediction,
    ball: Pick<BallEntity, 'x' | 'y' | 'vy'>,
    targetY: number
  ): AirInterceptResult {
    const pts = prediction.points;
    if (!pts || pts.length < 2) {
      return {
        x: prediction.landX,
        y: targetY,
        time: prediction.timeToLand,
        descending: ball.vy >= 0,
        peakX: ball.x,
        peakY: ball.y,
        peakTime: 0,
      };
    }

    const pointTime = (idx: number): number => {
      const pt = pts[idx];
      if (typeof pt.t === 'number') return pt.t;
      if (idx === pts.length - 1) return prediction.timeToLand;
      return idx * 3 * CONFIG.canvas.fixedDt;
    };

    // Find arc peak (minimum Y)
    let peakIdx = 0;
    let peakY = pts[0].y;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].y < peakY) {
        peakY = pts[i].y;
        peakIdx = i;
      }
    }
    const peakX = pts[peakIdx].x;
    const peakTime = pointTime(peakIdx);

    // If ball is already below targetY and descending, intercept is right now
    if (ball.y >= targetY && ball.vy > 0) {
      return {
        x: ball.x,
        y: ball.y,
        time: 0,
        descending: true,
        peakX,
        peakY,
        peakTime,
      };
    }

    // Scan from peak forward to capture the exact descending crossing through targetY
    for (let i = Math.max(1, peakIdx); i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      if (p1.y >= targetY && p0.y <= targetY) {
        const spanY = p1.y - p0.y;
        const frac = spanY > 0.001 ? (targetY - p0.y) / spanY : 1;
        const t0 = pointTime(i - 1);
        const t1 = pointTime(i);
        return {
          x: p0.x + (p1.x - p0.x) * frac,
          y: targetY,
          time: t0 + (t1 - t0) * frac,
          descending: true,
          peakX,
          peakY,
          peakTime,
        };
      }
    }

    // Arc never rises above targetY (e.g., low quick set): intercept at the arc peak!
    return {
      x: peakX,
      y: peakY,
      time: peakTime,
      descending: false,
      peakX,
      peakY,
      peakTime,
    };
  }

  /**
   * Simulates the player's vertical jump physics (matching jumpController.ts) to compute exact
   * spike hand apex height, time to apex, and time to reach a specific target hand height.
   */
  public estimateJumpProfile(
    player: PlayerEntity,
    desiredHandY?: number,
    allPlayers?: PlayerEntity[],
    ball?: BallEntity
  ): JumpProfileEstimate {
    const hs = player.data.heightScale;
    const handOffset = AI_CONFIG.spike.swingContactHeightAboveFeetPx * hs;
    const needsMicroPlant =
      player.grounded &&
      player.approachStage !== 'PLANT_STEP' &&
      (player.approachMomentum ?? 0) >= CONFIG.jump.takeoffPlantMinMomentum;
    const plantDelay = needsMicroPlant ? CONFIG.jump.takeoffPlantDelaySec : 0;

    let y: number = CONFIG.court.floorY;
    let vy = computeSpikeJumpVelocity(player, allPlayers, ball);
    const dt = 1 / 120;
    let t = plantDelay;
    let timeToTargetY = -1;
    let timeToApex = plantDelay;
    let peakFeetY: number = y;

    for (let i = 0; i < 110; i++) {
      const handY = y - handOffset;
      if (desiredHandY !== undefined && timeToTargetY < 0 && handY <= desiredHandY) {
        timeToTargetY = t;
      }
      const g =
        Math.abs(vy) <= CONFIG.jump.hangApexVyThreshold
          ? CONFIG.physics.playerGravity * CONFIG.jump.apexGravityScale
          : vy > CONFIG.jump.hangApexVyThreshold
            ? CONFIG.physics.playerGravity * CONFIG.jump.descentGravityScale
            : CONFIG.physics.playerGravity;
      const nextVy = vy + g * dt;
      y += nextVy * dt;
      t += dt;
      if (y < peakFeetY) {
        peakFeetY = y;
        timeToApex = t;
      }
      if (vy <= 0 && nextVy >= 0) {
        timeToApex = t;
        break;
      }
      vy = nextVy;
    }

    const apexHandY = peakFeetY - handOffset;
    return {
      apexHandY,
      peakFeetY,
      timeToApex,
      timeToTargetY: timeToTargetY >= 0 ? timeToTargetY : timeToApex,
    };
  }

  /**
   * Computes exact windup + contact_prep duration (seconds) before spikeHand hitbox opens (~50-85ms).
   */
  public estimateSpikePrepSec(player: PlayerEntity, attackType: AttackType): number {
    const mods = getCharacterGameplayModifiers(player);
    const prof = CONFIG.attacks[attackType];
    const roleWindupScale =
      attackType === 'quick' ? CONFIG.roles[player.data.role].quickWindupScale : 1;
    const baseWindup = Math.max(0.018, prof.windupSec * roleWindupScale);
    return (baseWindup + CONFIG.spikeWindow.contactPrepSec) / Math.max(0.5, mods.animSpeedMult);
  }

  /**
   * Computes physical reachability ETA (seconds) for a player to get within strike/receive reach of targetX.
   */
  /**
   * Estimates realistic defender arrival time using Phase 1 ground physics:
   * reaction delay + reverse braking (if moving away) + startup acceleration ramp + top-speed cruise.
   */
  private estimateArrivalSec(
    player: PlayerEntity,
    targetX: number,
    difficulty: Difficulty,
    reachPx: number
  ): number {
    const mods = getCharacterGameplayModifiers(player);
    const speedMult = player.data.isHuman
      ? 1.0
      : this.getDifficultyProfile(player, difficulty).speedMultiplier;
    const moveSpd = Math.max(210, CONFIG.physics.playerBaseSpeed * mods.speedMult * speedMult);
    const dx = targetX - player.x;
    const absDx = Math.abs(dx);
    const effectiveDist = Math.max(0, absDx - reachPx * 0.72);
    if (effectiveDist <= 1) {
      return player.data.isHuman ? 0 : Math.max(0, player.aiReactionTimer) * 0.5;
    }

    const dir = dx >= 0 ? 1 : -1;
    const reactionSec = player.data.isHuman ? 0 : Math.max(0, player.aiReactionTimer);
    const startAccel =
      CONFIG.physics.playerAccelGround * mods.speedMult * CONFIG.physics.playerAccelStartMult;
    const brakeAccel =
      CONFIG.physics.playerAccelGround * mods.speedMult * CONFIG.physics.playerReverseBrakeMult;

    let timeSec = reactionSec;
    let remDist = effectiveDist;
    let curVAlong = player.vx * dir;

    // 1. If currently moving away from target, include reverse braking time + overshoot distance
    if (curVAlong < -12) {
      const awaySpd = -curVAlong;
      const tBrake = awaySpd / Math.max(400, brakeAccel);
      const slideBack = 0.5 * awaySpd * tBrake;
      timeSec += tBrake;
      remDist += slideBack;
      curVAlong = 0;
    }

    // 2. Accelerate from curVAlong up to moveSpd (or reach target during acceleration)
    const v0 = Math.max(0, Math.min(moveSpd, curVAlong));
    const dv = Math.max(0, moveSpd - v0);
    const tAccelFull = dv / Math.max(400, startAccel);
    const dAccelFull = v0 * tAccelFull + 0.5 * startAccel * tAccelFull * tAccelFull;

    if (remDist <= dAccelFull) {
      // Solve 0.5 * a * t^2 + v0 * t - remDist = 0
      const disc = v0 * v0 + 2 * startAccel * remDist;
      timeSec += (-v0 + Math.sqrt(Math.max(0, disc))) / Math.max(400, startAccel);
    } else {
      timeSec += tAccelFull + (remDist - dAccelFull) / moveSpd;
    }

    return timeSec;
  }

  /**
   * Computes optimal setting zone X for a team (near the net, gently shaded if incoming pass is deep).
   */
  public getOptimalSetterX(team: TeamSide, prediction?: BallPrediction): number {
    const dir = team === 'left' ? 1 : -1;
    const base = CONFIG.court.netX - dir * CONFIG.ai.setterOptimalNetOffset;
    if (!prediction || !prediction.valid) return base;
    const minX = team === 'left' ? CONFIG.court.leftBoundX + 120 : CONFIG.court.netX + 75;
    const maxX = team === 'left' ? CONFIG.court.netX - 75 : CONFIG.court.rightBoundX - 120;
    const blended = base * 0.76 + prediction.landX * 0.24;
    return Math.max(minX, Math.min(maxX, blended));
  }

  /**
   * Evaluates whether an incoming trajectory is heading into (or dangerously close to) our court,
   * preventing AI from abandoning near-line balls, topspin dives, or floating serves early (A2.6).
   */
  private evaluateBallHeadingToTeam(
    team: TeamSide,
    ball: BallEntity,
    prediction: BallPrediction
  ): { headingToMySide: boolean; clearlyOut: boolean } {
    const netX = CONFIG.court.netX;
    const movingTowardOrOnMySide =
      team === 'left'
        ? ball.x < netX || ball.vx < -20
        : ball.x > netX || ball.vx > 20;

    if (!movingTowardOrOnMySide) {
      return { headingToMySide: false, clearlyOut: false };
    }

    if (prediction.landingSide === team) {
      return { headingToMySide: true, clearlyOut: false };
    }

    const nearMargin =
      ball.isFloatServe || Math.abs(ball.spin) > 10
        ? Math.max(AI_CONFIG.receive.nearOutSpinOrFloatMarginPx, 74)
        : Math.max(AI_CONFIG.receive.nearOutMarginPx, 58);
    // Strict clearlyOut threshold: NEVER abandon close baseline balls (must be >58px out, or >78px with spin/float)
    const clearOutMargin =
      ball.isFloatServe || Math.abs(ball.spin) > 10
        ? 78
        : 58;
    const clearOutTimeSec = Math.min(AI_CONFIG.receive.clearOutAbortTimeSec, 0.34);

    if (team === 'left' && prediction.landX < netX) {
      const outBy = CONFIG.court.leftBoundX - prediction.landX;
      const clearlyOut =
        outBy > clearOutMargin &&
        (prediction.timeToLand <= clearOutTimeSec || outBy > clearOutMargin + 48);
      if (clearlyOut) {
        return { headingToMySide: false, clearlyOut: true };
      }
      if (outBy <= nearMargin || ball.isFloatServe) {
        return { headingToMySide: true, clearlyOut: false };
      }
      // Keep tracking unless unmistakably out near floor impact
      return {
        headingToMySide: true,
        clearlyOut: false,
      };
    }

    if (team === 'right' && prediction.landX > netX) {
      const outBy = prediction.landX - CONFIG.court.rightBoundX;
      const clearlyOut =
        outBy > clearOutMargin &&
        (prediction.timeToLand <= clearOutTimeSec || outBy > clearOutMargin + 48);
      if (clearlyOut) {
        return { headingToMySide: false, clearlyOut: true };
      }
      if (outBy <= nearMargin || ball.isFloatServe) {
        return { headingToMySide: true, clearlyOut: false };
      }
      return {
        headingToMySide: true,
        clearlyOut: false,
      };
    }

    // Fallback when ball is already on our half moving slowly
    const onMyHalfFallback =
      (team === 'left' && ball.x < netX && ball.vx <= 55) ||
      (team === 'right' && ball.x > netX && ball.vx >= -55);
    return { headingToMySide: onMyHalfFallback, clearlyOut: false };
  }

  /**
   * Central Team Coordinator:
   * - Determines TacticalPhase per team (DEFENSE / RECEIVE / SET / ATTACK / SUPPORT)
   * - Maintains a single BallReservation per team with timeout, reachability check & auto-handoff
   * - Assigns explicit TacticalDuty to ALL 3 players on each team
   * - NEVER lets human proximity alone freeze or abort AI teammates!
   */
  public assignTeamResponders(
    players: PlayerEntity[],
    ball: BallEntity,
    prediction: BallPrediction,
    rules: MatchRulesState,
    difficulty: Difficulty,
    dt: number = CONFIG.canvas.fixedDt
  ): void {
    for (const p of players) {
      p.aiAssigned = false;
      p.aiDuty = 'SUPPORT';
      // Update per-player jump age once at start of frame snapshot (before moving players)
      if (!p.grounded) {
        const prevAge = this.jumpAgeByPlayerId.get(p.data.id) ?? 0;
        this.jumpAgeByPlayerId.set(p.data.id, Math.min(1.5, prevAge + dt));
      } else {
        this.jumpAgeByPlayerId.set(p.data.id, 0);
      }
      if ((p.aiLastTriggerTimer ?? 0) > 0) {
        p.aiLastTriggerTimer = Math.max(0, (p.aiLastTriggerTimer ?? 0) - dt);
        if (p.aiLastTriggerTimer === 0) p.aiLastTriggerKind = null;
      }
    }
    // Sync team-level max airborne spiker jump age cleanly from per-player map
    for (const side of ['left', 'right'] as const) {
      let maxAirAge = 0;
      for (const p of players) {
        if (p.data.team === side && !p.grounded && Math.abs(p.x - CONFIG.court.netX) < 305) {
          maxAirAge = Math.max(maxAirAge, this.jumpAgeByPlayerId.get(p.data.id) ?? 0);
        }
      }
      this.spikerJumpAgeByTeam[side] = maxAirAge;
    }

    if (!ball.active || !ball.inPlay || !prediction.valid) {
      this.reservationByTeam.left = null;
      this.reservationByTeam.right = null;
      this.responderIdByTeam.left = null;
      this.responderIdByTeam.right = null;
      this.receiverIdByTeam.left = null;
      this.receiverIdByTeam.right = null;
      this.blockerIdByTeam.left = null;
      this.blockerIdByTeam.right = null;
      this.attackerIdByTeam.left = null;
      this.attackerIdByTeam.right = null;
      this.ignoredOutBallByTeam.left = false;
      this.ignoredOutBallByTeam.right = false;
      this.tacticalDebug.left.tacticalPhase = 'SUPPORT';
      this.tacticalDebug.right.tacticalPhase = 'SUPPORT';
      return;
    }

    const ballSig = `${ball.lastTouchTeam}:${ball.lastTouchPlayerId}:${rules.touchCount}:${ball.impulseSeq}:${Math.sign(ball.vx)}`;
    const trajectoryChanged = ballSig !== this.lastBallSignature;
    if (trajectoryChanged) {
      this.lastBallSignature = ballSig;
      this.tacticalCycleCounter.left += 1;
      this.tacticalCycleCounter.right += 1;
      this.ignoredOutBallByTeam.left = false;
      this.ignoredOutBallByTeam.right = false;
    }

    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const teams: TeamSide[] = ['left', 'right'];

    for (const team of teams) {
      const teamPlayers = players.filter((p) => p.data.team === team);
      const human = teamPlayers.find((p) => p.data.isHuman) ?? null;
      const aiMembers = teamPlayers.filter((p) => !p.data.isHuman);
      const debugInfo = this.tacticalDebug[team];

      // Tick active reservation timer
      const existingRes = this.reservationByTeam[team];
      if (existingRes) {
        existingRes.timeRemaining = Math.max(0, existingRes.timeRemaining - dt);
      }

      const heading = this.evaluateBallHeadingToTeam(team, ball, prediction);
      const ballHeadingToMySide = heading.headingToMySide;
      this.ignoredOutBallByTeam[team] = heading.clearlyOut;

      const myTouches = rules.touchTeam === team ? rules.touchCount : 0;
      const oppTeam: TeamSide = team === 'left' ? 'right' : 'left';
      const oppTouches = rules.touchTeam === oppTeam ? rules.touchCount : 0;

      // Reset per-tick team pointers
      this.blockerIdByTeam[team] = null;
      this.attackerIdByTeam[team] = null;
      this.receiverIdByTeam[team] = null;

      // 1. DEFENSIVE PHASE (Ball is on opponent's half / opponent setting up attack)
      const oppAttackThreat =
        !ballHeadingToMySide &&
        !heading.clearlyOut &&
        (oppTouches >= 2 ||
          players.some(
            (op) =>
              op.data.team === oppTeam &&
              !op.grounded &&
              Math.abs(op.x - CONFIG.court.netX) < 275 &&
              ball.y < CONFIG.court.netTopY + 70
          ));

      if (oppAttackThreat) {
        this.reservationByTeam[team] = null;
        debugInfo.tacticalPhase = 'DEFENSE';
        debugInfo.reservationOwnerId = null;
        debugInfo.reservationDuty = null;
        debugInfo.reservationTimeLeft = 0;
        debugInfo.predictedLandX = prediction.landX;

        const mb = aiMembers.find((p) => p.data.role === 'MB') ?? aiMembers[0] ?? null;
        if (mb) {
          this.responderIdByTeam[team] = mb.data.id;
          this.blockerIdByTeam[team] = mb.data.id;
          mb.aiAssigned = true;
          mb.aiDuty = 'BLOCKER';
          debugInfo.blockerId = mb.data.id;
          debugInfo.receiverId = null;
          debugInfo.attackerId = null;
          debugInfo.tacticNote = 'DEFENSE · Chắn lưới + bọc lót sân sau';
        }
        for (const p of teamPlayers) {
          if (p.aiDuty === 'BLOCKER') continue;
          p.aiDuty = p.data.role === 'S' ? 'SETTER' : 'SUPPORT';
        }
        continue;
      }

      if (!ballHeadingToMySide) {
        this.reservationByTeam[team] = null;
        this.responderIdByTeam[team] = null;
        debugInfo.tacticalPhase = 'SUPPORT';
        debugInfo.receiverId = null;
        debugInfo.blockerId = null;
        debugInfo.attackerId = null;
        debugInfo.reservationOwnerId = null;
        debugInfo.reservationDuty = null;
        debugInfo.reservationTimeLeft = 0;
        debugInfo.predictedLandX = prediction.landX;
        debugInfo.tacticNote = heading.clearlyOut
          ? 'SUPPORT · Bỏ bóng ra ngoài rõ ràng'
          : 'SUPPORT · Giữ đội hình & quan sát đối thủ';
        for (const p of teamPlayers) {
          p.aiDuty = p.data.role === 'S' ? 'SETTER' : 'SUPPORT';
        }
        continue;
      }

      // 2. BALL HEADING TO OUR COURT -> DETERMINE PHASE (RECEIVE / SET / ATTACK)
      const minX =
        team === 'left'
          ? CONFIG.court.leftBoundX - 24
          : CONFIG.court.netX + CONFIG.court.playerNetBuffer + 12;
      const maxX =
        team === 'left'
          ? CONFIG.court.netX - CONFIG.court.playerNetBuffer - 12
          : CONFIG.court.rightBoundX + 24;
      const phase: TacticalPhase =
        myTouches === 0 ? 'RECEIVE' : myTouches === 1 ? 'SET' : 'ATTACK';
      const primaryDuty: TacticalDuty =
        phase === 'RECEIVE' ? 'RECEIVER' : phase === 'SET' ? 'SETTER' : 'ATTACKER';
      debugInfo.tacticalPhase = phase;

      const interceptObj =
        phase === 'SET'
          ? this.findAirIntercept(prediction, ball, CONFIG.court.floorY + HITBOX.setHands.offsetY)
          : phase === 'RECEIVE'
            ? this.findAirIntercept(
                prediction,
                ball,
                CONFIG.court.floorY + HITBOX.receivePlatform.offsetY
              )
            : this.findAirIntercept(
                prediction,
                ball,
                ball.lastSetStyle === 'quick'
                  ? CONFIG.court.floorY - 265
                  : CONFIG.court.floorY - 310
              );
      const targetX = Math.max(minX, Math.min(maxX, interceptObj.x));
      debugInfo.predictedLandX = targetX;
      debugInfo.setterTargetX = this.getOptimalSetterX(team, prediction);

      // Validate whether existing reservation is still legal, reachable, and non-expired
      let activeReservation: BallReservation | null = this.reservationByTeam[team];
      if (activeReservation) {
        const owner = teamPlayers.find((p) => p.data.id === activeReservation!.playerId) ?? null;
        const ownerInvalid =
          !owner ||
          trajectoryChanged ||
          activeReservation.timeRemaining <= 0 ||
          activeReservation.duty !== primaryDuty ||
          (ball.lastTouchPlayerId === owner.data.id && myTouches > 0) ||
          owner.actionCooldown > 0.14;

        if (ownerInvalid) {
          activeReservation = null;
        } else if (owner) {
          const ownerScale = owner.data.heightScale;
          const reachPx =
            phase === 'RECEIVE'
              ? HITBOX.diveReach.radius * ownerScale + 36
              : phase === 'SET'
                ? HITBOX.setHands.radius * ownerScale + 12
                : HITBOX.spikeHand.radius * ownerScale + 20;
          const eta = this.estimateArrivalSec(owner, targetX, difficulty, reachPx);
          const unreachable = eta > prediction.timeToLand + 0.14;

          // On Float Serve, check if another teammate is now much closer after flutter shift
          const floatReassignBetter =
            ball.isFloatServe &&
            phase === 'RECEIVE' &&
            !owner.data.isHuman &&
            teamPlayers.some(
              (m) =>
                !m.data.isHuman &&
                m.data.id !== owner.data.id &&
                Math.abs(m.x - targetX) + 85 < Math.abs(owner.x - targetX)
            );

          if (owner.data.isHuman) {
            const humanMovingToward =
              Math.abs(owner.vx) > 42 &&
              Math.sign(owner.vx) === Math.sign(targetX - owner.x);
            const humanRightUnderBall = Math.abs(owner.x - targetX) < 58;
            // Release reservation immediately if human already swung & whiffed in mid-air OR ball fell below shoulder!
            const humanSwungAndMissed =
              !owner.grounded && owner.actionCooldown > 0 && !owner.spikeContactApplied;
            const ballBelowHumanShoulder = !owner.grounded && ball.y > owner.y - 45;
            const humanAirAttacking =
              !owner.grounded &&
              Math.abs(owner.x - ball.x) < 135 &&
              !humanSwungAndMissed &&
              !ballBelowHumanShoulder;
            const emergencyDrop =
              prediction.timeToLand <= CONFIG.ai.emergencyOverrideTimeSec &&
              !humanAirAttacking &&
              !humanMovingToward &&
              owner.actionBufferTimer <= 0 &&
              (!humanRightUnderBall || prediction.timeToLand <= 0.22);

            if (unreachable || emergencyDrop || humanSwungAndMissed || ballBelowHumanShoulder) {
              activeReservation = null;
            } else {
              activeReservation.targetX = targetX;
            }
          } else if (unreachable || floatReassignBetter) {
            activeReservation = null;
          } else {
            // Continuously refresh targetX every frame (essential for Float Serve flutter tracking!)
            activeReservation.targetX = targetX;
          }
        }
      }

      // If no valid reservation, compute Utility Score across ALL eligible team members (B1)
      if (!activeReservation) {
        let bestCandidate: PlayerEntity | null = null;
        let bestCost = Infinity;
        let bestAi: PlayerEntity | null = null;
        let bestAiCost = Infinity;

        // Precompute whether any non-setter can comfortably reach Touch 1 (B1)
        const nonSetterCanReachReceive =
          phase === 'RECEIVE' &&
          teamPlayers.some((p) => {
            if (p.data.role === 'S') return false;
            if (p.data.isHuman && Math.abs(p.x - targetX) > 140 && Math.abs(p.vx) < 40) return false;
            const eta = this.estimateArrivalSec(
              p,
              targetX,
              difficulty,
              HITBOX.receivePlatform.radius * p.data.heightScale
            );
            return eta <= prediction.timeToLand + 0.05;
          });

        for (const p of teamPlayers) {
          const isIllegalDoubleTouch = ball.lastTouchPlayerId === p.data.id && myTouches > 0;
          if (isIllegalDoubleTouch) continue;
          // If human just whiffed in mid-air or ball dropped past their shoulder, yield immediately to AI rescue!
          if (
            p.data.isHuman &&
            !p.grounded &&
            ((p.actionCooldown > 0 && !p.spikeContactApplied) || ball.y > p.y - 45)
          ) {
            continue;
          }

          const s = p.data.heightScale;
          const reachPx =
            phase === 'RECEIVE'
              ? HITBOX.receivePlatform.radius * s
              : phase === 'SET'
                ? HITBOX.setHands.radius * s
                : HITBOX.spikeHand.radius * s;

          const eta = this.estimateArrivalSec(p, targetX, difficulty, reachPx);
          const diveEta = this.estimateArrivalSec(
            p,
            targetX,
            difficulty,
            HITBOX.diveReach.radius * s + 44
          );
          const timeBudget = phase === 'ATTACK' ? Math.max(0.2, interceptObj.time) : prediction.timeToLand;
          const canReach =
            eta <= timeBudget + 0.12 ||
            (phase === 'RECEIVE' && diveEta <= prediction.timeToLand + 0.08);

          // B1: Primary cost is real arrival ETA + distance so closest reachable player wins!
          let cost = eta * 360 + Math.abs(p.x - targetX) * 0.28;
          if (!canReach) {
            cost += 460;
          }
          if (p.actionCooldown > 0.05) {
            cost += 160;
          }

          if (phase === 'RECEIVE') {
            // Keep Setter free for Touch 2 ONLY when another teammate can cleanly receive!
            if (p.data.role === 'S') cost += nonSetterCanReachReceive ? 36 : -10;
            if (p.data.role === 'WS') cost -= 16;
            cost -= (p.data.attributes.defense - 75) * 1.1;
          } else if (phase === 'SET') {
            // Setter strongly owns Touch 2 if reachable; otherwise nearest reachable teammate bumps it!
            if (p.data.role === 'S') cost -= canReach ? 200 : 40;
            else if (p.data.role === 'WS') cost += 18;
          } else {
            // Touch 3 (Attack): match SetStyle to ideal reachable hitter
            if (ball.lastSetStyle === 'quick' && p.data.role === 'MB') {
              cost -= 165;
            } else if (ball.lastSetStyle === 'pipe' && p.data.role === 'WS') {
              cost -= 165;
            } else if (p.data.role === 'WS') {
              cost -= 100;
            } else if (p.data.role === 'MB') {
              cost -= 80;
            } else if (p.data.role === 'S') {
              cost += 50;
            }
          }

          // Human ownership logic: ONLY grant human ownership if human is genuinely contesting, approaching, or best-positioned
          if (p.data.isHuman) {
            const distToTarget = Math.abs(p.x - targetX);
            const movingToward =
              Math.abs(p.vx) > 45 && Math.sign(p.vx) === Math.sign(targetX - p.x);
            const humanInApproach =
              (p.approachStage === 'APPROACH_RUN' ||
                p.approachStage === 'PLANT_STEP' ||
                (p.approachMomentum ?? 0) >= 0.35) &&
              myTouches >= 1 &&
              distToTarget < 210;
            const airContest = !p.grounded && Math.abs(p.x - ball.x) < 135 && myTouches >= 1;
            const urgentBall = prediction.timeToLand <= CONFIG.ai.emergencyOverrideTimeSec;

            if (airContest) {
              cost -= 340;
            } else if (humanInApproach && phase === 'ATTACK') {
              // Human already committed to spike approach -> teammates yield and shift to block-cover!
              cost -= 260;
            } else if (phase === 'SET' && p.data.role !== 'S') {
              cost += 260;
            } else if (urgentBall && !movingToward && p.actionBufferTimer <= 0) {
              cost += 520;
            } else if (movingToward && distToTarget < 165) {
              cost -= 65;
            } else if (distToTarget < 46 && !urgentBall) {
              cost -= 32;
            } else {
              cost += 145;
            }
          }

          if (this.responderIdByTeam[team] === p.data.id) {
            cost -= 32;
          }

          const aiTie = Math.abs(cost - bestAiCost) <= 1e-4;
          if (!p.data.isHuman && (cost < bestAiCost || (aiTie && bestAi && p.data.id < bestAi.data.id))) {
            bestAiCost = cost;
            bestAi = p;
          }
          const candTie = Math.abs(cost - bestCost) <= 1e-4;
          if (cost < bestCost || (candTie && bestCandidate && p.data.id < bestCandidate.data.id)) {
            bestCost = cost;
            bestCandidate = p;
          }
        }

        const chosen = bestCandidate ?? bestAi;
        if (chosen) {
          activeReservation = {
            playerId: chosen.data.id,
            duty: primaryDuty,
            targetX,
            timeRemaining: CONFIG.ai.reservationTimeoutSec,
            ballSig,
          };
          this.reservationByTeam[team] = activeReservation;

          // A2.4 + A2.5 + A2.8: Bounded small position error (<= 20px, 0 on Float) + fast-serve reaction boost!
          if (!chosen.data.isHuman && (this.responderIdByTeam[team] !== chosen.data.id || trajectoryChanged)) {
            const prof = this.getDifficultyProfile(chosen, difficulty);
            const cappedErr = ball.isFloatServe
              ? 0
              : Math.min(AI_CONFIG.receive.maxPositionNoisePx, prof.predictionErrorPx);
            const sign = (this.tacticalCycleCounter[team] + chosen.data.jerseyNumber) % 2 === 0 ? 1 : -1;
            const frac = ((this.tacticalCycleCounter[team] * 37 + chosen.data.jerseyNumber * 13) % 100) / 100;
            const err = sign * (0.25 + frac * 0.75) * cappedErr;
            this.predictedNoiseByPlayer.set(chosen.data.id, err);

            if (this.responderIdByTeam[team] !== chosen.data.id || trajectoryChanged) {
              const isFastServe =
                ball.isServeBall &&
                (ballSpeed >= AI_CONFIG.receive.fastServeSpeedThreshold ||
                  ball.lastServeType === 'jump' ||
                  ball.lastServeType === 'power');
              const condDelayMult = getConditionGameplayModifiers(chosen.condition?.kind).aiReactionDelayMult;
              chosen.aiReactionTimer =
                prof.reactionDelay *
                condDelayMult *
                (isFastServe ? AI_CONFIG.receive.fastServeReactionScale : 1.0);
            }
          }
        }
      }

      // 3. Apply reservation + explicit duties for ALL 3 players on this team
      if (activeReservation) {
        const owner = teamPlayers.find((p) => p.data.id === activeReservation!.playerId) ?? null;
        if (owner) {
          owner.aiDuty = activeReservation.duty;
          if (!owner.data.isHuman) {
            owner.aiAssigned = true;
            this.responderIdByTeam[team] = owner.data.id;
          } else {
            this.responderIdByTeam[team] = null;
          }
          this.receiverIdByTeam[team] = phase === 'RECEIVE' ? owner.data.id : null;
          this.attackerIdByTeam[team] = phase === 'ATTACK' ? owner.data.id : null;

          debugInfo.reservationOwnerId = owner.data.id;
          debugInfo.reservationDuty = activeReservation.duty;
          debugInfo.reservationTimeLeft = activeReservation.timeRemaining;
          debugInfo.receiverId = this.receiverIdByTeam[team];
          debugInfo.attackerId = this.attackerIdByTeam[team];
          debugInfo.blockerId = null;
          debugInfo.tacticNote =
            phase === 'RECEIVE'
              ? `${owner.data.name} đỡ bước 1 (${owner.data.isHuman ? 'PLAYER' : 'AI'})`
              : phase === 'SET'
                ? `${owner.data.name} chuyền hai (${owner.data.isHuman ? 'PLAYER' : 'AI'})`
                : `${owner.data.name} tấn công (${owner.data.isHuman ? 'PLAYER' : 'AI'})`;
        }
      } else {
        this.responderIdByTeam[team] = null;
        debugInfo.reservationOwnerId = null;
        debugInfo.reservationDuty = null;
        debugInfo.reservationTimeLeft = 0;
      }

      // Assign explicit off-ball tactical duties to remaining teammates
      for (const p of teamPlayers) {
        if (activeReservation && p.data.id === activeReservation.playerId) continue;

        if (p.data.role === 'S' && phase === 'RECEIVE') {
          p.aiDuty = 'SETTER';
        } else if ((p.data.role === 'WS' || p.data.role === 'MB') && (phase === 'SET' || phase === 'ATTACK')) {
          p.aiDuty = 'ATTACKER';
        } else {
          p.aiDuty = 'SUPPORT';
        }
      }

      if (human && human.data.role === 'S' && phase === 'SET') {
        debugInfo.setterTargetX = human.x;
      }
    }
  }

  /**
   * Smooth Separation Steering for non-reserved support teammates.
   */
  public resolveNonStackingTargetX(
    player: PlayerEntity,
    desiredX: number,
    allPlayers: readonly PlayerEntity[]
  ): number {
    const team = player.data.team;
    const minX =
      team === 'left'
        ? CONFIG.court.leftBoundX + 18
        : CONFIG.court.netX + CONFIG.court.playerNetBuffer + 18;
    const maxX =
      team === 'left'
        ? CONFIG.court.netX - CONFIG.court.playerNetBuffer - 18
        : CONFIG.court.rightBoundX - 18;

    const clamped = Math.max(minX, Math.min(maxX, desiredX));

    if (player.aiAssigned || player.aiDuty === 'BLOCKER') {
      return clamped;
    }

    let adjusted = clamped;
    const minSep = CONFIG.ai.separationRadiusPx;
    const hyst = CONFIG.ai.separationHysteresisPx;

    for (const mate of allPlayers) {
      if (mate.data.team !== team || mate.data.id === player.data.id) continue;

      const anchorX = mate.aiAssigned ? mate.aiTargetX || mate.x : mate.x;
      const diff = adjusted - anchorX;
      const absDiff = Math.abs(diff);

      if (absDiff < minSep) {
        let pushDir = player.aiSepBias ?? 0;
        if (absDiff > hyst) {
          pushDir = Math.sign(diff);
        } else if (pushDir === 0) {
          pushDir =
            player.data.role === 'WS'
              ? team === 'left'
                ? -1
                : 1
              : team === 'left'
                ? 1
                : -1;
        }

        const overlap = minSep - absDiff;
        let candidate = adjusted + pushDir * (overlap + 6);
        if (candidate < minX || candidate > maxX) {
          pushDir = -pushDir;
          candidate = anchorX + pushDir * minSep;
        }
        player.aiSepBias = pushDir;
        adjusted = Math.max(minX, Math.min(maxX, candidate));
      }
    }

    return adjusted;
  }

  /**
   * B2: Tactical Set Selection with Touch 1 pass quality awareness:
   * - If Touch 1 pass is bad (far from net, low, or BAD grade), always choose safe high 'open' set.
   * - On clean passes, run Quick / Fast / Pipe / Open according to readiness, opponent gaps & TeamPlayStyle.
   */
  public chooseSetStyle(
    setter: PlayerEntity,
    allPlayers: readonly PlayerEntity[],
    rules: MatchRulesState,
    difficulty: Difficulty,
    ball?: BallEntity
  ): SetStyle {
    const prof = this.getDifficultyProfile(setter, difficulty);
    const team = setter.data.team;
    const style = this.playStyleByTeam[team];
    const mb = allPlayers.find((p) => p.data.team === team && p.data.role === 'MB');
    const ws = allPlayers.find((p) => p.data.team === team && p.data.role === 'WS');
    const human = allPlayers.find((p) => p.data.team === team && p.data.isHuman);

    // B2: Bad Touch 1 pass -> high safe 'open' set so attackers have time to adjust
    if (ball) {
      const distFromNet = Math.abs(setter.x - CONFIG.court.netX);
      const passIsBad =
        distFromNet > AI_CONFIG.set.badPassNetDistPx ||
        ball.y > AI_CONFIG.set.badPassLowBallY ||
        ball.lastActionGrade === 'BAD';
      if (passIsBad) {
        this.tacticalDebug[team].plannedSet = 'open';
        this.tacticalDebug[team].tacticNote = `${setter.data.name} chuyền cao an toàn (bước 1 xấu)`;
        return 'open';
      }
    }

    const myScore = team === 'left' ? rules.leftScore : rules.rightScore;
    const oppScore = team === 'left' ? rules.rightScore : rules.leftScore;
    const trailing = myScore < oppScore;
    const matchPointPressure = oppScore >= rules.targetScore - 1;

    if (difficulty === 'easy' && team === 'right' && this.tacticalCycleCounter[team] % 3 !== 0) {
      this.tacticalDebug[team].plannedSet = 'open';
      return 'open';
    }

    // Reactive 2nd-Touch Setter: reads human player's live court position & approach run-up!
    // - Near net (< 145px) OR early jump/charge -> Quick / Minus Tempo right at net before blockers react
    // - Behind 3m attack line (>= attackLineOffset - 16) -> Lofted Pipe Attack for max back-row run-up
    // - Standing still / mid-court neutral -> Standard High Open easy to time
    if (human && human.data.id !== setter.data.id && team === 'left') {
      const humanDistNet = Math.abs(human.x - CONFIG.court.netX);
      const humanEarlyJump = !human.grounded || Boolean(human.jumpChargeActive);
      const humanApproachingNet = human.vx > 45;
      const humanStandingStill = Math.abs(human.vx) <= 30 && human.grounded && !human.jumpChargeActive;

      let chosen: SetStyle = 'open';
      if ((humanDistNet < 145 && (humanEarlyJump || humanApproachingNet || human.data.role === 'MB')) || (humanEarlyJump && humanDistNet < 175)) {
        chosen = 'quick';
        this.tacticalDebug[team].tacticNote = `${setter.data.name} đọc đà sát lưới → Chuyền nhanh Minus Tempo!`;
      } else if (humanDistNet >= CONFIG.court.attackLineOffset - 16 && humanDistNet <= 420) {
        chosen = 'pipe';
        this.tacticalDebug[team].tacticNote = `${setter.data.name} đọc lùi sau 3m → Chuyền Pipe hàng sau!`;
      } else if (humanStandingStill) {
        chosen = 'open';
        this.tacticalDebug[team].tacticNote = `${setter.data.name} thấy chủ công chờ nhịp → Chuyền cao Open!`;
      } else if (humanApproachingNet && humanDistNet < 170) {
        chosen = 'fast';
      }
      this.tacticalDebug[team].plannedSet = chosen;
      return chosen;
    }

    const oppGaps = this.analyzeOpponentGaps(team, allPlayers);
    const mbReadyAtNet = Boolean(
      mb &&
        !mb.data.isHuman &&
        Math.abs(mb.x - CONFIG.court.netX) < 128 &&
        mb.actionCooldown <= 0.05
    );
    const wsReadyPipe = Boolean(
      ws &&
        !ws.data.isHuman &&
        Math.abs(ws.x - CONFIG.court.netX) >= CONFIG.court.attackLineOffset - 24 &&
        ws.actionCooldown <= 0.05
    );

    const scores: Record<SetStyle, number> = {
      open: 58,
      quick: mbReadyAtNet ? 64 : -999,
      fast: 56,
      pipe: wsReadyPipe ? 60 : -999,
    };

    // Strong contrasting TeamPlayStyle identities (The Spike Cross archetypes):
    // - quick_tempo: relentlessly pushes rapid MB/2nd-touch net attacks
    // - power_ace: funnels ~80% of sets to primary WS Ace (open / pipe)
    // - tricky_finesse: deceptive tempo shifts, fast sets, feints & 2nd-touch dumps
    // - iron_wall: steady high sets supporting aggressive early double-block defense
    if (style === 'quick_tempo') {
      if (mbReadyAtNet) scores.quick += 46;
      scores.fast += 24;
    } else if (style === 'power_ace') {
      scores.open += 34;
      if (wsReadyPipe) scores.pipe += 36;
      if (mbReadyAtNet) scores.quick -= 22;
    } else if (style === 'tricky_finesse') {
      scores.fast += 24;
      if (mbReadyAtNet) scores.quick += 10;
    } else if (style === 'iron_wall') {
      scores.open += 18;
    }

    // Apply each Setter's signature personality (High Net / Quick MB / Deep 3m Pipe / Tricky Dump)
    const setterPersonality = getSetterPersonality(setter.data.id);
    for (const st of ['open', 'quick', 'fast', 'pipe'] as SetStyle[]) {
      if (scores[st] > -500) {
        scores[st] += setterPersonality.styleWeights[st];
      }
    }

    if (trailing || matchPointPressure) {
      if (mbReadyAtNet) scores.quick += 12;
      scores.fast += 10;
      if (wsReadyPipe) scores.pipe += 10;
    }

    if (oppGaps.blockerAirborne) {
      if (mbReadyAtNet) scores.quick -= 14;
      if (wsReadyPipe) scores.pipe += 12;
    } else if (mbReadyAtNet) {
      scores.quick += 12;
    }

    if (oppGaps.bestZone === 'deep' && wsReadyPipe) scores.pipe += 14 * prof.gapExploitSkill;
    if (oppGaps.bestZone === 'mid') scores.fast += 12 * prof.gapExploitSkill;

    const kit = getPlayerKit(setter);
    if (kit?.aiHints.prefersQuickSet && mbReadyAtNet) {
      scores.quick += 24;
      scores.fast += 10;
    }
    if (kit?.aiHints.setStyleBias) {
      for (const st of ['open', 'quick', 'fast', 'pipe'] as SetStyle[]) {
        const bias = kit.aiHints.setStyleBias[st];
        if (typeof bias === 'number') {
          scores[st] += bias * 24;
        }
      }
    }

    const cycleMod = this.tacticalCycleCounter[team] % 4;
    if (cycleMod === 0) scores.open += 10;
    else if (cycleMod === 1) scores.fast += 10;
    else if (cycleMod === 2 && mbReadyAtNet) scores.quick += 10;
    else if (cycleMod === 3 && wsReadyPipe) scores.pipe += 10;

    let chosen: SetStyle = 'open';
    let bestScore = -Infinity;
    for (const st of ['open', 'quick', 'fast', 'pipe'] as SetStyle[]) {
      if (scores[st] > bestScore) {
        bestScore = scores[st];
        chosen = st;
      }
    }

    this.tacticalDebug[team].plannedSet = chosen;
    return chosen;
  }

  /**
   * B3: Tactical Offensive Attack Selection driven by all 3 opponent positions, blocker state,
   * set tempo, and emergency safe-clear detection when Touch 3 is out-of-system.
   */
  public chooseAttackType(
    spiker: PlayerEntity,
    allPlayers: readonly PlayerEntity[],
    ball: BallEntity,
    rules: MatchRulesState,
    difficulty: Difficulty
  ): { attackType: AttackType; aimXBias: number; aimYBias: number; tacticLabel: string } {
    const prof = this.getDifficultyProfile(spiker, difficulty);
    const team = spiker.data.team;
    const dir = team === 'left' ? 1 : -1;
    const style = this.playStyleByTeam[team];
    const distFromNet = Math.abs(spiker.x - CONFIG.court.netX);

    const gaps = this.analyzeOpponentGaps(team, allPlayers);
    const myScore = team === 'left' ? rules.leftScore : rules.rightScore;
    const oppScore = team === 'left' ? rules.rightScore : rules.leftScore;
    const deuceOrTight =
      Math.abs(myScore - oppScore) <= 1 && Math.max(myScore, oppScore) >= rules.targetScore - 2;

    // B3: Bad / awkward Touch 3 ball (too low near net top or far back out-of-system) -> safe over-net clear!
    const awkwardBall =
      ball.y > AI_CONFIG.spike.badThirdTouchMaxBallY ||
      (ball.y > CONFIG.court.netTopY + 12 && distFromNet < 120) ||
      distFromNet > AI_CONFIG.spike.badThirdTouchMaxNetDistPx;
    if (awkwardBall) {
      const useTip = distFromNet < 135 && gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx;
      const safeType: AttackType = useTip ? 'tip' : 'roll';
      this.tacticalDebug[team].plannedAttack = safeType;
      const tacticLabel = useTip
        ? 'Bỏ nhỏ an toàn (bước 3 khó)'
        : 'Roll Shot an toàn qua lưới (bước 3 khó)';
      this.tacticalDebug[team].tacticNote = tacticLabel;
      return {
        attackType: safeType,
        aimXBias: useTip ? 0 : gaps.deepGapScore > gaps.midGapScore ? dir * 0.5 : -dir * 0.4,
        aimYBias: useTip ? -0.9 : 0,
        tacticLabel,
      };
    }

    const kit = getPlayerKit(spiker);
    const oppTeam: TeamSide = team === 'left' ? 'right' : 'left';
    const oppPlayers = allPlayers.filter((p) => p.data.team === oppTeam);

    // Setter Dump on open blocker gap or when opponents crowd within net zone (Kitten Dump)
    const dumpSpec = findCharacteristic(spiker, 'setter_dump_gap');
    const crowdWithinPx =
      dumpSpec && typeof dumpSpec.params?.crowdWithinNetPx === 'number'
        ? dumpSpec.params.crowdWithinNetPx
        : 0;
    const oppCrowdedNearNet =
      crowdWithinPx > 0 &&
      Math.abs(spiker.x - CONFIG.court.netX) < 165 &&
      oppPlayers.some((op) => Math.abs(op.x - CONFIG.court.netX) <= crowdWithinPx) &&
      gaps.deepGapScore >= 165;
    const setterPersonality = spiker.data.role === 'S' ? getSetterPersonality(spiker.data.id) : null;
    const personalityWantsDump =
      setterPersonality !== null &&
      setterPersonality.dumpChanceBonus >= 0.2 &&
      rules.touchTeam === team &&
      rules.touchCount === 1 &&
      distFromNet < 155 &&
      gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx * 0.78;

    if (
      personalityWantsDump ||
      ((kit?.aiHints.dumpOnGap || hasCharacteristic(spiker, 'setter_dump_gap')) &&
        ((shouldTriggerSetterDumpGap(spiker, oppPlayers) &&
          gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx * 0.85) ||
          oppCrowdedNearNet))
    ) {
      this.tacticalDebug[team].plannedAttack = 'tip';
      this.tacticalDebug[team].tacticNote = 'Bỏ nhỏ 2 chạm (Setter Dump)';
      return {
        attackType: 'tip',
        aimXBias: oppCrowdedNearNet ? dir * 0.6 : 0,
        aimYBias: -1,
        tacticLabel: 'Bỏ nhỏ 2 chạm (Setter Dump)',
      };
    }

    // 1. Tactical Finesse (Tip / Roll Shot) vs Airborne Blocker or open front zone
    const frontWideOpen =
      gaps.bestZone === 'front' &&
      gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx + 24;
    const blockEvadeWantsFinesse =
      hasCharacteristic(spiker, 'block_evasion') &&
      gaps.blockerAirborne &&
      gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx * 0.85;
    const wantsFinesse =
      blockEvadeWantsFinesse ||
      (prof.gapExploitSkill >= 0.5 &&
        ((gaps.blockerAirborne && (style === 'tricky_finesse' || frontWideOpen || deuceOrTight)) ||
          (style === 'tricky_finesse' && frontWideOpen)));

    if (wantsFinesse) {
      if (distFromNet < 145 && gaps.frontMinDefenderDist > AI_CONFIG.tactics.defenderGapDangerPx) {
        this.tacticalDebug[team].plannedAttack = 'tip';
        this.tacticalDebug[team].tacticNote = 'Bỏ nhỏ qua hàng chắn vào khoảng trống trước lưới';
        return {
          attackType: 'tip',
          aimXBias: 0,
          aimYBias: -1,
          tacticLabel: 'Bỏ nhỏ qua hàng chắn vào khoảng trống trước lưới',
        };
      }
      this.tacticalDebug[team].plannedAttack = 'roll';
      this.tacticalDebug[team].tacticNote = 'Roll Shot vòng qua tay chắn vào khoảng trống';
      return {
        attackType: 'roll',
        aimXBias: gaps.deepGapScore >= gaps.midGapScore ? dir * 0.5 : -dir * 0.55,
        aimYBias: 0,
        tacticLabel: 'Roll Shot vòng qua tay chắn vào khoảng trống',
      };
    }

    // 2. Base Attack Type from set tempo & approach lane
    let attackType: AttackType = 'open';
    if (distFromNet >= CONFIG.court.attackLineOffset - 18 || ball.lastSetStyle === 'pipe') {
      attackType = 'pipe';
    } else if (ball.lastSetStyle === 'quick' || (spiker.data.role === 'MB' && distFromNet < 118)) {
      attackType = 'quick';
    } else if (ball.lastSetStyle === 'fast') {
      attackType = 'fast';
    }

    // 3. Avoid hitting directly into a standing defender (compare Mid Cross vs Deep Line)
    const crossCrowded = gaps.midMinDefenderDist < AI_CONFIG.tactics.defenderGapDangerPx;
    const deepCrowded = gaps.deepMinDefenderDist < AI_CONFIG.tactics.defenderGapDangerPx;

    let aimCross = gaps.midGapScore >= gaps.deepGapScore;
    if (crossCrowded && !deepCrowded) aimCross = false;
    else if (deepCrowded && !crossCrowded) aimCross = true;

    // Lower difficulty exploits gaps less consistently
    if (prof.gapExploitSkill < 0.4) {
      aimCross = this.tacticalCycleCounter[team] % 2 === 0;
    }

    const aimXBias = aimCross ? 0 : dir * 0.85;
    const aimYBias = aimCross ? 0.85 : 0;
    const tacticLabel = aimCross
      ? `${attackType.toUpperCase()} chéo sân né người thủ`
      : `${attackType.toUpperCase()} dọc biên cuối sân`;

    this.tacticalDebug[team].plannedAttack = attackType;
    this.tacticalDebug[team].tacticNote = tacticLabel;

    return { attackType, aimXBias, aimYBias, tacticLabel };
  }

  /**
   * Executes the Tactical AI state machine for a single AI player.
   */
  public updatePlayerAI(
    player: PlayerEntity,
    allPlayers: PlayerEntity[],
    ball: BallEntity,
    prediction: BallPrediction,
    rules: MatchRulesState,
    difficulty: Difficulty,
    dt: number
  ): AIDecision {
    const decision: AIDecision = {
      moveDir: 0,
      wantsJump: false,
      wantsDive: false,
      wantsSkill: false,
      actionType: null,
      attackType: 'open',
      setStyle: 'open',
      aimXBias: 0,
      aimYBias: 0,
      grade: 'GOOD',
    };

    const team = player.data.team;
    const dir = team === 'left' ? 1 : -1;
    const prof = this.getDifficultyProfile(player, difficulty);
    const homeX = this.getHomeX(player);
    const myTouches = rules.touchTeam === team ? rules.touchCount : 0;

    if (!ball.active || !ball.inPlay) {
      player.aiState = 'Idle';
      const readyX = rules.servingTeam !== team ? this.getServeReceiveFormationX(player) : homeX;
      player.aiTargetX = readyX;
      return this.moveToward(player, readyX, decision, 10);
    }

    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const steepDownward = ball.vy > 180 && Math.atan2(ball.vy, Math.max(80, Math.abs(ball.vx))) > 0.36;
    const isDifficultBall = ballSpeed > 660 || steepDownward || ball.isFloatServe;

    // Reaction delay: scales difficulty fairly, NEVER freezes on urgent balls or when arrival ETA is tight (A2.8)
    if (player.aiReactionTimer > 0) {
      player.aiReactionTimer = Math.max(0, player.aiReactionTimer - dt);
      const res = this.reservationByTeam[team];
      const arrivalEta = res
        ? this.estimateArrivalSec(player, res.targetX, difficulty, HITBOX.receivePlatform.radius * player.data.heightScale)
        : 0;
      const canPauseBriefly =
        team === 'right' &&
        difficulty !== 'hard' &&
        prediction.timeToLand > AI_CONFIG.receive.urgentNoPauseTimeSec &&
        arrivalEta + 0.14 < prediction.timeToLand &&
        player.aiAssigned;
      if (canPauseBriefly) {
        player.aiState = 'Predict';
        return decision;
      }
    }

    const effDiff = this.resolveEffectiveDifficulty(team, difficulty);
    const threat = this.readOpponentAttack(team, allPlayers, ball, prof.blockReadAccuracy, effDiff);
    const oppTeam: TeamSide = team === 'left' ? 'right' : 'left';
    const teamStyle = this.playStyleByTeam[team];

    // Track opposing spiker takeoff age per player ID for human-like Jump-Commit Block Baiting (115–190ms delay)
    const oppAirSpiker =
      threat.spiker && !threat.spiker.grounded && Math.abs(threat.spiker.x - CONFIG.court.netX) < 305
        ? threat.spiker
        : null;
    if (oppAirSpiker) {
      // Advance jump age cleanly if updatePlayerAI is called directly in isolated unit tests without assignTeamResponders
      const currentAge = this.jumpAgeByPlayerId.get(oppAirSpiker.data.id) ?? this.spikerJumpAgeByTeam[oppTeam];
      if (this.blockerIdByTeam[team] === player.data.id) {
        const nextAge = Math.min(1.5, currentAge + dt);
        this.jumpAgeByPlayerId.set(oppAirSpiker.data.id, nextAge);
        this.spikerJumpAgeByTeam[oppTeam] = nextAge;
      }
    } else if (this.blockerIdByTeam[team] === player.data.id) {
      this.spikerJumpAgeByTeam[oppTeam] = 0;
    }

    const blockReactionDelay = getBlockReactionDelaySec(effDiff, teamStyle);
    const activeSpikerAge = oppAirSpiker
      ? Math.max(this.jumpAgeByPlayerId.get(oppAirSpiker.data.id) ?? 0, this.spikerJumpAgeByTeam[oppTeam])
      : 0;
    const jumpBaitCommitted =
      oppAirSpiker !== null && activeSpikerAge >= blockReactionDelay;

    // Iron Wall early Double-Block: front-row WS joins MB at the net when opponent spiker jumps,
    // intentionally leaving backcourt open for player Feints/Tips/Roll Shots!
    const isIronWallDoubleBlocker =
      teamStyle === 'iron_wall' &&
      !player.aiAssigned &&
      player.data.role === 'WS' &&
      this.blockerIdByTeam[team] !== null &&
      this.blockerIdByTeam[team] !== player.data.id &&
      threat.spiker !== null &&
      Math.abs(threat.spiker.x - CONFIG.court.netX) < 260 &&
      rules.touchTeam === oppTeam &&
      rules.touchCount >= 1;

    // 1. JUMP-COMMIT BLOCK STATE (Middle Blocker + Iron Wall Double-Blocker at net)
    if (
      ((player.aiAssigned && this.blockerIdByTeam[team] === player.data.id) || isIronWallDoubleBlocker) &&
      threat.spiker
    ) {
      const doubleOffset = isIronWallDoubleBlocker ? 32 : 0;
      const blockX =
        team === 'left'
          ? CONFIG.court.netX - (threat.recommendedBlockOffset + doubleOffset)
          : CONFIG.court.netX + (threat.recommendedBlockOffset + doubleOffset);
      player.aiTargetX = blockX;
      player.aiState = 'Block';
      this.moveToward(player, blockX, decision, 10);

      // Jump-Commit Block Baiting: blocker commits to the spiker's takeoff after human reaction delay
      // (instead of waiting to read post-hit ball trajectory), making fake jumps / feints / delayed spikes work!
      const quickPreJump =
        threat.predictedStyle === 'quick' &&
        ball.y < CONFIG.court.netTopY + 40 &&
        (teamStyle === 'iron_wall' || difficulty === 'hard');
      const oppJumpingOrQuick = jumpBaitCommitted || quickPreJump;

      // Valkyrie / block_hold_charge: pre-charge block gauge while waiting near net before takeoff
      const hasBlockHold = hasCharacteristic(player, 'block_hold_charge');
      if (hasBlockHold && player.grounded && Math.abs(player.x - blockX) < 42) {
        const cState = ensureCharState(player);
        cState.flags.blockHolding = true;
      }

      const styleBlockBonus = teamStyle === 'iron_wall' ? 0.28 : 0;
      const blockGaugeReady =
        !hasBlockHold ||
        ensureCharState(player).gauge >= 0.72 ||
        !threat.spiker.grounded;

      if (
        player.grounded &&
        Math.abs(player.x - blockX) < 44 &&
        oppJumpingOrQuick &&
        blockGaugeReady &&
        (jumpBaitCommitted || Math.random() < (prof.blockChance + styleBlockBonus) * dt * 15)
      ) {
        if (hasBlockHold) {
          ensureCharState(player).flags.blockHolding = false;
        }
        decision.wantsJump = true;
        player.aiLastTriggerKind = 'JUMP';
        player.aiLastTriggerTimer = 0.28;
        if (isIronWallDoubleBlocker) {
          this.tacticalDebug[team].tacticNote = 'Iron Wall dựng chắn đôi sớm!';
        }
      }

      if (!player.grounded && player.actionCooldown <= 0 && player.blockingActiveTimer <= 0) {
        decision.actionType = 'BLOCK';
        const lateFalling = player.vy > 105;
        const canSoftTouch = prof.blockReadAccuracy >= 0.62 && (lateFalling || threat.predictedStyle === 'pipe');
        if (canSoftTouch && lateFalling) {
          decision.aimXBias = -dir;
          decision.aimYBias = 1;
        } else if (this.playStyleByTeam[team] === 'iron_wall' || player.vy <= 40) {
          decision.aimXBias = dir;
          decision.aimYBias = -1;
        }
      }
      if (shouldAIActivateSkill(player, ball, rules, decision.actionType)) {
        decision.wantsSkill = true;
      }
      return decision;
    }

    // 2. NON-RESPONDER PROACTIVE OFF-BALL COORDINATION (B4) + EMERGENCY SCRAMBLE DIVE + BACKCOURT ANCHOR
    if (!player.aiAssigned) {
      // Bug 3 Fix: Emergency Scramble Dive — ANY nearby AI teammate dives to rescue a dying ball (< 0.28s)
      // even if they don't own BallReservation (e.g., owner got out of position or human whiffed!)
      const isIllegalDouble = ball.lastTouchPlayerId === player.data.id && myTouches > 0;
      if (
        !isIllegalDouble &&
        player.grounded &&
        prediction.valid &&
        prediction.landingSide === team &&
        prediction.timeToLand < 0.28 &&
        prediction.timeToLand > 0.02 &&
        ball.active &&
        ball.inPlay
      ) {
        const ownerId = this.reservationByTeam[team]?.playerId ?? null;
        const ownerPlayer = ownerId ? allPlayers.find((p) => p.data.id === ownerId) : null;
        const ownerCloseEnough =
          ownerPlayer &&
          ownerPlayer.grounded &&
          Math.abs(ownerPlayer.x - prediction.landX) < HITBOX.receivePlatform.radius * ownerPlayer.data.heightScale + 22;
        if (!ownerCloseEnough) {
          const scrambleHitboxes = getPlayerHitboxes(player);
          if (this.tryTriggerDive(player, ball, prediction, difficulty, scrambleHitboxes, decision, true)) {
            return decision;
          }
        }
      }

      let desiredX = homeX;
      const flightShift =
        prediction.valid && prediction.landingSide === team
          ? (prediction.landX - homeX) * AI_CONFIG.tactics.defensiveShiftFactor
          : 0;

      const adaptiveShift = this.getAdaptiveDefenseShiftPx(team, effDiff);
      if (player.data.role === 'S') {
        if (myTouches <= 1) {
          desiredX = this.getOptimalSetterX(team, prediction);
        } else {
          // Active block-rebound cover tucked right behind the attacking spiker on Touch 3!
          const attacker = allPlayers.find((p) => p.data.id === this.attackerIdByTeam[team]);
          desiredX = attacker
            ? attacker.x - dir * 118
            : CONFIG.court.netX - dir * 165;
        }
        this.tacticalDebug[team].setterTargetX = desiredX;
      } else if (player.data.role === 'WS') {
        if (this.blockerIdByTeam[team] !== null) {
          // B4: WS actively covers likely opponent spike landing zone behind blocker (including adaptive shift)
          desiredX = threat.recommendedCoverX;
        } else if (myTouches === 0) {
          const baseServeRecv = this.getServeReceiveFormationX(player);
          desiredX = baseServeRecv + flightShift * 0.45 - dir * adaptiveShift;
        } else if (myTouches >= 2 && this.attackerIdByTeam[team] && this.attackerIdByTeam[team] !== player.data.id) {
          // Cover block rebound if another teammate (e.g. MB quick or human) is attacking
          const attacker = allPlayers.find((p) => p.data.id === this.attackerIdByTeam[team]);
          desiredX = attacker ? attacker.x - dir * 130 : CONFIG.court.netX - dir * 195;
        } else {
          const prepOffset = this.playStyleByTeam[team] === 'power_ace' ? 245 : 205;
          desiredX = CONFIG.court.netX - dir * prepOffset;
        }
      } else if (player.data.role === 'MB') {
        if (myTouches === 1) {
          desiredX = CONFIG.court.netX - dir * 86;
        } else if (myTouches === 0) {
          const baseServeRecv = this.getServeReceiveFormationX(player);
          desiredX = baseServeRecv + flightShift * 0.35 - dir * adaptiveShift * 0.5;
        } else {
          desiredX = CONFIG.court.netX - dir * 102;
        }
      }

      // Bug 2 Fix: Permanent Backcourt Anchor — NEVER leave the deep backcourt (112..260 / 1020..1168) deserted!
      // When teammates crowd near the net (e.g. Iron Wall Double Block or mid-court shift), anchor deepest off-ball defender.
      const teammates = allPlayers.filter((p) => p.data.team === team && p.data.id !== player.data.id);
      const anyTeammateInBackcourt = teammates.some((tm) =>
        team === 'left' ? tm.x <= CONFIG.court.leftBoundX + 165 : tm.x >= CONFIG.court.rightBoundX - 165
      );
      const shouldAnchorBackcourt =
        !anyTeammateInBackcourt &&
        (myTouches === 0 || this.blockerIdByTeam[team] !== null) &&
        (player.data.role === 'WS' ||
          (player.data.role === 'S' &&
            (teamStyle === 'iron_wall' || teammates.every((tm) => Math.abs(tm.x - CONFIG.court.netX) < 250))));
      if (shouldAnchorBackcourt) {
        const backAnchorX =
          team === 'left' ? CONFIG.court.leftBoundX + 115 : CONFIG.court.rightBoundX - 115;
        desiredX =
          team === 'left' ? Math.min(desiredX, backAnchorX) : Math.max(desiredX, backAnchorX);
      }

      const spacedX = this.resolveNonStackingTargetX(player, desiredX, allPlayers);
      player.aiTargetX = spacedX;

      const dist = Math.abs(player.x - spacedX);
      player.aiState = dist > 18 ? 'Recover' : 'Idle';
      return this.moveToward(player, spacedX, decision, 12);
    }

    // 3. ASSIGNED PRIMARY BALL OWNER
    const noise = ball.isFloatServe ? 0 : (this.predictedNoiseByPlayer.get(player.data.id) ?? 0);
    const minX =
      team === 'left'
        ? CONFIG.court.leftBoundX - 24
        : CONFIG.court.netX + CONFIG.court.playerNetBuffer + 12;
    const maxX =
      team === 'left'
        ? CONFIG.court.netX - CONFIG.court.playerNetBuffer - 12
        : CONFIG.court.rightBoundX + 24;

    const wantSpike = myTouches >= 2;
    const wantSet = myTouches === 1;
    const pScale = player.data.heightScale;
    const hitboxes = getPlayerHitboxes(player);

    // =========================================================================
    // A) SPIKE EXECUTION (A1.1 air-intercept jump, A1.2 windup lead, A1.3 low Touch 3 rescue)
    // =========================================================================
    if (wantSpike) {
      player.aiState = 'Spike';
      const jumpBase = this.estimateJumpProfile(player, undefined, allPlayers, ball);
      const probeIntercept = this.findAirIntercept(prediction, ball, jumpBase.apexHandY + 10);

      // Adapt desired contact height to the set arc (high open set -> near apex; low quick set -> arc peak)
      const isLowQuickArc = probeIntercept.peakY > jumpBase.apexHandY + 14;
      const desiredContactY = isLowQuickArc
        ? Math.min(
            CONFIG.court.floorY - AI_CONFIG.spike.minSafeSpikeHeightAboveFloorPx,
            probeIntercept.peakY + 6
          )
        : jumpBase.apexHandY + 10;

      const airIntercept = this.findAirIntercept(prediction, ball, desiredContactY);
      const jumpProfile = this.estimateJumpProfile(player, desiredContactY, allPlayers, ball);
      const requiredJumpTime = isLowQuickArc ? jumpProfile.timeToTargetY : jumpProfile.timeToApex;

      // Bug 4 Fix: Zero horizontal spike noise on Normal/Hard & align ball strictly 18–22px IN FRONT of forehead
      // so Contact-Point Driven spikes always dive cleanly IN-COURT instead of sailing out behind head!
      const spikeNoise = difficulty === 'easy' ? noise * 0.25 : 0;
      const rawSpikeX = Math.max(minX, Math.min(maxX, airIntercept.x + spikeNoise));
      const oppHasNetBlocker = allPlayers.some(
        (op) =>
          op.data.team !== team &&
          (!op.grounded || op.aiDuty === 'BLOCKER') &&
          Math.abs(op.x - CONFIG.court.netX) < 115
      );
      // Mild evasion offset that NEVER pushes ball behind AI's head
      const blockEvasionShift = shouldTriggerBlockEvasion(player, prediction, oppHasNetBlocker)
        ? -dir * 12
        : 0;
      const frontForeheadOffset = 20 * pScale;
      const spikeStandX = Math.max(
        minX,
        Math.min(maxX, rawSpikeX - dir * frontForeheadOffset + blockEvasionShift)
      );

      // Record F3 debug air-intercept target
      player.aiInterceptX = airIntercept.x;
      player.aiInterceptY = airIntercept.y;
      player.aiTimeToIntercept = airIntercept.time;
      player.aiTargetX = spikeStandX;

      const distToJumpSpot = Math.abs(player.x - spikeStandX);
      if (distToJumpSpot > 6) {
        this.moveToward(player, spikeStandX, decision, 6);
      }

      // A1.1: Jump timed strictly to AIR INTERCEPT minus jump ascent/plant time!
      const ballHighEnoughToSpike =
        airIntercept.y <= CONFIG.court.floorY - AI_CONFIG.spike.minSafeSpikeHeightAboveFloorPx &&
        ball.y > 26;

      // Data-driven Approach Gauge AI (e.g. energize_approach): auto-charge based on ball ETA
      const approachDecision = evaluateAiApproachGauge(
        player,
        airIntercept.time,
        ballHighEnoughToSpike,
        distToJumpSpot,
        requiredJumpTime,
        dt
      );
      if (approachDecision.handled && !ballHighEnoughToSpike) {
        const st = ensureCharState(player);
        st.charging = false;
        st.gauge = 0;
      }

      const inJumpWindow =
        airIntercept.time <= requiredJumpTime + AI_CONFIG.spike.jumpTimingToleranceSec &&
        airIntercept.time >= Math.max(0.06, requiredJumpTime - AI_CONFIG.spike.maxEarlyJumpMarginSec);
      const runningTowardSpot =
        (spikeStandX - player.x) * player.vx > 0 && Math.abs(player.vx) >= 120;
      const maxJumpHorizDist = runningTowardSpot
        ? AI_CONFIG.spike.maxApproachJumpDistPx
        : AI_CONFIG.spike.maxHorizontalDistToJumpPx;

      if (
        player.grounded &&
        ballHighEnoughToSpike &&
        distToJumpSpot <= maxJumpHorizDist &&
        (inJumpWindow || approachDecision.shouldJumpNow)
      ) {
        if (approachDecision.handled) {
          ensureCharState(player).charging = false;
        }
        decision.wantsJump = true;
        player.aiLastTriggerKind = 'JUMP';
        player.aiLastTriggerTimer = 0.34;
      }

      // Midair hold charge AI (Sora / Akira): smoothly charge midair gauge while airborne before swing!
      const midairSpec = findCharacteristic(player, 'midair_hold_charge');
      if (!player.grounded && midairSpec) {
        const st = ensureCharState(player);
        st.flags.midairHolding = true;
        const chargeSec = Math.max(0.18, getSpecNum(player, midairSpec, 'chargeDurationSec', 0.55));
        st.midairChargeRatio = Math.min(1, st.midairChargeRatio + dt / chargeSec);
        st.gauge = st.midairChargeRatio * st.maxGauge;
        if (midairSpec.params?.showsAimReticle === true) {
          const gaps = this.analyzeOpponentGaps(team, allPlayers);
          const oppNetNear = dir === 1 ? CONFIG.court.netX + 135 : CONFIG.court.netX - 135;
          const oppMid = dir === 1 ? CONFIG.court.netX + 290 : CONFIG.court.netX - 290;
          const oppDeep = dir === 1 ? CONFIG.court.netX + 430 : CONFIG.court.netX - 430;
          st.aimTargetX =
            gaps.bestZone === 'front' ? oppNetNear : gaps.bestZone === 'deep' ? oppDeep : oppMid;
        }
      }

      // A1.2: Airborne windup lead (~50-95ms early based on predicted ball & EXTENDED spike_swing hand position!)
      // Fixes pre-swing hand-pose mismatch (previously read cocked-back jump pose instead of extended contact pose).
      const canDoubleSpikeAI =
        !player.spikeContactApplied &&
        ensureCharState(player).airSwingCount === 1 &&
        canTriggerDoubleAirSwing(player);
      if (
        !player.grounded &&
        ((player.actionCooldown <= 0 && (player.spikeWindowPhase ?? 'none') === 'none') || canDoubleSpikeAI)
      ) {
        const chosen = this.chooseAttackType(player, allPlayers, ball, rules, difficulty);
        const prepSec = this.estimateSpikePrepSec(player, chosen.attackType);
        const tEarly = prepSec + AI_CONFIG.spike.swingLeadExtraSec;
        const tMid = prepSec + 0.052;
        const tLate = prepSec + 0.095;
        const speedMult = this.getDifficultyProfile(player, difficulty).speedMultiplier;

        // Exact extended spike_swing contact hand offsets (NOT pre-swing jump pose!)
        const swingHandRelX = dir * AI_CONFIG.spike.swingContactForwardOffsetPx * pScale;
        const swingHandRelY = -AI_CONFIG.spike.swingContactHeightAboveFeetPx * pScale;

        const ballEarly = this.predictBallStateAt(ball, tEarly);
        const playerEarly = this.predictAirPlayerAt(player, tEarly, spikeStandX, speedMult);
        const handEarlyX = playerEarly.x + swingHandRelX;
        const handEarlyY = playerEarly.y + swingHandRelY;
        const distEarly = Math.hypot(ballEarly.x - handEarlyX, ballEarly.y - handEarlyY);

        const ballMid = this.predictBallStateAt(ball, tMid);
        const playerMid = this.predictAirPlayerAt(player, tMid, spikeStandX, speedMult);
        const handMidX = playerMid.x + swingHandRelX;
        const handMidY = playerMid.y + swingHandRelY;
        const distMid = Math.hypot(ballMid.x - handMidX, ballMid.y - handMidY);

        const ballLate = this.predictBallStateAt(ball, tLate);
        const playerLate = this.predictAirPlayerAt(player, tLate, spikeStandX, speedMult);
        const handLateX = playerLate.x + swingHandRelX;
        const handLateY = playerLate.y + swingHandRelY;
        const distLate = Math.hypot(ballLate.x - handLateX, ballLate.y - handLateY);

        // Swept segment check across the contact window [tEarly -> tLate] so steep/fast sets never tunnel past
        const sweptWindow = sweptSegmentToPointDistance(
          ballEarly.x - handEarlyX,
          ballEarly.y - handEarlyY,
          ballLate.x - handLateX,
          ballLate.y - handLateY,
          0,
          0
        );

        const curSwingDist = Math.hypot(
          ball.x - (player.x + swingHandRelX),
          ball.y - (player.y + swingHandRelY)
        );
        const triggerRadius =
          ball.radius + hitboxes.spikeHand.radius + AI_CONFIG.spike.swingTriggerRadiusMarginPx;

        if (
          distEarly <= triggerRadius ||
          distMid <= triggerRadius ||
          distLate <= triggerRadius ||
          sweptWindow.dist <= triggerRadius - 2 ||
          curSwingDist <= triggerRadius - 4
        ) {
          if (midairSpec) {
            ensureCharState(player).flags.midairHolding = false;
          }
          // Pre-Swing Out/Net Safety Check under Contact-Point physics (checked across early & mid windup):
          // If ball drifted behind AI's head (relX < -6) or too low near net (< 20px above tape), switch to safe 'roll'/'tip'!
          const minPredictedRelX = Math.min(
            (ballEarly.x - playerEarly.x) * dir,
            (ballMid.x - playerMid.x) * dir
          );
          const minPredictedHeightAboveNet = Math.min(
            CONFIG.court.netTopY - ballEarly.y,
            CONFIG.court.netTopY - ballMid.y
          );
          let safeAttackType = chosen.attackType;
          if (minPredictedRelX < -6) {
            safeAttackType = 'roll';
          } else if (minPredictedHeightAboveNet < 20 && safeAttackType !== 'tip' && safeAttackType !== 'roll') {
            safeAttackType = Math.abs(playerEarly.x - CONFIG.court.netX) < 130 ? 'tip' : 'roll';
          }
          decision.actionType = 'SPIKE';
          decision.attackType = safeAttackType;
          decision.aimXBias = chosen.aimXBias;
          decision.aimYBias = chosen.aimYBias;
          decision.grade = this.rollAIGrade(player, difficulty);
          player.aiLastTriggerKind = 'SWING';
          player.aiLastTriggerTimer = 0.34;
        }
      } else if (player.grounded && player.actionCooldown <= 0) {
        // A1.3: Grounded Touch 3 rescue — NEVER use overhead SET on a waist/hip-height ball!
        const tooLateToJump =
          ball.y > CONFIG.court.floorY - AI_CONFIG.spike.minSafeSpikeHeightAboveFloorPx ||
          airIntercept.time < 0.22;

        if (tooLateToJump) {
          const leadSec = Math.min(0.055, AI_CONFIG.receive.velocityLeadFrames * CONFIG.canvas.fixedDt);
          const ballNext = this.predictBallStateAt(ball, leadSec);
          const lowCutoffY = player.y - AI_CONFIG.set.lowPassThresholdAboveFeetPx * pScale;
          const ballIsLow = ball.y > lowCutoffY || ballNext.y > lowCutoffY;

          const rcvSeg = sweptSegmentToPointDistance(
            ball.x,
            ball.y,
            ballNext.x,
            ballNext.y,
            hitboxes.receivePlatform.x,
            hitboxes.receivePlatform.y
          );
          const setSeg = sweptSegmentToPointDistance(
            ball.x,
            ball.y,
            ballNext.x,
            ballNext.y,
            hitboxes.setHands.x,
            hitboxes.setHands.y
          );

          if (!ballIsLow && setSeg.dist <= ball.radius + hitboxes.setHands.radius + 14 && ball.vy > -80) {
            decision.actionType = 'SET';
            decision.setStyle = 'open';
            decision.grade = 'NORMAL';
            player.aiLastTriggerKind = 'SET';
            player.aiLastTriggerTimer = 0.25;
          } else if (
            rcvSeg.dist <= ball.radius + hitboxes.receivePlatform.radius + 18 &&
            (ball.vy > -30 || ballNext.vy > 0)
          ) {
            // Low forearm clear over the net (uses receivePlatform hitbox!)
            decision.actionType = 'RECEIVE';
            decision.grade = 'NORMAL';
            player.aiLastTriggerKind = 'RECEIVE';
            player.aiLastTriggerTimer = 0.25;
          } else {
            // Emergency Dive rescue on Touch 3 if ball is dropping out of standing reach
            this.tryTriggerDive(player, ball, prediction, difficulty, hitboxes, decision);
          }
        }
      }

      if (shouldAIActivateSkill(player, ball, rules, decision.actionType)) {
        decision.wantsSkill = true;
      }
      return decision;
    }

    // =========================================================================
    // B) SET EXECUTION (A3.10 height-aware SET vs forearm RECEIVE bump on low Touch 1 passes)
    // =========================================================================
    if (wantSet) {
      const setIntercept = this.findAirIntercept(
        prediction,
        ball,
        CONFIG.court.floorY + HITBOX.setHands.offsetY * pScale
      );
      const rcvIntercept = this.findAirIntercept(
        prediction,
        ball,
        CONFIG.court.floorY + HITBOX.receivePlatform.offsetY * pScale
      );

      const lowCutoffY = player.y - AI_CONFIG.set.lowPassThresholdAboveFeetPx * pScale;
      const incomingLow = setIntercept.peakY > lowCutoffY || ball.y > lowCutoffY;

      const rawSetX = Math.max(
        minX,
        Math.min(maxX, (incomingLow ? rcvIntercept.x : setIntercept.x) + noise * 0.5)
      );
      const moveSetX = incomingLow
        ? Math.max(minX, Math.min(maxX, rawSetX - dir * HITBOX.receivePlatform.offsetX * pScale))
        : rawSetX;

      player.aiInterceptX = incomingLow ? rcvIntercept.x : setIntercept.x;
      player.aiInterceptY = incomingLow ? rcvIntercept.y : setIntercept.y;
      player.aiTimeToIntercept = incomingLow ? rcvIntercept.time : setIntercept.time;
      player.aiTargetX = moveSetX;
      this.tacticalDebug[team].setterTargetX = rawSetX;

      const distSet = Math.abs(player.x - moveSetX);
      if (distSet > 10) {
        player.aiState = 'Move';
        this.moveToward(player, moveSetX, decision, 8);
      } else {
        player.aiState = 'Set';
      }

      if (player.actionCooldown <= 0) {
        const leadSec = Math.min(0.05, AI_CONFIG.set.velocityLeadFrames * CONFIG.canvas.fixedDt);
        const ballNext = this.predictBallStateAt(ball, leadSec);
        const setLeadPx = Math.max(
          AI_CONFIG.set.minSetLeadPx,
          Math.min(AI_CONFIG.set.maxSetLeadPx, ballSpeed * leadSec * 0.5)
        );

        const setSeg = sweptSegmentToPointDistance(
          ball.x,
          ball.y,
          ballNext.x,
          ballNext.y,
          hitboxes.setHands.x,
          hitboxes.setHands.y
        );
        const rcvSeg = sweptSegmentToPointDistance(
          ball.x,
          ball.y,
          ballNext.x,
          ballNext.y,
          hitboxes.receivePlatform.x,
          hitboxes.receivePlatform.y
        );

        const ballOverhead = ball.y <= lowCutoffY;
        if (ballOverhead && setSeg.dist <= ball.radius + hitboxes.setHands.radius + setLeadPx && ball.vy > -120) {
          decision.actionType = 'SET';
          decision.setStyle = this.chooseSetStyle(player, allPlayers, rules, difficulty, ball);
          // Give extra loft if pass is far from net
          if (Math.abs(player.x - CONFIG.court.netX) > AI_CONFIG.set.badPassNetDistPx) {
            decision.aimYBias = -0.6;
          }
          decision.grade = this.rollAIGrade(player, difficulty);
          player.aiLastTriggerKind = 'SET';
          player.aiLastTriggerTimer = 0.25;
        } else if (
          !ballOverhead &&
          rcvSeg.dist <= ball.radius + hitboxes.receivePlatform.radius + setLeadPx &&
          (ball.vy > -35 || ballNext.vy > 0)
        ) {
          // A3.10: Low pass at chest/waist height -> forearm bump-set using receivePlatform!
          player.aiState = 'Receive';
          decision.actionType = 'RECEIVE';
          decision.grade = this.rollAIGrade(player, difficulty, Math.random, true);
          player.aiLastTriggerKind = 'RECEIVE';
          player.aiLastTriggerTimer = 0.25;
          this.tacticalDebug[team].tacticNote = `${player.data.name} đệm cẳng tay cứu bước 2 thấp`;
        } else if (ball.y > lowCutoffY - 10) {
          this.tryTriggerDive(player, ball, prediction, difficulty, hitboxes, decision);
        }
      }

      if (shouldAIActivateSkill(player, ball, rules, decision.actionType)) {
        decision.wantsSkill = true;
      }
      return decision;
    }

    // =========================================================================
    // C) DEFENSIVE RECEIVE OR DIVE RESCUE (A2.4, A2.5, A2.7, A2.9)
    // =========================================================================
    const rcvIntercept = this.findAirIntercept(
      prediction,
      ball,
      CONFIG.court.floorY + HITBOX.receivePlatform.offsetY * pScale
    );
    const rawRcvX = Math.max(minX, Math.min(maxX, rcvIntercept.x + noise));
    // Track live ball closely on Float serves or low descents
    const trackLiveLow =
      (ball.isFloatServe && prediction.timeToLand < 0.34) ||
      (ball.y > CONFIG.court.floorY - 145 && ball.vy > 0);
    const desiredBallX = trackLiveLow
      ? Math.max(minX, Math.min(maxX, rcvIntercept.x * 0.65 + ball.x * 0.35 + noise * 0.3))
      : rawRcvX;
    const moveTargetX = Math.max(
      minX,
      Math.min(maxX, desiredBallX - dir * HITBOX.receivePlatform.offsetX * pScale)
    );

    player.aiInterceptX = rcvIntercept.x;
    player.aiInterceptY = rcvIntercept.y;
    player.aiTimeToIntercept = rcvIntercept.time;
    player.aiTargetX = moveTargetX;

    const distToTarget = Math.abs(player.x - moveTargetX);
    if (distToTarget > 8) {
      player.aiState = 'Move';
      this.moveToward(player, moveTargetX, decision, 8);
    } else {
      player.aiState = 'Receive';
    }

    // A2.7: Velocity-scaled receive activation (no deliberate extremeSpikeMiss!)
    if (player.actionCooldown <= 0 && player.lockedPose !== 'dive') {
      const leadSec = Math.min(0.065, AI_CONFIG.receive.velocityLeadFrames * CONFIG.canvas.fixedDt);
      const ballNext = this.predictBallStateAt(ball, leadSec);
      const dynamicLeadPx = Math.max(
        AI_CONFIG.receive.minReceiveLeadPx,
        Math.min(AI_CONFIG.receive.maxReceiveLeadPx, ballSpeed * leadSec * 0.52)
      );

      const curReceiveDist = Math.hypot(
        ball.x - hitboxes.receivePlatform.x,
        ball.y - hitboxes.receivePlatform.y
      );
      const swept = sweptSegmentToPointDistance(
        ball.x,
        ball.y,
        ballNext.x,
        ballNext.y,
        hitboxes.receivePlatform.x,
        hitboxes.receivePlatform.y
      );
      const combinedRadius = ball.radius + hitboxes.receivePlatform.radius;

      if (
        (curReceiveDist <= combinedRadius + dynamicLeadPx || swept.dist <= combinedRadius + 12) &&
        (ball.vy > -35 || ballNext.vy > 0)
      ) {
        player.aiState = 'Receive';
        decision.actionType = 'RECEIVE';
        decision.grade = this.rollAIGrade(player, difficulty, Math.random, isDifficultBall);
        player.aiLastTriggerKind = 'RECEIVE';
        player.aiLastTriggerTimer = 0.25;
        return decision;
      }

      // A2.9: Early, reliable Dive ONLY when standing run cannot arrive in time!
      if (this.tryTriggerDive(player, ball, prediction, difficulty, hitboxes, decision)) {
        return decision;
      }
    }

    player.aiState = distToTarget > 16 ? 'Move' : 'Receive';
    return decision;
  }

  /**
   * A2.9: Evaluates and triggers an early, reliable Dive lunge ONLY when standing arrival
   * will fall short and the ball is within dive lunge reach.
   */
  private tryTriggerDive(
    player: PlayerEntity,
    ball: BallEntity,
    prediction: BallPrediction,
    difficulty: Difficulty,
    hitboxes: ReturnType<typeof getPlayerHitboxes>,
    decision: AIDecision,
    isEmergencyScramble: boolean = false
  ): boolean {
    if (
      !player.grounded ||
      player.actionCooldown > 0 ||
      (player.aiDiveCooldown ?? 0) > 0 ||
      player.pendingActionIntent === 'dive' ||
      player.lockedPose === 'dive' ||
      player.stamina < AI_CONFIG.dive.aiDiveStaminaCost
    ) {
      return false;
    }

    const effDiff = this.resolveEffectiveDifficulty(player.data.team, difficulty);
    const diffMaxHorizDist = AI_CONFIG.dive.maxHorizDistByDifficulty[effDiff];
    const pScale = player.data.heightScale;
    const standingReach = ball.radius + hitboxes.receivePlatform.radius;
    const distToPlatformX = Math.abs(prediction.landX - hitboxes.receivePlatform.x);
    const distBallX = Math.abs(ball.x - player.x);
    const distLandX = Math.abs(prediction.landX - player.x);
    const eta = this.estimateArrivalSec(player, prediction.landX, difficulty, standingReach * 0.92);

    const cannotReachStanding =
      eta > prediction.timeToLand - AI_CONFIG.dive.etaDeficitThresholdSec &&
      distToPlatformX > standingReach + 6;
    const maxLungeReach = Math.min(
      diffMaxHorizDist,
      CONFIG.actions.diveLungeSpeed * Math.min(0.24, Math.max(0.13, prediction.timeToLand)) +
        HITBOX.diveReach.radius * pScale +
        ball.radius +
        10
    );

    const myShieldRatio = this.teamShieldRatioByTeam[player.data.team];
    const incomingBallSpeed = Math.hypot(ball.vx, ball.vy);
    // Low-Shield Preservation Slide: limited to moderate range & never bypasses cooldown/stamina
    const shieldPreservationSlide =
      myShieldRatio < 0.25 &&
      incomingBallSpeed >= 820 &&
      distBallX <= Math.min(diffMaxHorizDist, maxLungeReach) &&
      distBallX >= 26 &&
      ball.y > CONFIG.court.floorY - AI_CONFIG.dive.minBallYFromFloorPx - 16 &&
      ball.vy > AI_CONFIG.dive.minBallVy * 0.85 &&
      prediction.timeToLand < AI_CONFIG.dive.maxTimeToLandSec + 0.03;

    // Fast Laser Dive & Emergency Scramble Dive: tightened lunge padding so clean corner spikes score!
    const fastLaserDive =
      cannotReachStanding &&
      incomingBallSpeed >= 820 &&
      prediction.timeToLand < 0.34 &&
      Math.min(distBallX, distLandX) <= maxLungeReach + AI_CONFIG.dive.extraLungePaddingPx;
    const emergencyScrambleDive =
      isEmergencyScramble &&
      prediction.timeToLand < 0.28 &&
      Math.min(distBallX, distLandX) <= maxLungeReach + AI_CONFIG.dive.extraLungePaddingPx;

    const floatLateGateOk = !ball.isFloatServe || prediction.timeToLand <= 0.30;
    const needsDive =
      emergencyScrambleDive ||
      fastLaserDive ||
      shieldPreservationSlide ||
      (floatLateGateOk &&
        cannotReachStanding &&
        distBallX <= Math.min(diffMaxHorizDist, maxLungeReach) &&
        ball.y > CONFIG.court.floorY - AI_CONFIG.dive.minBallYFromFloorPx &&
        ball.vy > AI_CONFIG.dive.minBallVy &&
        prediction.timeToLand < AI_CONFIG.dive.maxTimeToLandSec);

    if (!needsDive) return false;

    const prof = this.getDifficultyProfile(player, difficulty);
    // Normal & Hard dive cleanly when off cooldown; Easy dives less frequently
    const diveProb = isEmergencyScramble
      ? 1.0
      : effDiff === 'easy'
        ? Math.min(0.65, prof.diveChance)
        : 1.0;
    if (Math.random() <= diveProb) {
      player.aiState = 'Dive';
      decision.wantsDive = true;
      decision.moveDir = prediction.landX >= player.x ? 1 : -1;
      decision.aimXBias = decision.moveDir;
      decision.actionType = 'DIVE';
      decision.grade = Math.random() < 0.4 ? 'GOOD' : 'NORMAL';
      player.aiLastTriggerKind = 'DIVE';
      player.aiLastTriggerTimer = 0.32;
      this.tacticalDebug[player.data.team].tacticNote = isEmergencyScramble
        ? `${player.data.name} lao người cứu bóng khẩn cấp!`
        : `${player.data.name} bay người cứu bóng khó!`;
      return true;
    }
    return false;
  }

  private moveToward(
    player: PlayerEntity,
    targetX: number,
    decision: AIDecision,
    deadzone: number
  ): AIDecision {
    const dx = targetX - player.x;
    if (Math.abs(dx) > deadzone) {
      decision.moveDir = dx > 0 ? 1 : -1;
    }
    return decision;
  }
}

/**
 * Resolves the per-player AI slide-dig cooldown duration (seconds).
 * Left AI teammates stay consistent at 'normal' (3.2s) regardless of opponent difficulty.
 */
export function getAiDiveCooldownSec(team: TeamSide, difficulty: Difficulty): number {
  const effectiveDiff: Difficulty = team === 'left' ? 'normal' : difficulty;
  return AI_CONFIG.dive.cooldownSecByDifficulty[effectiveDiff];
}

/**
 * Pure intercept movement solver for Mobile 'auto' control mode:
 * steers the human player toward incoming ball landing X, Touch 2 set peak, or net block spot
 * without taking away manual jump/spike/rcv/slide/block button timing.
 */
export function computeAutoInterceptMoveDir(
  player: PlayerEntity,
  allPlayers: readonly PlayerEntity[],
  ball: BallEntity,
  prediction: BallPrediction,
  rules: MatchRulesState
): { moveDir: -1 | 0 | 1; speedRatio: number; targetX: number } {
  const team = player.data.team;
  const dir = team === 'left' ? 1 : -1;
  const minX =
    team === 'left'
      ? CONFIG.court.leftBoundX + 36
      : CONFIG.court.netX + CONFIG.court.playerNetBuffer + 24;
  const maxX =
    team === 'left'
      ? CONFIG.court.netX - CONFIG.court.playerNetBuffer - 24
      : CONFIG.court.rightBoundX - 36;

  let targetX: number = CONFIG.formation[team][player.data.role];
  const myTouches = rules.touchTeam === team ? rules.touchCount : 0;
  const ballOnMySide = team === 'left' ? ball.x <= CONFIG.court.netX + 18 : ball.x >= CONFIG.court.netX - 18;
  const comingToMySide =
    prediction.valid && prediction.landingSide === team;

  if (ballOnMySide || comingToMySide) {
    if (myTouches >= 2 || (myTouches >= 1 && ball.lastTouchTeam === team && player.data.role !== 'S')) {
      // Ball set for attack: position right behind peak / landing intercept for optimal jump timing
      const setX = prediction.valid && prediction.landingSide === team
        ? prediction.landX
        : ball.x + ball.vx * 0.24;
      targetX = setX - dir * 24;
    } else if (myTouches === 1 && player.data.role === 'S') {
      // Setter moves under Touch 1 pass
      targetX = prediction.valid && prediction.landingSide === team ? prediction.landX : ball.x + ball.vx * 0.18;
    } else if (myTouches === 1 && player.data.role !== 'S') {
      // Spiker readies approach behind attack line unless nobody else covers the pass
      const setter = allPlayers.find((m) => m.data.team === team && m.data.role === 'S');
      const setterClose = setter && Math.abs(setter.x - (prediction.landX || ball.x)) < 190;
      if (setterClose) {
        targetX = CONFIG.court.netX - dir * (player.data.role === 'MB' ? 92 : 148);
      } else {
        targetX = prediction.valid ? prediction.landX : ball.x;
      }
    } else {
      // Touch 0 receive: intercept incoming ball landing spot
      targetX = prediction.valid && prediction.landingSide === team
        ? prediction.landX
        : ball.x + ball.vx * 0.22;
    }
  } else {
    // Ball on opponent side: blocker shadows net if near net or opponent is setting up an attack, else recover to base role anchor
    const oppSpikerAirborne = allPlayers.some(
      (op) => op.data.team !== team && !op.grounded && Math.abs(op.x - CONFIG.court.netX) < 165
    );
    const oppSettingAttack = rules.touchTeam !== team && rules.touchCount >= 1;
    if (
      player.data.role === 'MB' ||
      ((oppSpikerAirborne || oppSettingAttack) && Math.abs(player.x - CONFIG.court.netX) < 155)
    ) {
      targetX = CONFIG.court.netX - dir * 64;
    } else {
      targetX = CONFIG.formation[team][player.data.role];
    }
  }

  const clampedX = Math.max(minX, Math.min(maxX, targetX));
  const dx = clampedX - player.x;
  if (Math.abs(dx) <= 10) {
    return { moveDir: 0, speedRatio: 0, targetX: clampedX };
  }
  return {
    moveDir: dx > 0 ? 1 : -1,
    speedRatio: Math.min(1, Math.max(0.45, Math.abs(dx) / 52)),
    targetX: clampedX,
  };
}

