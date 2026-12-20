import { CONFIG } from './config';
import type { ServeState, TeamSide } from './types';

// Pure, frame-rate independent wide volleyball camera controller.
// Frames both courts, serving zones behind baselines, high tosses, high sets,
// full jump heights, and spike trajectories while strictly clamping inside gym backdrop bounds.

export interface BackdropBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface CameraVisibleBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Directional Impact Shake & Contact Micro-Zoom state (The Spike Cross Super Impact feel):
 * Kicks the camera along the exact ball flight vector + subtle punch-zoom toward contact point.
 */
export interface DirectionalImpactState {
  offsetX: number;
  offsetY: number;
  velX: number;
  velY: number;
  zoomPulse: number;
  focusX: number;
  focusY: number;
  timer: number;
}

export function createDirectionalImpactState(): DirectionalImpactState {
  return {
    offsetX: 0,
    offsetY: 0,
    velX: 0,
    velY: 0,
    zoomPulse: 0,
    focusX: CONFIG.canvas.width * 0.5,
    focusY: CONFIG.canvas.height * 0.5,
    timer: 0,
  };
}

export function resetDirectionalImpact(state: DirectionalImpactState): void {
  state.offsetX = 0;
  state.offsetY = 0;
  state.velX = 0;
  state.velY = 0;
  state.zoomPulse = 0;
  state.timer = 0;
}

export function triggerDirectionalImpact(
  state: DirectionalImpactState,
  dirX: number,
  dirY: number,
  magnitudePx: number,
  zoomBoost: number = 0.03,
  focusX: number = CONFIG.canvas.width * 0.5,
  focusY: number = CONFIG.canvas.height * 0.5,
  replacePrevious: boolean = false
): void {
  if (replacePrevious) {
    resetDirectionalImpact(state);
  }
  const len = Math.hypot(dirX, dirY);
  const nx = len > 0.001 ? dirX / len : 1;
  const ny = len > 0.001 ? dirY / len : 0.35;
  const mag = Math.max(0, Math.min(26, magnitudePx));
  // Instant directional kick along ball flight direction + damped spring recoil
  state.offsetX = Math.max(-26, Math.min(26, (replacePrevious ? 0 : state.offsetX) + nx * mag));
  state.offsetY = Math.max(-22, Math.min(22, (replacePrevious ? 0 : state.offsetY) + ny * mag));
  state.velX = nx * mag * 5.2;
  state.velY = ny * mag * 5.2;
  state.zoomPulse = replacePrevious
    ? Math.max(0, Math.min(0.11, zoomBoost))
    : Math.max(state.zoomPulse, Math.max(0, Math.min(0.11, zoomBoost)));
  state.focusX = focusX;
  state.focusY = focusY;
  state.timer = Math.max(replacePrevious ? 0 : state.timer, 0.22);
}

export function stepDirectionalImpact(state: DirectionalImpactState, dt: number): void {
  const safeDt = Math.max(0, Math.min(0.05, dt));
  if (safeDt <= 0) return;

  // Critically damped spring pulls directional kick smoothly back to 0 without chaotic jitter
  const stiffness = 195;
  const damping = 24;
  const ax = -stiffness * state.offsetX - damping * state.velX;
  const ay = -stiffness * state.offsetY - damping * state.velY;
  state.velX += ax * safeDt;
  state.velY += ay * safeDt;
  state.offsetX += state.velX * safeDt;
  state.offsetY += state.velY * safeDt;

  if (Math.abs(state.offsetX) < 0.08 && Math.abs(state.velX) < 0.4) {
    state.offsetX = 0;
    state.velX = 0;
  }
  if (Math.abs(state.offsetY) < 0.08 && Math.abs(state.velY) < 0.4) {
    state.offsetY = 0;
    state.velY = 0;
  }

  state.zoomPulse *= Math.exp(-8.5 * safeDt);
  if (state.zoomPulse < 0.001) state.zoomPulse = 0;
  if (state.timer > 0) state.timer = Math.max(0, state.timer - safeDt);
}

export interface CameraTargetResult {
  x: number;
  y: number;
  zoom: number;
  followStrength: number;
  zoomStrength: number;
}

