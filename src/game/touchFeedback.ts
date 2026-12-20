import { CONFIG } from './config.ts';
import {
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_PERFECT_RING_RADIUS_H,
  VFX_TOUCH_ARC_RADIUS_H,
  VFX_TOUCH_CALLOUT_OFFSET_H,
  vfxUnitsToPx,
} from './vfxLimits.ts';
import type { SkillId, TimingGrade } from './types.ts';

export type TouchFeedbackKind =
  | 'receive'
  | 'set'
  | 'dive'
  | 'normal_spike'
  | 'perfect_spike'
  | 'block_success'
  | 'block_break'
  | 'special_skill';

export interface TouchFeedbackPacket {
  touchId: number;
  kind: TouchFeedbackKind;
  x: number;
  y: number;
  outVx: number;
  outVy: number;
  speedPx: number;
  speedKmh: number;
  /** Optional incoming ball speed (km/h) before contact for reactive dig/receive SFX scaling */
  incomingSpeedKmh?: number;
  grade: TimingGrade;
  skillId: SkillId | null;
  charHeightH: number;
  color: string;
  label?: string;
  directionReversed: boolean;
}

export type TouchVfxCueMode =
  | 'short_arc'
  | 'tapered_trail'
  | 'hand_flash_ring'
  | 'block_deflect'
  | 'signature';

export interface ResolvedTouchFeedbackPlan {
  touchId: number;
  kind: TouchFeedbackKind;
  priority: number;
  /** Fixed simulation steps (at 1/60s) for hit-stop (never stacked) */
  hitstopSteps: number;
  hitstopSec: number;
  /** Camera directional kick magnitude (px) */
  cameraKickPx: number;
  /** Camera shake trauma (0..1) */
  cameraTrauma: number;
  /** Camera zoom pulse (<= 0.03 for Perfect Spike) */
  cameraZoomBoost: number;
  /** Camera Dutch tilt degrees (0 when reducedMotion) */
  cameraTiltDeg: number;
  /** Whether camera should immediately track rebound ball */
  cameraTrackRebound: boolean;
  /** Whether camera must return quickly before next contact */
  cameraQuickReturnSec: number;
  /** Cancel residual shake and sever old ball trail on direction reversal */
  cancelPreviousShake: boolean;
  severOldTrail: boolean;
  /** Point-of-contact VFX cue (always kept even under reducedMotion) */
  vfxCue: TouchVfxCueMode;
  /** Primary contact radius in px, derived strictly from charHeightH */
  cueRadiusPx: number;
  /** Contact cue duration in seconds */
  cueDurationSec: number;
  /** Tapered trail fade lifetime in seconds */
  trailFadeSec: number;
  /** Whether full-screen flash / impact frame is permitted */
  allowFullscreenFlash: boolean;
  /** Audio cue classification */
  audioCue: 'soft_pass' | 'normal_spike' | 'perfect_spike_bass' | 'block_solid' | 'heavy_break_skill';
  audioBgmDuckSec: number;
  /** Single callout position offset away from outgoing trajectory */
  calloutX: number;
  calloutY: number;
  calloutText: string | null;
}

export interface TouchFeedbackResolveOptions {
  reducedMotion?: boolean;
  hitstopScale?: number;
  shakeScale?: number;
  lowQuality?: boolean;
  /** Optional ceiling on hitstop steps (e.g., 2 steps max in Online mode for snappy zero-desync feel) */
  maxHitstopSteps?: number;
}

const TOUCH_PRIORITY: Record<TouchFeedbackKind, number> = {
  receive: 1,
  set: 1,
  dive: 2,
  normal_spike: 3,
  block_success: 4,
  perfect_spike: 5,
  block_break: 6,
  special_skill: 7,
};

/**
 * Picks strictly the highest-intensity TouchFeedbackKind when multiple signals
 * describe the same contact event — never stacks hit-stop or duplicates cues.
 */
export function selectPrimaryTouchKind(
  candidates: readonly TouchFeedbackKind[]
): TouchFeedbackKind {
  if (candidates.length === 0) return 'receive';
  let best = candidates[0];
  let bestPrio = TOUCH_PRIORITY[best] ?? 0;
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i];
    const prio = TOUCH_PRIORITY[c] ?? 0;
    if (prio > bestPrio) {
      best = c;
      bestPrio = prio;
    }
  }
  return best;
}

/**
 * Computes a callout anchor offset away from the outgoing ball trajectory so
 * the single active label never blocks the ball, hitting hand, or net tape.
 */
