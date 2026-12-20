import {neutral,type Atmosphere} from './venue';
import { CONFIG } from './config';
import type { PoseName, BonePose, ExpressionName, PlayerEntity, PlayerRole, TeamSide, TimingGrade } from './types';

// Pure, zero-GC match presentation controllers:
// - Pre-allocated instant-replay ring buffer for standout points (Perfect Spike, Skill, Block, Ace)
// - Diagonal anime point-transition curtain wipe
// - Special play player callout banner (name, role, move title, character id)
// - Match-point / deuce / timing-sweet-spot evaluators

export interface ReplayPlayerFrame {
  currentPose: PoseName;
  poseTime: number;
  vx: number;
  vy: number;
  grounded: boolean;
  strikeTarget: { x: number; y: number; remaining: number };
  id: string;
  x: number;
  y: number;
  facing: 1 | -1;
  expression: ExpressionName;
  isBlinking: boolean;
  hairAngle: number;
  accessoryAngle: number;
  hitFlashTimer: number;
  skillAuraIntensity: number;
  fatigueVisual: number;
  pose: BonePose;
}

export interface ReplayFrame {
  atmosphere: Atmosphere;
  valid: boolean;
  ballX: number;
  ballY: number;
  ballRot: number;
  ballActive: boolean;
  ballHitFlash: number;
  netFlex: number;
  players: ReplayPlayerFrame[];
}

export interface SpecialBannerState {
  active: boolean;
  characterId: string;
  playerName: string;
  role: PlayerRole;
  team: TeamSide;
  moveLabel: string;
  accentColor: string;
  timer: number;
  duration: number;
}

export interface PointWipeState {
  active: boolean;
  elapsed: number;
  duration: number;
  midpointFired: boolean;
  teamColor: string;
}

function createZeroPose(): BonePose {
  return {
    torsoX: 0,
    torsoY: 0,
    torsoRot: 0,
    headRot: 0,
    leftShoulderRot: 0,
    leftElbowRot: 0,
    rightShoulderRot: 0,
    rightElbowRot: 0,
    leftHipRot: 0,
    leftKneeRot: 0,
    rightHipRot: 0,
    rightKneeRot: 0,
    scaleX: 1,
    scaleY: 1,
  };
}

function copyPoseInto(src: BonePose, dst: BonePose): void {
  dst.torsoX = src.torsoX;
  dst.torsoY = src.torsoY;
  dst.torsoRot = src.torsoRot;
  dst.headRot = src.headRot;
  dst.leftShoulderRot = src.leftShoulderRot;
  dst.leftElbowRot = src.leftElbowRot;
  dst.rightShoulderRot = src.rightShoulderRot;
  dst.rightElbowRot = src.rightElbowRot;
  dst.leftHipRot = src.leftHipRot;
  dst.leftKneeRot = src.leftKneeRot;
  dst.rightHipRot = src.rightHipRot;
  dst.rightKneeRot = src.rightKneeRot;
  dst.scaleX = src.scaleX;
  dst.scaleY = src.scaleY;
}

/**
 * Fixed-capacity ring buffer that records the last N simulation frames in-place
 * with zero per-frame object allocations, then plays back a crisp slow-mo highlight clip.
 */
export class ReplayBuffer {
  private readonly capacity: number;
  private readonly frames: ReplayFrame[];
  private writeIndex = 0;
  private recordedCount = 0;

  // Active playback state
  private playing = false;
  private playStartIdx = 0;
  private playLength = 0;
  private playCursor = 0;
  private playSpeed = 0.55;
  private highlightLabel = 'HIGHLIGHT REPLAY';
  private focusX = CONFIG.canvas.width * 0.5;
  private focusY = CONFIG.canvas.height * 0.45;

  constructor(capacity: number = 90, maxPlayers: number = 6) {
    this.capacity = Math.max(16, capacity);
    this.frames = [];
    for (let i = 0; i < this.capacity; i++) {
      const players: ReplayPlayerFrame[] = [];
      for (let p = 0; p < maxPlayers; p++) {
        players.push({
          id: '',
          currentPose: 'idle',
          poseTime: 0, vx: 0, vy: 0, grounded: true,
          strikeTarget: { x: 0, y: 0, remaining: 0 },
          x: 0,
          y: CONFIG.court.floorY,
          facing: 1,
          expression: 'normal',
          isBlinking: false,
          hairAngle: 0,
          accessoryAngle: 0,
          hitFlashTimer: 0,
          skillAuraIntensity: 0,
          fatigueVisual: 0,
          pose: createZeroPose(),
        });
      }
      this.frames.push({
        valid: false,
        atmosphere:neutral(),
        ballX: 640,
        ballY: 360,
        ballRot: 0,
        ballActive: false,
        ballHitFlash: 0,
        netFlex: 0,
        players,
      });
    }
  }