export type CameraMode = 'menu' | 'serve' | 'rally' | 'replay' | 'preview';

export interface CameraTargetInput {
  mode: CameraMode;
  viewportW?: number;
  viewportH?: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballLastActionWasSpike: boolean;
  ballLastServeType: string | null;
  serverTeam?: TeamSide;
  serverX?: number;
  serveState?: ServeState;
  isServeTossed?: boolean;
  spikeZoomActive?: boolean;
  skillZoomBoost?: number;
  focusX?: number;
  focusY?: number;
  airborneJumperCount?: number;
  highestJumperY?: number;
  previewActive?: boolean;
}

/**
 * Computes exact world-space rectangle currently visible on canvas for a camera state.
 */
export function worldToVisibleBounds(
  camX: number,
  camY: number,
  camZoom: number,
  viewportW: number = CONFIG.canvas.width,
  viewportH: number = CONFIG.canvas.height
): CameraVisibleBounds {
  const safeZoom = Math.max(0.5, camZoom);
  const halfW = viewportW * 0.5;
  const halfH = viewportH * 0.5;
  const left = halfW - (halfW + camX) / safeZoom;
  const right = halfW + (halfW - camX) / safeZoom;
  const top = halfH - (halfH + camY) / safeZoom;
  const bottom = halfH + (halfH - camY) / safeZoom;
  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

/**
 * Clamps camera zoom and pan so the visible viewport (plus max camera shake reserve)
 * never reveals blank canvas outside the gym backdrop bounds.
 */
export function clampCameraToBounds(
  camX: number,
  camY: number,
  camZoom: number,
  viewportW: number = CONFIG.canvas.width,
  viewportH: number = CONFIG.canvas.height,
  backdrop: BackdropBounds = CONFIG.camera.backdropBounds,
  shakeReserve: number = CONFIG.juice.shakeMaxOffset
): CameraState {
  const spanX = Math.max(1, backdrop.maxX - backdrop.minX);
  const spanY = Math.max(1, backdrop.maxY - backdrop.minY);
  const minZoomX = (viewportW + shakeReserve * 2) / spanX;
  const minZoomY = (viewportH + shakeReserve * 2) / spanY;
  const minSafeZoom = Math.max(0.72, minZoomX, minZoomY);
  const zoom = Math.max(minSafeZoom, Math.min(1.12, camZoom));

  const halfW = viewportW * 0.5;
  const halfH = viewportH * 0.5;

  const rawMinCamX = halfW - zoom * (backdrop.maxX - halfW) + shakeReserve;
  const rawMaxCamX = zoom * (halfW - backdrop.minX) - halfW - shakeReserve;
  const minCamX = Math.min(rawMinCamX, rawMaxCamX);
  const maxCamX = Math.max(rawMinCamX, rawMaxCamX);

  const rawMinCamY = halfH - zoom * (backdrop.maxY - halfH) + shakeReserve;
  const rawMaxCamY = zoom * (halfH - backdrop.minY) - halfH - shakeReserve;
  const minCamY = Math.min(rawMinCamY, rawMaxCamY);
  const maxCamY = Math.max(rawMinCamY, rawMaxCamY);

  return {
    x: Math.max(minCamX, Math.min(maxCamX, camX)),
    y: Math.max(minCamY, Math.min(maxCamY, camY)),
    zoom,
  };
}

/**
 * Computes the desired target camera framing (pan X/Y, zoom, and damping strengths)
 * across serving, normal rally, high sets, airborne spikes, replay, and F3 preview.
 */
export function computeCameraTarget(input: CameraTargetInput): CameraTargetResult {
  const W = input.viewportW ?? CONFIG.canvas.width;
  const H = input.viewportH ?? CONFIG.canvas.height;
  const camCfg = CONFIG.camera;

  let targetX = 0;
  let targetY = 0;
  let targetZoom = 1.0;
  let followStrength: number = camCfg.followStrength;
  let zoomStrength: number = camCfg.zoomStrength;

  if (input.mode === 'menu') {
    return { x: 0, y: 0, zoom: 1.0, followStrength: camCfg.settleFollowStrength, zoomStrength: camCfg.zoomStrength };
  }

  if (input.mode === 'replay') {
    const fx = input.focusX ?? input.ballX;
    const fy = input.focusY ?? input.ballY;
    const normX = (fx - W * 0.5) / (W * 0.5);
    const normY = (fy - H * 0.48) / (H * 0.5);
    targetX = Math.max(-camCfg.maxPanX * 0.85, Math.min(camCfg.maxPanX * 0.85, -normX * camCfg.maxPanX * 0.85));
    targetY = Math.max(-camCfg.maxPanY * 0.8, Math.min(camCfg.maxPanY * 0.8, -normY * camCfg.maxPanY * 0.8));
    targetZoom = camCfg.replayZoom;
    followStrength = camCfg.followStrength * 1.1;
    return { x: targetX, y: targetY, zoom: targetZoom, followStrength, zoomStrength };
  }

  if (input.mode === 'preview') {
    if (input.previewActive) {
      const fx = (input.focusX ?? input.ballX) * 0.58 + input.ballX * 0.42;
      const fy = (input.focusY ?? input.ballY) * 0.58 + input.ballY * 0.42;
      const normX = (fx - W * 0.5) / (W * 0.5);
      const normY = (fy - H * 0.48) / (H * 0.5);
      targetX = Math.max(-camCfg.maxPanX * 0.75, Math.min(camCfg.maxPanX * 0.75, -normX * camCfg.maxPanX * 0.75));
      targetY = Math.max(-camCfg.maxPanY * 0.5, Math.min(camCfg.maxPanY * 0.5, -normY * camCfg.maxPanY * 0.5));
      targetZoom = Math.min(camCfg.maxImpactZoom + 0.03, 1.0 + (input.skillZoomBoost ?? 0) * 0.65);
    }
    return { x: targetX, y: targetY, zoom: targetZoom, followStrength, zoomStrength };
  }

  if (input.mode === 'serve') {
    const serverSide = input.serverTeam ?? 'left';
    const sideBias = serverSide === 'left' ? 18 : -18;

    // Anticipate upward ball toss velocity so sky-high tosses never clip the top edge
    const projectedTossY = input.isServeTossed
      ? input.ballY + Math.min(0, input.ballVy) * 0.14
      : input.ballY;
    const highTossFactor = input.isServeTossed
      ? Math.max(0, Math.min(1, (360 - projectedTossY) / 260))
      : 0;

    // Subtle pan toward server + ball without losing opposing baseline
    const serverX = input.serverX ?? (serverSide === 'left' ? CONFIG.court.serveLeftX : CONFIG.court.serveRightX);
    const blendX = serverX * 0.42 + input.ballX * 0.58;
    const ballPanX = -((blendX - W * 0.5) / (W * 0.5)) * 16;

    targetX = sideBias + ballPanX * (input.isServeTossed ? 0.7 : 0.3);
    targetY = 10 + highTossFactor * 34;
    targetZoom =
      CONFIG.serveZone.cameraZoom -
      highTossFactor * (CONFIG.serveZone.cameraZoom - CONFIG.serveZone.cameraMaxZoomOutToss);
    followStrength = input.isServeTossed ? camCfg.tossFollowStrength : camCfg.settleFollowStrength;
    zoomStrength = input.isServeTossed ? camCfg.zoomStrength * 1.12 : camCfg.zoomStrength * 0.85;

    const clamped = clampCameraToBounds(targetX, targetY, targetZoom, W, H);
    return {
      x: clamped.x,
      y: clamped.y,
      zoom: clamped.zoom,
      followStrength,
      zoomStrength,
    };
  }

  // Active rally framing: wide volleyball presentation across both sides of the court
  const ballSpeed = Math.hypot(input.ballVx, input.ballVy);
  const anticipatedY = input.ballY + Math.min(0, input.ballVy) * 0.1;
  const highArcFactor = Math.max(0, Math.min(1, (250 - anticipatedY) / 170));

  const jumpersActive = (input.airborneJumperCount ?? 0) > 0;
  const jumperY = input.highestJumperY ?? CONFIG.court.floorY;
  const jumpHeightNorm = jumpersActive
    ? Math.max(0, Math.min(1, (CONFIG.court.floorY - jumperY) / 220))
    : 0;

  const spikeZoomActive = !!input.spikeZoomActive;
  const intenseMoment =
    spikeZoomActive ||
    input.ballLastActionWasSpike ||
    input.ballLastServeType === 'power' ||
    input.ballLastServeType === 'jump' ||
    ballSpeed > 760;

  // Blend focal point between spike origin, net center, and ball so court & net remain readable
  let focalX = input.ballX * 0.72 + W * 0.5 * 0.28;
  let focalY = anticipatedY * 0.65 + H * 0.48 * 0.35;
  if (spikeZoomActive) {
    const fx = input.focusX ?? input.ballX;
    const fy = input.focusY ?? input.ballY;
    focalX = fx * 0.45 + input.ballX * 0.35 + W * 0.5 * 0.2;
    focalY = fy * 0.45 + anticipatedY * 0.35 + H * 0.48 * 0.2;
  } else if (jumpersActive) {
    // Preserve full jump height & net visibility during spike approaches/blocks
    focalY = Math.min(focalY, jumperY - 56);
  }

  const normX = (focalX - W * 0.5) / (W * 0.5);
  const normY = (focalY - H * 0.48) / (H * 0.5);

  const panScaleX = spikeZoomActive ? 0.85 : intenseMoment ? 0.72 : 0.54;
  const panScaleY = highArcFactor > 0.25 || jumpersActive ? 0.96 : spikeZoomActive ? 0.8 : 0.55;

  targetX = Math.max(-camCfg.maxPanX, Math.min(camCfg.maxPanX, -normX * camCfg.maxPanX * panScaleX));
  targetY = Math.max(
    -camCfg.maxPanY * 0.55,
    Math.min(camCfg.maxPanY, -normY * camCfg.maxPanY * panScaleY + highArcFactor * 16 + jumpHeightNorm * 10)
  );

  // Zoom hierarchy: High Sets widen to 0.83; Jump/Normal stay wide (0.88–0.89); Impact beats cap <= 1.01
  if (highArcFactor > 0.35 && !spikeZoomActive) {
    targetZoom = camCfg.normalZoom - highArcFactor * (camCfg.normalZoom - camCfg.highSetZoom);
    followStrength = camCfg.tossFollowStrength * 0.92;
  } else if (spikeZoomActive) {
    const boosted = camCfg.spikeImpactZoom + (input.skillZoomBoost ?? 0) * 0.48;
    targetZoom = Math.min(camCfg.maxImpactZoom, boosted) - highArcFactor * 0.04;
    followStrength = camCfg.followStrength * 1.12;
  } else if (jumpersActive) {
    targetZoom = camCfg.jumpPreserveZoom - highArcFactor * 0.04;
  } else if (intenseMoment) {
    targetZoom = camCfg.actionZoom - highArcFactor * 0.05;
  } else {
    targetZoom = camCfg.normalZoom;
    followStrength = camCfg.settleFollowStrength;
  }

  const clamped = clampCameraToBounds(targetX, targetY, targetZoom, W, H);
  return {
    x: clamped.x,
    y: clamped.y,
    zoom: clamped.zoom,
    followStrength,
    zoomStrength,
  };
}

/**
 * Advances camera state smoothly with frame-rate independent exponential damping
 * and enforces strict backdrop clamping so blank canvas areas never appear.
 */
export function stepCamera(
  state: CameraState,
  input: CameraTargetInput,
  dt: number
): CameraState {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  const target = computeCameraTarget(input);

  const kPos = 1 - Math.exp(-target.followStrength * safeDt);
  const kZoom = 1 - Math.exp(-target.zoomStrength * safeDt);

  const nextX = state.x + (target.x - state.x) * kPos;
  const nextY = state.y + (target.y - state.y) * kPos;
  const nextZoom = state.zoom + (target.zoom - state.zoom) * kZoom;

  return clampCameraToBounds(
    nextX,
    nextY,
    nextZoom,
    input.viewportW ?? CONFIG.canvas.width,
    input.viewportH ?? CONFIG.canvas.height
  );
}