export function computeOffsetCalloutPosition(
  x: number,
  y: number,
  outVx: number,
  outVy: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): { x: number; y: number } {
  const offsetDist = vfxUnitsToPx(VFX_TOUCH_CALLOUT_OFFSET_H, charHeightH);
  const len = Math.hypot(outVx, outVy);
  let nx = 0;
  let ny = -1;
  if (len > 1e-3) {
    // Pick the upward-pointing perpendicular normal to outgoing ball velocity
    const ux = outVx / len;
    const uy = outVy / len;
    const perp1X = -uy;
    const perp1Y = ux;
    const perp2X = uy;
    const perp2Y = -ux;
    if (perp1Y <= perp2Y) {
      nx = perp1X;
      ny = perp1Y;
    } else {
      nx = perp2X;
      ny = perp2Y;
    }
    // Bias slightly upward and backward from trajectory so the flight corridor stays clear
    ny = Math.min(-0.55, ny - 0.35);
    nx = nx * 0.7 - ux * 0.35;
    const nLen = Math.hypot(nx, ny) || 1;
    nx /= nLen;
    ny /= nLen;
  }

  const rawX = x + nx * offsetDist;
  const rawY = y + ny * offsetDist;
  return {
    x: Math.max(120, Math.min(CONFIG.canvas.width - 120, rawX)),
    y: Math.max(108, Math.min(CONFIG.court.floorY - 64, rawY)),
  };
}

/**
 * Resolves a single authoritative VFX + Camera + Audio plan for one ball touch.
 * Strictly honors Phase 2 caps:
 * - Receive/Set: 0 hitstop, short directional arc, steady camera
 * - Normal Spike: 0-1 step hitstop, tapered trail 80-120 ms, light directional shake
 * - Perfect Spike: 2-3 step hitstop, hand flash + ring 120-180 ms, bass punch, zoom <= 3%
 * - Block Success: 1-2 step hitstop, sever old trail, cancel old shake, track rebound
 * - Block Break / Special Skill: 3-4 step hitstop, single signature effect, short BGM duck
 * - Reduced Motion: zero shake/tilt/fullscreen flash while keeping clear point-of-contact cues
 */