  public getCapacity(): number {
    return this.capacity;
  }

  public getRecordedCount(): number {
    return this.recordedCount;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getHighlightLabel(): string {
    return this.highlightLabel;
  }

  public getFocusPoint(): { x: number; y: number } {
    return { x: this.focusX, y: this.focusY };
  }

  public getProgress(): number {
    if (!this.playing || this.playLength <= 1) return 0;
    return Math.max(0, Math.min(1, this.playCursor / (this.playLength - 1)));
  }

  public clear(): void {
    this.writeIndex = 0;
    this.recordedCount = 0;
    this.playing = false;
    this.playCursor = 0;
    this.playLength = 0;
    for (let i = 0; i < this.capacity; i++) {
      this.frames[i].valid = false;
    }
  }

  public record(
    ballX: number,
    ballY: number,
    ballRot: number,
    ballActive: boolean,
    ballHitFlash: number,
    netFlex: number,
    players: readonly PlayerEntity[],
    atmosphere?:Atmosphere
  ): void {
    if (this.playing) return;
    const slot = this.frames[this.writeIndex];
    slot.valid = true;
    Object.assign(slot.atmosphere,atmosphere??neutral());
    slot.ballX = ballX;
    slot.ballY = ballY;
    slot.ballRot = ballRot;
    slot.ballActive = ballActive;
    slot.ballHitFlash = ballHitFlash;
    slot.netFlex = netFlex;

    const count = Math.min(players.length, slot.players.length);
    for (let i = 0; i < count; i++) {
      const src = players[i];
      const dst = slot.players[i];
      dst.id = src.data.id;
      dst.currentPose = src.rig.currentPose;
      dst.poseTime = src.rig.poseTime;
      dst.vx = src.vx;
      dst.vy = src.vy;
      dst.grounded = src.grounded;
      const strike = src.rig.strikeTarget;
      dst.strikeTarget.x = strike?.x ?? 0;
      dst.strikeTarget.y = strike?.y ?? 0;
      dst.strikeTarget.remaining = strike?.remaining ?? 0;
      dst.x = src.x;
      dst.y = src.y;
      dst.facing = src.facing;
      dst.expression = src.rig.expression;
      dst.isBlinking = src.rig.isBlinking;
      dst.hairAngle = src.rig.hairSpring.angle;
      dst.accessoryAngle = src.rig.accessorySpring.angle;
      dst.hitFlashTimer = src.rig.hitFlashTimer;
      dst.skillAuraIntensity = src.rig.skillAuraIntensity;
      dst.fatigueVisual = src.rig.fatigueVisual;
      copyPoseInto(src.rig.blendPose, dst.pose);
    }

    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    if (this.recordedCount < this.capacity) {
      this.recordedCount += 1;
    }
  }

  /**
   * Begins slow-motion playback of the last `clipFrames` recorded frames.
   * Returns true if enough frames were available to start playback.
   */
  public startPlayback(
    clipFrames: number,
    speed: number,
    label: string,
    focusX: number,
    focusY: number
  ): boolean {
    const usable = Math.min(this.recordedCount, Math.max(12, clipFrames));
    if (usable < 18) return false;

    this.playLength = usable;
    this.playStartIdx = (this.writeIndex - usable + this.capacity) % this.capacity;
    this.playCursor = 0;
    this.playSpeed = Math.max(0.25, Math.min(1.0, speed));
    this.highlightLabel = label;
    this.focusX = focusX;
    this.focusY = focusY;
    this.playing = true;
    return true;
  }

  public stopPlayback(): void {
    this.playing = false;
    this.playCursor = 0;
  }

  /**
   * Advances playback cursor by real `dt`. Returns false once playback completes.
   */
  public stepPlayback(dt: number): boolean {
    if (!this.playing) return false;
    this.playCursor += dt * 60 * this.playSpeed;
    if (this.playCursor >= this.playLength - 1) {
      this.playing = false;
      return false;
    }
    return true;
  }

  public getCurrentFrame(lookback = 0): ReplayFrame | null {
    if (!this.playing || this.playLength <= 0) return null;
    const offset = Math.min(this.playLength - 1, Math.floor(this.playCursor));
    if (offset < lookback) return null;
    const idx = (this.playStartIdx + offset - lookback) % this.capacity;
    const frame = this.frames[idx];
    return frame.valid ? frame : null;
  }
}

/**
 * Evaluates whether either team is currently at Match Point (1 point away from winning)
 * and/or in Deuce.
 */
export function evaluateMatchStakes(
  leftScore: number,
  rightScore: number,
  targetScore: number
): { isMatchPoint: boolean; matchPointTeam: TeamSide | 'both' | null; isDeuce: boolean } {
  const isDeuce = targetScore > CONFIG.rules.baseTargetScore;
  const leftAt = leftScore >= targetScore - 1;
  const rightAt = rightScore >= targetScore - 1;
  if (leftAt && rightAt) {
    return { isMatchPoint: true, matchPointTeam: 'both', isDeuce: true };
  }
  if (leftAt) {
    return { isMatchPoint: true, matchPointTeam: 'left', isDeuce };
  }
  if (rightAt) {
    return { isMatchPoint: true, matchPointTeam: 'right', isDeuce };
  }
  return { isMatchPoint: false, matchPointTeam: null, isDeuce };
}

/**
 * Computes a normalized 0..1 timing quality indicator for an airborne player preparing to spike
 * (1.0 = exact jump apex & hand alignment for Perfect Spike, 0.0 = far off).
 */
export function computeAirSpikeTimingRatio(
  playerVy: number,
  ballY: number,
  idealHandY: number
): { active: boolean; quality: number; predictedGrade: TimingGrade } {
  const absVy = Math.abs(playerVy);
  const alignDiff = Math.abs(ballY - idealHandY);
  const vyScore = Math.max(0, 1 - absVy / 540);
  const alignScore = Math.max(0, 1 - alignDiff / 140);
  const quality = Math.max(0, Math.min(1, vyScore * 0.62 + alignScore * 0.38));

  let predictedGrade: TimingGrade = 'BAD';
  if (absVy <= CONFIG.timing.perfectVyMax && alignDiff <= CONFIG.timing.perfectAlignMaxPx) {
    predictedGrade = 'PERFECT';
  } else if (absVy <= CONFIG.timing.goodVyMax && alignDiff <= CONFIG.timing.goodAlignMaxPx) {
    predictedGrade = 'GOOD';
  } else if (absVy <= CONFIG.timing.normalVyMax) {
    predictedGrade = 'NORMAL';
  }

  return {
    active: alignDiff < 165,
    quality,
    predictedGrade,
  };
}

/**
 * Computes a smooth anime slow-motion time-scale ramp:
 * holds `minScale` cleanly during the dramatic contact window (first 45%),
 * then smoothly eases back toward 1.0x so the ball visually accelerates out of impact.
 */
export function computeSlowMoTimeScale(
  remainingSec: number,
  totalDurationSec: number,
  minScale: number
): number {
  if (remainingSec <= 0 || totalDurationSec <= 0) return 1.0;
  const clampedRem = Math.max(0, Math.min(totalDurationSec, remainingSec));
  const elapsedFrac = 1 - clampedRem / totalDurationSec;
  const clampedMin = Math.max(0.15, Math.min(1.0, minScale));
  if (elapsedFrac <= 0.45) return clampedMin;
  const t = (elapsedFrac - 0.45) / 0.55;
  const smooth = t * t * (3 - 2 * t);
  return clampedMin + (1.0 - clampedMin) * smooth;
}

/**
 * Normalized attack/sustain/release envelope (0..1) for background dim & cinema accent timing.
 */
export function computeCinematicEnvelope(remainingSec: number, totalDurationSec: number): number {
  if (remainingSec <= 0 || totalDurationSec <= 0) return 0;
  const t = Math.max(0, Math.min(1, remainingSec / totalDurationSec));
  // Smooth ease-out release curve
  return Math.pow(t, 0.72);
}

