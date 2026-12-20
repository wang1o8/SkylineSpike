// Procedural Canvas 2D renderer for the F4 "18 Animation" Lab:
// - All 6 Reference Boards (6 columns F1..F6 × 3 rows = 18 cells per board, plain warm-grey backdrop)
// - Live 60Hz Interactive Stage with F1..F6 scrubber, optional muted alignment volleyball guide, and 85% floor line.
// 100% procedural Canvas 2D (zero external images, zero shadowBlur).

import {
  ANIMATION_ACTIONS,
  ANIMATION_BOARDS,
  createSampledKeyframePose,
  getAnimationAction,
  getAnimationBoard,
  sampleActionByFrameCursor,
  sampleActionByTimeSec,
  type AnimationActionId,
  type AnimationBoardId,
  type AnimationInterpMode,
  type KeyframeBallGuide,
} from './animationKeyframes';
import { drawCharacter } from './characterRenderer';
import { CONFIG } from './config';
import { createInitialRig, updatePreviewRig } from './rig';
import type { CharacterData, CharacterRig, ExpressionName } from './types';

const LAB_SAMPLE_BUF = createSampledKeyframePose();

export interface AnimationBoardRenderOptions {
  showBallGuide: boolean;
  showFloorGuide: boolean;
  selectedActionId?: AnimationActionId | null;
  selectedFrameIndex0?: number | null; // 0..5
}

export interface AnimationBoardHit {
  actionId: AnimationActionId;
  frameIndex0: number; // 0..5
}

export interface AnimationStageState {
  actionId: AnimationActionId;
  interpMode: AnimationInterpMode;
  playing: boolean;
  speed: number;
  timeSec: number;
  manualFrameIndex0: number | null; // 0..5 when paused & scrubbed to exact frame
  showBallGuide: boolean;
  showFloorGuide: boolean;
  facing: 1 | -1;
}

export interface AnimationStageRenderMeta {
  activeFrameIndex0: number;
  isContactBeat: boolean;
  previewLiftPx: number;
  normalizedTime: number;
}

// Reusable scratch rig for deterministic 6×3 board rendering
let boardScratchRig: CharacterRig | null = null;
function getBoardScratchRig(): CharacterRig {
  if (!boardScratchRig) {
    boardScratchRig = createInitialRig(0);
  }
  return boardScratchRig;
}

function resolveExpressionForAction(actionId: AnimationActionId, frameIndex0: number): ExpressionName {
  if (actionId === 'win') {
    return frameIndex0 >= 1 ? 'happy' : 'normal';
  }
  if (actionId === 'lose') {
    return frameIndex0 >= 2 ? 'shocked' : 'normal';
  }
  if (actionId === 'skill_spike' || actionId === 'skill_set' || actionId === 'skill_block') {
    return frameIndex0 >= 2 && frameIndex0 <= 4 ? 'effort' : 'determined';
  }
  if (actionId === 'swing' || actionId === 'power' || actionId === 'serve_hit' || actionId === 'dive') {
    return frameIndex0 === 2 || frameIndex0 === 3 ? 'effort' : 'determined';
  }
  if (actionId === 'block' || actionId === 'receive' || actionId === 'windup') {
    return frameIndex0 >= 2 && frameIndex0 <= 4 ? 'determined' : 'normal';
  }
  return 'normal';
}

/**
 * Draws a clean procedural cel-shaded muted blue/yellow alignment volleyball
 * matching the reference sheets (dark brown #3A2A2A line art, zero glow).
 */