export function resolveTouchFeedbackPlan(
  packet: TouchFeedbackPacket,
  options: TouchFeedbackResolveOptions = {}
): ResolvedTouchFeedbackPlan {
  const fixedDt = CONFIG.canvas.fixedDt;
  const reducedMotion = Boolean(options.reducedMotion);
  const hitstopScale = Math.max(0, Math.min(2, options.hitstopScale ?? 1));
  const shakeScale = reducedMotion ? 0 : Math.max(0, Math.min(2, options.shakeScale ?? 1));
  const lowQuality = Boolean(options.lowQuality);
  const H = Math.max(64, packet.charHeightH || VFX_DEFAULT_CHAR_HEIGHT_H);
  const calloutPos = computeOffsetCalloutPosition(packet.x, packet.y, packet.outVx, packet.outVy, H);

  let hitstopSteps = 0;
  let cameraKickPx = 0;
  let cameraTrauma = 0;
  let cameraZoomBoost = 0;
  let cameraTiltDeg = 0;
  let cameraTrackRebound = false;
  let cameraQuickReturnSec = 0.24;
  let severOldTrail = packet.directionReversed;
  let cancelPreviousShake = packet.directionReversed;
  let vfxCue: TouchVfxCueMode = 'short_arc';
  let cueRadiusPx = vfxUnitsToPx(VFX_TOUCH_ARC_RADIUS_H, H);
  let cueDurationSec = 0.095;
  let trailFadeSec = 0.09;
  let allowFullscreenFlash = false;
  let audioCue: ResolvedTouchFeedbackPlan['audioCue'] = 'soft_pass';
  let audioBgmDuckSec = 0;

  switch (packet.kind) {
    case 'receive':
    case 'set':
    case 'dive': {
      hitstopSteps = 0;
      cameraKickPx = 0;
      cameraTrauma = 0;
      cameraZoomBoost = 0;
      cameraTiltDeg = 0;
      vfxCue = 'short_arc';
      cueRadiusPx = vfxUnitsToPx(VFX_TOUCH_ARC_RADIUS_H, H);
      cueDurationSec = 0.095;
      trailFadeSec = 0.08;
      audioCue = 'soft_pass';
      break;
    }
    case 'normal_spike': {
      hitstopSteps = packet.grade === 'GOOD' ? 1 : 0;
      cameraKickPx = 5.5 * shakeScale;
      cameraTrauma = 0.14 * shakeScale;
      cameraZoomBoost = 0;
      cameraTiltDeg = 0;
      vfxCue = 'tapered_trail';
      cueRadiusPx = vfxUnitsToPx(VFX_TOUCH_ARC_RADIUS_H * 1.15, H);
      cueDurationSec = 0.1;
      trailFadeSec = 0.1; // 80-120 ms tapered trail
      audioCue = 'normal_spike';
      break;
    }
    case 'perfect_spike': {
      hitstopSteps = packet.speedKmh >= 145 ? 3 : 2;
      cameraKickPx = 10.5 * shakeScale;
      cameraTrauma = 0.24 * shakeScale;
      cameraZoomBoost = reducedMotion ? 0 : 0.03; // Hard capped <= 3%
      cameraTiltDeg = reducedMotion ? 0 : 1.6 * shakeScale;
      cameraQuickReturnSec = 0.24;
      vfxCue = 'hand_flash_ring';
      cueRadiusPx = vfxUnitsToPx(VFX_PERFECT_RING_RADIUS_H, H);
      cueDurationSec = 0.15; // 120-180 ms shockwave ring
      trailFadeSec = 0.12;
      allowFullscreenFlash = !reducedMotion && !lowQuality && packet.speedKmh >= 150;
      audioCue = 'perfect_spike_bass';
      audioBgmDuckSec = 0.12;
      break;
    }
    case 'block_success': {
      hitstopSteps = packet.grade === 'PERFECT' ? 2 : 1;
      cameraKickPx = 7.5 * shakeScale;
      cameraTrauma = 0.18 * shakeScale;
      cameraZoomBoost = reducedMotion ? 0 : 0.015;
      cameraTiltDeg = 0;
      cameraTrackRebound = true;
      cameraQuickReturnSec = 0.2;
      severOldTrail = true;
      cancelPreviousShake = true;
      vfxCue = 'block_deflect';
      cueRadiusPx = vfxUnitsToPx(VFX_PERFECT_RING_RADIUS_H * 0.85, H);
      cueDurationSec = 0.12;
      trailFadeSec = 0.11;
      audioCue = 'block_solid';
      break;
    }
    case 'block_break':
    case 'special_skill': {
      hitstopSteps = packet.kind === 'special_skill' ? 4 : 3;
      cameraKickPx = 13 * shakeScale;
      cameraTrauma = 0.3 * shakeScale;
      cameraZoomBoost = reducedMotion ? 0 : 0.03; // Keep court readable & return fast
      cameraTiltDeg = reducedMotion ? 0 : 2.1 * shakeScale;
      cameraTrackRebound = packet.kind === 'block_break';
      cameraQuickReturnSec = 0.22;
      severOldTrail = true;
      cancelPreviousShake = true;
      vfxCue = 'signature';
      cueRadiusPx = vfxUnitsToPx(VFX_PERFECT_RING_RADIUS_H * 1.12, H);
      cueDurationSec = 0.16;
      trailFadeSec = 0.14;
      allowFullscreenFlash = !reducedMotion && !lowQuality;
      audioCue = 'heavy_break_skill';
      audioBgmDuckSec = 0.22;
      break;
    }
  }

  const maxCap =
    typeof options.maxHitstopSteps === 'number'
      ? Math.max(0, Math.min(4, Math.floor(options.maxHitstopSteps)))
      : 4;
  const effectiveSteps = Math.min(maxCap, Math.max(0, Math.round(hitstopSteps * hitstopScale)));
  const hitstopSec = Math.min(maxCap * fixedDt, effectiveSteps * fixedDt);

  return {
    touchId: packet.touchId,
    kind: packet.kind,
    priority: TOUCH_PRIORITY[packet.kind],
    hitstopSteps: effectiveSteps,
    hitstopSec,
    cameraKickPx,
    cameraTrauma,
    cameraZoomBoost: reducedMotion ? 0 : Math.min(0.03, cameraZoomBoost),
    cameraTiltDeg: reducedMotion ? 0 : cameraTiltDeg,
    cameraTrackRebound,
    cameraQuickReturnSec,
    cancelPreviousShake,
    severOldTrail,
    vfxCue,
    cueRadiusPx,
    cueDurationSec,
    trailFadeSec,
    allowFullscreenFlash,
    audioCue,
    audioBgmDuckSec,
    calloutX: calloutPos.x,
    calloutY: calloutPos.y,
    calloutText: packet.label ?? null,
  };
}
