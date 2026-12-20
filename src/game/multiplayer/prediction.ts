import { getCharacterGameplayModifiers } from '../characterSystem.ts';
import { stepServeMovement, computeServeJumpVelocity } from '../serveController.ts';
import { onlineVelocity } from '../courtMotion.ts';
import { CONFIG } from '../config.ts';
import { computeEffectiveAirGravity, computeSpikeJumpVelocity } from '../jumpController.ts';
import type { BallEntity, PlayerEntity, RallyPhase, ServeType } from '../types.ts';
import type { NetPlayerSnapshot } from './protocol.ts';

/**
 * Pure Client-Side Prediction & Smooth Reconciliation for the local human player
 * in Online Multiplayer. Mirrors authoritativeSim.ts kinematics 1:1 for 0 ms
 * local movement & jump responsiveness with jitter-free server reconciliation.
 */

export interface PredictedInputSample {
  seq: number;
  moveInput: number;
  wantsJump: boolean;
  dt: number;
  serveType?: ServeType;
}

export interface PredictedKinematics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
}

const MAX_PENDING_INPUTS = 48;
const RECONCILE_DEADZONE_PX = 6;
const RECONCILE_HARD_SNAP_PX = 80;
const RECONCILE_SMOOTH_RATE = 18; // ~80ms smooth exponential convergence

/**
 * Resolves the canonical character ID (e.g. 'nishikawa', 'hana') from an online
 * seat or entity ID (`seat_0_nishikawa` -> `nishikawa`) so VFX & audio match 1:1.
 */
export function resolveOnlineBaseCharacterId(
  entityId: string | undefined | null,
  seatCharacterId?: string | null
): string {
  if (seatCharacterId && seatCharacterId.trim().length > 0) {
    return seatCharacterId.trim();
  }
  const raw = entityId ?? 'hana';
  const m = /^seat_\d+_(.+)$/.exec(raw);
  return m ? m[1] : raw;
}

/**
 * Steps a single player's horizontal & vertical kinematics matching authoritativeSim.ts.
 */
export function stepPredictedKinematics(
  state: PredictedKinematics,
  player: PlayerEntity,
  allPlayers: PlayerEntity[],
  ball: BallEntity,
  moveInput: number,
  wantsJump: boolean,
  dt: number,
  serveType?: ServeType
): PredictedKinematics {
  let { x, y, vx, vy, grounded } = state;
  if (serveType) {
    const server = { ...player, ...state };
    stepServeMovement(server, moveInput, dt, grounded ? 'approach' : 'air_jump');
    x = server.x;
    vx = server.vx;
    if (grounded && wantsJump && ['jump', 'power', 'float'].includes(serveType)) {
      vy = computeServeJumpVelocity(server, serveType);
      grounded = false;
    }
  } else {
    const mods = getCharacterGameplayModifiers(player, allPlayers);
    vx = onlineVelocity(player, vx, grounded, moveInput, dt, mods.speedMult);
    const court = CONFIG.court;
    const buffer = court.netThickness * 0.5 + court.playerNetBuffer;
    // Allow the server to return from behind the baseline without teleporting.
    const left = player.data.team === 'left';
    const minX = left ? Math.min(x, court.leftBoundX - 24) : court.netX + buffer;
    const maxX = left ? court.netX - buffer : Math.max(x, court.rightBoundX + 24);
    x = Math.max(minX, Math.min(maxX, x + vx * dt));
    if (wantsJump && grounded) {
      vy = computeSpikeJumpVelocity(player, allPlayers, ball);
      grounded = false;
    }
  }

  if (!grounded) {
    const effGrav = computeEffectiveAirGravity(player, true);
    vy += effGrav * dt;
    y += vy * dt;
    if (y >= CONFIG.court.floorY) {
      y = CONFIG.court.floorY;
      vy = 0;
      grounded = true;
    }
  }

  return { x, y, vx, vy, grounded };
}

export class LocalPlayerPredictor {
  private pending: PredictedInputSample[] = [];
  private lastAckSeq = 0;
  private initialized = false;

  public reset(): void {
    this.pending = [];
    this.lastAckSeq = 0;
    this.initialized = false;
  }

  public getPendingCount(): number {
    return this.pending.length;
  }

  public getLastAckSeq(): number {
    return this.lastAckSeq;
  }