export function drawGuideVolleyball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Base cream-yellow panel
  ctx.fillStyle = '#EED47B';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Clip panels inside ball circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  // Muted royal-blue side bands
  ctx.fillStyle = '#4B6FA8';
  ctx.beginPath();
  ctx.moveTo(-radius * 1.1, -radius * 0.6);
  ctx.quadraticCurveTo(-radius * 0.1, -radius * 0.15, radius * 0.95, -radius * 0.85);
  ctx.lineTo(radius * 1.1, -radius * 0.15);
  ctx.quadraticCurveTo(0, radius * 0.35, -radius * 1.1, -radius * 0.05);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-radius * 0.8, radius * 0.95);
  ctx.quadraticCurveTo(radius * 0.15, radius * 0.45, radius * 1.05, radius * 0.55);
  ctx.lineTo(radius * 1.1, radius * 1.15);
  ctx.lineTo(-radius * 1.1, radius * 1.15);
  ctx.closePath();
  ctx.fill();

  // Cel shadow crescent along bottom-left
  ctx.fillStyle = 'rgba(58, 42, 42, 0.18)';
  ctx.beginPath();
  ctx.arc(-radius * 0.25, radius * 0.3, radius * 0.98, 0, Math.PI * 2);
  ctx.fill();

  // Crisp top-right specular dot
  ctx.fillStyle = '#FFF9E6';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.28, -radius * 0.36, radius * 0.24, radius * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Panel seam lines
  ctx.strokeStyle = CONFIG.art.outlineColor;
  ctx.lineWidth = Math.max(1.1, radius * 0.12);
  ctx.beginPath();
  ctx.moveTo(-radius * 0.95, -radius * 0.35);
  ctx.quadraticCurveTo(0, radius * 0.12, radius * 0.95, -radius * 0.48);
  ctx.moveTo(-radius * 0.55, radius * 0.88);
  ctx.quadraticCurveTo(radius * 0.1, radius * 0.2, radius * 0.92, radius * 0.32);
  ctx.moveTo(-radius * 0.22, -radius * 0.96);
  ctx.quadraticCurveTo(-radius * 0.05, 0, -radius * 0.32, radius * 0.92);
  ctx.stroke();

  ctx.restore();

  // Crisp outer dark-brown cel outline
  ctx.strokeStyle = CONFIG.art.outlineColor;
  ctx.lineWidth = Math.max(1.4, radius * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function computeBoardGridLayout(width: number, height: number) {
  const headerH = Math.max(32, Math.round(height * 0.072));
  const labelColW = Math.max(88, Math.round(width * 0.118));
  const gridX = labelColW;
  const gridY = headerH;
  const gridW = width - labelColW;
  const gridH = height - headerH;
  const colW = gridW / 6;
  const rowH = gridH / 3;
  return { headerH, labelColW, gridX, gridY, gridW, gridH, colW, rowH };
}

/**
 * Hit-tests a normalized (0..1, 0..1) canvas click on a 6×3 Animation Reference Board.
 */
export function hitTestAnimationBoardSheet(
  boardId: AnimationBoardId,
  normX: number,
  normY: number,
  width: number = 1280,
  height: number = 720
): AnimationBoardHit | null {
  const layout = computeBoardGridLayout(width, height);
  const px = normX * width;
  const py = normY * height;
  if (py < layout.gridY || px < layout.gridX) return null;

  const col = Math.floor((px - layout.gridX) / layout.colW);
  const row = Math.floor((py - layout.gridY) / layout.rowH);
  if (col < 0 || col > 5 || row < 0 || row > 2) return null;

  const board = getAnimationBoard(boardId);
  const actionId = board.actionIds[row];
  return { actionId, frameIndex0: col };
}

/**
 * Renders one of the 6 Reference Boards (6 keyframes F1–F6 × 3 actions = 18 cells)
 * using the unified procedural drawCharacter() pipeline for ANY of the 27 characters.
 */
export function renderAnimationBoardSheet(
  ctx: CanvasRenderingContext2D,
  boardId: AnimationBoardId,
  character: CharacterData,
  width: number,
  height: number,
  opts: AnimationBoardRenderOptions
): void {
  const board = getAnimationBoard(boardId);
  const layout = computeBoardGridLayout(width, height);
  const rig = getBoardScratchRig();

  ctx.save();

  // 1. Plain warm-grey paper backdrop (matches 01–06 reference boards cleanly)
  ctx.fillStyle = '#E5E0DA';
  ctx.fillRect(0, 0, width, height);

  // Header strip
  ctx.fillStyle = '#DDD6CE';
  ctx.fillRect(0, 0, width, layout.headerH);

  // Left row-header column subtle tint
  ctx.fillStyle = '#DFD9D2';
  ctx.fillRect(0, layout.gridY, layout.labelColW, layout.gridH);

  // Header typography (board.titleEn already includes "01 / ..." prefix)
  ctx.fillStyle = CONFIG.art.outlineColor;
  ctx.font = `900 ${Math.max(14, Math.round(layout.headerH * 0.44))}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(board.titleEn, 16, layout.headerH * 0.52);

  // Right-side character badge in header
  ctx.font = `700 ${Math.max(11, Math.round(layout.headerH * 0.3))}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#6B5A52';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${character.name} (${character.role} · ${character.rarity ?? 'C'}) · 6 KHUNG F1–F6`,
    width - 16,
    layout.headerH * 0.52
  );

  // 2. Render 3 action rows × 6 keyframe columns = 18 cells
  const floorRatio = 0.875;
  const charScale = (layout.rowH * 0.515) / 118;

  for (let row = 0; row < 3; row++) {
    const actionId = board.actionIds[row];
    const spec = getAnimationAction(actionId);
    const rowY = layout.gridY + row * layout.rowH;

    // Row label column
    ctx.save();
    ctx.fillStyle = CONFIG.art.outlineColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelFontSize = Math.max(11, Math.min(16, Math.round(layout.labelColW * 0.13)));
    ctx.font = `900 ${labelFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;

    const words = spec.labelEn.split(' ');
    const centerLabelX = layout.labelColW * 0.5;
    const centerLabelY = rowY + layout.rowH * 0.44;
    if (words.length > 1) {
      ctx.fillText(words[0], centerLabelX, centerLabelY - labelFontSize * 0.62);
      ctx.fillText(words.slice(1).join(' '), centerLabelX, centerLabelY + labelFontSize * 0.62);
    } else {
      ctx.fillText(spec.labelEn, centerLabelX, centerLabelY);
    }

    // Sub-label in Vietnamese + loop/oneshot hint
    ctx.font = `700 ${Math.max(9, Math.round(labelFontSize * 0.72))}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#6A5B53';
    ctx.fillText(spec.nameVi, centerLabelX, rowY + layout.rowH * 0.67);
    ctx.fillStyle = '#8C7B72';
    ctx.font = `700 ${Math.max(8, Math.round(labelFontSize * 0.62))}px monospace`;
    ctx.fillText(
      spec.loop ? 'LOOP' : spec.holdLast ? 'HOLD F6' : 'ONE-SHOT',
      centerLabelX,
      rowY + layout.rowH * 0.78
    );
    ctx.restore();

    for (let col = 0; col < 6; col++) {
      const cellX = layout.gridX + col * layout.colW;
      const cellY = rowY;
      const isSelected =
        opts.selectedActionId === actionId && opts.selectedFrameIndex0 === col;
      const isContactFrame = spec.contactPoseFrame === col + 1;

      ctx.save();
      ctx.beginPath();
      ctx.rect(cellX, cellY, layout.colW, layout.rowH);
      ctx.clip();

      // Subtle selected highlight or contact beat paper tint
      if (isSelected) {
        ctx.fillStyle = 'rgba(245, 166, 35, 0.16)';
        ctx.fillRect(cellX, cellY, layout.colW, layout.rowH);
      } else if (isContactFrame) {
        ctx.fillStyle = 'rgba(255, 248, 226, 0.42)';
        ctx.fillRect(cellX, cellY, layout.colW, layout.rowH);
      }

      const floorY = cellY + layout.rowH * floorRatio;
      const centerX = cellX + layout.colW * 0.5;

      // Optional 85% virtual floor baseline
      if (opts.showFloorGuide) {
        ctx.save();
        ctx.strokeStyle = 'rgba(104, 88, 76, 0.32)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cellX + 8, floorY);
        ctx.lineTo(cellX + layout.colW - 8, floorY);
        ctx.stroke();
        ctx.restore();
      }

      // Sample exact keyframe F1..F6
      const kf = spec.frames[col];
      sampleActionByFrameCursor(actionId, col, 'stepped', LAB_SAMPLE_BUF);

      // Soft ground contact shadow (shrinks cleanly with airborne lift)
      const liftRatio = Math.max(0, Math.min(1, kf.previewLiftPx / 45));
      ctx.fillStyle = `rgba(58, 42, 42, ${0.15 * (1 - liftRatio * 0.55)})`;
      ctx.beginPath();
      ctx.ellipse(
        centerX + kf.torsoX * charScale * 0.5,
        floorY + 1.5,
        (17 * (1 - liftRatio * 0.35)) * charScale,
        3.6 * charScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Configure deterministic rig state for this cell
      rig.currentPose = spec.poseName;
      rig.poseTime = col * 0.08;
      rig.animActionId = actionId;
      rig.animFrameCursor = col;
      rig.animInterpMode = 'stepped';
      rig.animUsePreviewLift = true;
      rig.animPreviewLiftPx = kf.previewLiftPx;
      rig.expression = resolveExpressionForAction(actionId, col);
      rig.isBlinking = false;
      rig.hitFlashTimer = 0;
      rig.skillAuraIntensity = 0;
      rig.fatigueVisual = 0;
      rig.visualPushX = 0;
      rig.squashX = 1;
      rig.squashY = 1;

      // Gentle hair sway cue based on pose lean/motion without random noise
      const hairCue =
        actionId === 'dive'
          ? -0.45
          : actionId === 'run'
            ? -0.22 - (col % 3) * 0.05
            : kf.airborne
              ? 0.14
              : 0;
      rig.hairSpring.angle = hairCue;
      for (let h = 0; h < rig.hairChain.length; h++) {
        rig.hairChain[h].angle = hairCue * (1 + h * 0.14);
      }
      rig.accessorySpring.angle = hairCue * 1.1;

      updatePreviewRig(rig, spec.poseName, 1 / 60, col * 1.05, 0, 0, 0, rig.expression);
      // Restore deterministic hair angle after updatePreviewRig
      rig.hairSpring.angle = hairCue;
      for (let h = 0; h < rig.hairChain.length; h++) {
        rig.hairChain[h].angle = hairCue * (1 + h * 0.14);
      }

      // Draw character at clean uniform scale on 85% floor origin
      ctx.save();
      ctx.translate(centerX, floorY);
      ctx.scale(charScale, charScale);
      drawCharacter(ctx, rig, rig.blendPose, character, {
        x: 0,
        y: 0,
        facing: 1,
        grounded: !kf.airborne,
        skipFloorReflection: true,
      });

      // Optional alignment volleyball guide ONLY on frames that define ballGuide
      if (opts.showBallGuide && kf.ballGuide) {
        const liftOffset = kf.previewLiftPx * CONFIG.animation.previewAirLiftScalePx;
        drawGuideVolleyball(
          ctx,
          kf.ballGuide.x,
          kf.ballGuide.y - liftOffset,
          10.5
        );
      }
      ctx.restore();

      // Top-left cell frame tag (F1..F6)
      ctx.fillStyle = CONFIG.art.outlineColor;
      ctx.font = `900 ${Math.max(10, Math.round(layout.rowH * 0.072))}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`F${col + 1}`, cellX + 8, cellY + 6);

      // Contact beat marker badge on F3/F4
      if (isContactFrame) {
        ctx.fillStyle = '#B85D19';
        ctx.font = `800 ${Math.max(8, Math.round(layout.rowH * 0.052))}px monospace`;
        ctx.textAlign = 'right';
        ctx.fillText('CONTACT', cellX + layout.colW - 6, cellY + 7);
      }

      // Hold duration ms hint bottom-right
      ctx.fillStyle = 'rgba(92, 78, 70, 0.72)';
      ctx.font = `700 ${Math.max(8, Math.round(layout.rowH * 0.05))}px monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${spec.suggestedFrameHoldMs[col]}ms`, cellX + layout.colW - 6, cellY + layout.rowH - 4);

      // Active selection outline
      if (isSelected) {
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cellX + 1.5, cellY + 1.5, layout.colW - 3, layout.rowH - 3);
      }

      ctx.restore();
    }
  }

  // 3. Crisp 1px table borders (dark muted brown-grey, matching reference sheet layout)
  ctx.strokeStyle = '#8F8278';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  ctx.beginPath();
  // Header horizontal divider
  ctx.moveTo(0, layout.gridY);
  ctx.lineTo(width, layout.gridY);
  // Row dividers
  for (let r = 1; r < 3; r++) {
    const y = layout.gridY + r * layout.rowH;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  // Left label divider + 5 inner column dividers
  ctx.moveTo(layout.gridX, layout.gridY);
  ctx.lineTo(layout.gridX, height);
  for (let c = 1; c < 6; c++) {
    const x = layout.gridX + c * layout.colW;
    ctx.moveTo(x, layout.gridY);
    ctx.lineTo(x, height);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Resolves interpolated ball guide position during live 60Hz playback when a nearby frame defines ballGuide.
 */
function sampleStageBallGuide(
  actionId: AnimationActionId,
  frameIndex0: number,
  frameBlendT: number
): KeyframeBallGuide | null {
  const spec = getAnimationAction(actionId);
  const fA = spec.frames[frameIndex0];
  const fB = spec.frames[Math.min(5, frameIndex0 + 1)];
  if (fA.ballGuide && fB.ballGuide && frameIndex0 < 5) {
    return {
      x: fA.ballGuide.x + (fB.ballGuide.x - fA.ballGuide.x) * frameBlendT,
      y: fA.ballGuide.y + (fB.ballGuide.y - fA.ballGuide.y) * frameBlendT,
    };
  }
  if (fA.ballGuide) return fA.ballGuide;
  return null;
}

/**
 * Renders the Live 60Hz Interactive Stage for any of the 18 actions on any of the 27 characters.
 */
export function renderAnimationStage(
  ctx: CanvasRenderingContext2D,
  character: CharacterData,
  rig: CharacterRig,
  width: number,
  height: number,
  state: AnimationStageState,
  dt: number
): AnimationStageRenderMeta {
  const spec = getAnimationAction(state.actionId);

  // Sample exact frame or smooth 60Hz timeline
  if (state.manualFrameIndex0 !== null) {
    sampleActionByFrameCursor(
      state.actionId,
      state.manualFrameIndex0,
      'stepped',
      LAB_SAMPLE_BUF
    );
  } else {
    sampleActionByTimeSec(
      state.actionId,
      state.timeSec,
      state.interpMode,
      LAB_SAMPLE_BUF
    );
  }

  const activeFrameIndex0 = LAB_SAMPLE_BUF.frameIndex0;
  const previewLiftPx = LAB_SAMPLE_BUF.previewLiftPx;

  rig.animActionId = state.actionId;
  rig.animFrameCursor = state.manualFrameIndex0;
  rig.animInterpMode = state.interpMode;
  rig.animUsePreviewLift = true;
  rig.animPreviewLiftPx = previewLiftPx;
  rig.currentPose = spec.poseName;
  rig.poseTime = state.manualFrameIndex0 !== null ? state.manualFrameIndex0 * 0.08 : state.timeSec;
  rig.expression = resolveExpressionForAction(state.actionId, activeFrameIndex0);
  rig.skillAuraIntensity =
    state.actionId === 'skill_spike' ||
    state.actionId === 'skill_set' ||
    state.actionId === 'skill_block'
      ? 0.85
      : 0;

  const simVx = state.actionId === 'run' ? 280 : state.actionId === 'dive' ? 320 : 0;
  const simVy = LAB_SAMPLE_BUF.airborne ? -80 : 0;
  updatePreviewRig(
    rig,
    spec.poseName,
    Math.max(1 / 240, Math.min(0.05, dt)),
    state.timeSec * 6,
    simVx,
    simVy,
    rig.skillAuraIntensity,
    rig.expression
  );
  // Restore exact stage time (updatePreviewRig increments poseTime by dt)
  rig.poseTime = state.manualFrameIndex0 !== null ? state.manualFrameIndex0 * 0.08 : state.timeSec;

  ctx.save();

  // Warm studio backdrop
  ctx.fillStyle = '#E8E3DC';
  ctx.fillRect(0, 0, width, height);

  const floorY = height * CONFIG.animation.referenceFloorBaselineRatio;
  // Subtle lower studio floor band
  ctx.fillStyle = '#DDD5CA';
  ctx.fillRect(0, floorY, width, height - floorY);

  // Subtle calibration grid
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.05)';
  ctx.lineWidth = 1;
  const step = 40;
  for (let gx = (width * 0.5) % step; gx < width; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, floorY);
    ctx.stroke();
  }
  for (let gy = floorY % step; gy < floorY; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Optional 85% floor guide line
  if (state.showFloorGuide) {
    ctx.strokeStyle = '#7C6D63';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(28, floorY);
    ctx.lineTo(width - 28, floorY);
    ctx.stroke();
  }

  const centerX = width * 0.5;
  const charScale = (height * 0.56) / 118;

  // Dynamic contact shadow
  const liftRatio = Math.max(0, Math.min(1, previewLiftPx / 45));
  ctx.fillStyle = `rgba(58, 42, 42, ${0.18 * (1 - liftRatio * 0.58)})`;
  ctx.beginPath();
  ctx.ellipse(
    centerX + LAB_SAMPLE_BUF.torsoX * state.facing * charScale * 0.45,
    floorY + 3,
    (22 * (1 - liftRatio * 0.35)) * charScale,
    4.6 * charScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Draw character at large studio scale
  ctx.save();
  ctx.translate(centerX, floorY);
  ctx.scale(charScale, charScale);
  drawCharacter(ctx, rig, rig.blendPose, character, {
    x: 0,
    y: 0,
    facing: state.facing,
    grounded: !LAB_SAMPLE_BUF.airborne,
    vx: simVx * state.facing,
    vy: simVy,
    skipFloorReflection: true,
  });

  // Optional alignment volleyball guide
  if (state.showBallGuide) {
    const ballPos = sampleStageBallGuide(
      state.actionId,
      activeFrameIndex0,
      LAB_SAMPLE_BUF.frameBlendT
    );
    if (ballPos) {
      const liftOffset = previewLiftPx * CONFIG.animation.previewAirLiftScalePx;
      drawGuideVolleyball(ctx, ballPos.x * state.facing, ballPos.y - liftOffset, 10.5);
    }
  }
  ctx.restore();

  // Top-left stage info stamp (crisp editorial typography)
  ctx.fillStyle = CONFIG.art.outlineColor;
  ctx.font = '900 18px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${spec.labelEn} · ${spec.nameVi}`, 20, 16);

  ctx.fillStyle = '#6B5A52';
  ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(spec.noteVi, 20, 42);

  // Top-right frame & contact badge
  const frameTag = `F${activeFrameIndex0 + 1} / F6`;
  ctx.textAlign = 'right';
  ctx.fillStyle = LAB_SAMPLE_BUF.isContactBeat ? '#B85D19' : CONFIG.art.outlineColor;
  ctx.font = '900 16px monospace';
  ctx.fillText(
    LAB_SAMPLE_BUF.isContactBeat ? `${frameTag} · CONTACT SNAP` : frameTag,
    width - 20,
    18
  );

  ctx.fillStyle = '#7A6B62';
  ctx.font = '700 11px monospace';
  ctx.fillText(
    `HOLD ${spec.suggestedFrameHoldMs[activeFrameIndex0]}ms · TOTAL ${spec.suggestedTotalMs}ms`,
    width - 20,
    40
  );

  // Bottom 6-cell timeline bar below 85% floor line
  const barY = floorY + 14;
  const barH = Math.max(24, height - barY - 12);
  const barW = Math.min(width - 64, 560);
  const barX = (width - barW) * 0.5;
  const segW = barW / 6;

  for (let i = 0; i < 6; i++) {
    const sx = barX + i * segW;
    const isAct = i === activeFrameIndex0;
    const isContact = spec.contactPoseFrame === i + 1;
    ctx.fillStyle = isAct
      ? isContact
        ? '#D97706'
        : '#3A2A2A'
      : isContact
        ? 'rgba(217, 119, 6, 0.16)'
        : 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(sx + 2, barY, segW - 4, barH);
    ctx.strokeStyle = isAct ? '#3A2A2A' : '#9C8F84';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(sx + 2, barY, segW - 4, barH);

    ctx.fillStyle = isAct ? '#FFFFFF' : CONFIG.art.outlineColor;
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `F${i + 1} (${spec.suggestedFrameHoldMs[i]}ms)`,
      sx + segW * 0.5,
      barY + barH * 0.5
    );
  }

  ctx.restore();

  const totalSec = spec.suggestedTotalMs / 1000;
  return {
    activeFrameIndex0,
    isContactBeat: LAB_SAMPLE_BUF.isContactBeat,
    previewLiftPx,
    normalizedTime: totalSec > 0 ? (state.timeSec % totalSec) / totalSec : 0,
  };
}

export { ANIMATION_ACTIONS, ANIMATION_BOARDS };