  /**
   * Applies local run/jump input immediately (0 ms latency) and buffers the sample
   * for replay against future authoritative snapshots.
   */
  public predictStep(
    entity: PlayerEntity,
    allPlayers: PlayerEntity[],
    ball: BallEntity,
    seq: number,
    moveInput: number,
    wantsJump: boolean,
    dt: number,
    serveType?: ServeType
  ): void {
    if (!this.initialized) {
      this.initialized = true;
    }
    this.pending.push({ seq, moveInput, wantsJump, dt, serveType });
    if (this.pending.length > MAX_PENDING_INPUTS) {
      this.pending.shift();
    }

    const next = stepPredictedKinematics(
      {
        x: entity.x,
        y: entity.y,
        vx: entity.vx,
        vy: entity.vy,
        grounded: entity.grounded,
      },
      entity,
      allPlayers,
      ball,
      moveInput,
      wantsJump,
      dt, serveType
    );
    entity.x = next.x;
    entity.y = next.y;
    entity.vx = next.vx;
    entity.vy = next.vy;
    entity.grounded = next.grounded;
  }

  /**
   * Reconciles the locally predicted player against the latest authoritative server snapshot.
   * - Discards acknowledged inputs (seq <= ackSeq)
   * - Replays unacknowledged inputs on top of server state
   * - Applies smooth reconciliation: < 6px ignored, 6..80px eased (~80ms), > 80px or serve reset snaps cleanly
   */
  public reconcile(
    entity: PlayerEntity,
    serverPlayer: NetPlayerSnapshot,
    ackSeq: number,
    rallyPhase: RallyPhase,
    allPlayers: PlayerEntity[],
    ball: BallEntity,
    dt: number
  ): { errorPx: number; mode: 'snap' | 'smooth' | 'deadzone' } {
    if (ackSeq > this.lastAckSeq) {
      this.lastAckSeq = ackSeq;
    }
    if (this.pending.length > 0 && this.lastAckSeq > 0) {
      let dropCount = 0;
      while (dropCount < this.pending.length && this.pending[dropCount].seq <= this.lastAckSeq) {
        dropCount += 1;
      }
      if (dropCount > 0) {
        this.pending.splice(0, dropCount);
      }
    }

    if (!this.initialized || rallyPhase === 'serve_ready' || rallyPhase === 'point_scored') {
      this.initialized = true;
      this.pending = [];
      entity.prevX = entity.x = serverPlayer.x;
      entity.prevY = entity.y = serverPlayer.y;
      entity.vx = serverPlayer.vx;
      entity.vy = serverPlayer.vy;
      entity.grounded = serverPlayer.grounded;
      return { errorPx: 0, mode: 'snap' };
    }

    // Replay unacknowledged local inputs on top of authoritative server state
    let target: PredictedKinematics = {
      x: serverPlayer.x,
      y: serverPlayer.y,
      vx: serverPlayer.vx,
      vy: serverPlayer.vy,
      grounded: serverPlayer.grounded,
    };
    for (let i = 0; i < this.pending.length; i++) {
      const sample = this.pending[i];
      if (sample.serveType && rallyPhase !== 'serve_tossed') continue;
      target = stepPredictedKinematics(
        target,
        entity,
        allPlayers,
        ball,
        sample.moveInput,
        sample.wantsJump,
        sample.dt, sample.serveType
      );
    }

    const errorPx = Math.hypot(target.x - entity.x, target.y - entity.y);
    if (errorPx > RECONCILE_HARD_SNAP_PX) {
      entity.prevX = entity.x = target.x;
      entity.prevY = entity.y = target.y;
      entity.vx = target.vx;
      entity.vy = target.vy;
      entity.grounded = target.grounded;
      return { errorPx, mode: 'snap' };
    }

    if (errorPx < RECONCILE_DEADZONE_PX) {
      return { errorPx, mode: 'deadzone' };
    }

    const alpha = 1 - Math.exp(-RECONCILE_SMOOTH_RATE * Math.max(1 / 120, dt));
    entity.x += (target.x - entity.x) * alpha;
    entity.y += (target.y - entity.y) * alpha;
    entity.vx += (target.vx - entity.vx) * alpha;
    entity.vy += (target.vy - entity.vy) * alpha;
    if (Math.abs(entity.y - CONFIG.court.floorY) < 2 && target.grounded) {
      entity.y = CONFIG.court.floorY;
      entity.grounded = true;
    } else if (!target.grounded && entity.y < CONFIG.court.floorY - 2) {
      entity.grounded = false;
    }
    return { errorPx, mode: 'smooth' };
  }
}
