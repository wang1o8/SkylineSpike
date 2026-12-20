// Unified scenario runner & 5x5 contact-sheet renderer for all 25 Base Volleyball VFX (Soft Color).
// Shares the exact EffectsManager spawners & baseVfxSoftColor primitives used in live 3v3 matches.

import { CONFIG } from '../config';
import type { EffectsManager } from '../effects';
import type { CharacterData, ExpressionName, PoseName } from '../types';
import { drawCharacter } from '../characterRenderer';
import { createInitialRig, updatePreviewRig } from '../rig';
import { drawPreviewVolleyball } from './vfxPreviewDirector';
import {
  BASE_VFX_CATALOG,
  SOFT_COLOR_PALETTE,
  drawSoftCalloutPlate,
  drawSoftContactTicks,
  drawSoftDustCloud,
  drawSoftFanBurst,
  drawSoftFloatRibbon,
  drawSoftFloorCrack,
  drawSoftFloorRing,
  drawSoftFloorSplash,
  drawSoftGroundDecal,
  drawSoftImpactFrame,
  drawSoftMotionStreak,
  drawSoftScorePillar,
  drawSoftSetHalo,
  drawSoftShieldShard,
  drawSoftSpeedLines,
  type BaseVfxId,
} from './baseVfxSoftColor';

export interface BaseVfxStagePose {
  showPlayer: boolean;
  playerX: number;
  playerY: number;
  facing: 1 | -1;
  pose: PoseName;
  expression: ExpressionName;
  showBall: boolean;
  ballX: number;
  ballY: number;
  ballRadius: number;
  showNet: boolean;
  netX: number;
  netTopY: number;
  cinemaAmount: number;
}

export const BASE_STAGE_W = CONFIG.canvas.width; // 1280
export const BASE_STAGE_H = CONFIG.canvas.height; // 720
export const BASE_STAGE_FLOOR_Y = 582;

/**
 * Computes the anime character pose, volleyball placement, net visibility, and cinema bar amount
 * at normalized playback time `t` in [0, 1] for any of the 25 Base VFX items.
 */
export function evaluateBaseVfxStagePose(id: BaseVfxId, t: number): BaseVfxStagePose {
  const floorY = BASE_STAGE_FLOOR_Y;
  const cx = BASE_STAGE_W * 0.5;
  const base: BaseVfxStagePose = {
    showPlayer: false,
    playerX: cx - 120,
    playerY: floorY,
    facing: 1,
    pose: 'idle',
    expression: 'determined',
    showBall: true,
    ballX: cx,
    ballY: floorY - 22,
    ballRadius: 21,
    showNet: false,
    netX: cx + 24,
    netTopY: floorY - 210,
    cinemaAmount: 0,
  };

  switch (id) {
    case '01_normal_floor':
    case '02_hard_floor':
    case '03_skill_floor': {
      // Ball drops into floor right at impact (t = 0.08) then gently rebounds
      const bounce = t < 0.08 ? (1 - t / 0.08) * 140 : Math.sin(Math.min(1, (t - 0.08) / 0.5) * Math.PI) * 34;
      base.ballX = cx;
      base.ballY = floorY - 21 - bounce;
      return base;
    }

    case '04_power_serve': {
      base.showPlayer = true;
      base.playerX = cx - 185;
      base.playerY = floorY;
      base.pose = 'serve_hit';
      base.expression = 'effort';
      base.ballX = cx - 86 + t * 290;
      base.ballY = floorY - 175 - t * 28;
      return base;
    }

    case '05_receive': {
      base.showPlayer = true;
      base.playerX = cx - 60;
      base.playerY = floorY;
      base.pose = 'receive';
      base.expression = 'effort';
      base.ballX = cx + 18 + t * 48;
      base.ballY = floorY - 82 - t * 54;
      return base;
    }

    case '06_set': {
      base.showPlayer = true;
      base.playerX = cx;
      base.playerY = floorY;
      base.pose = 'set';
      base.expression = 'normal';
      base.ballX = cx + 6;
      base.ballY = floorY - 168 - t * 72;
      return base;
    }

    case '07_block_contact':
    case '16_block':
    case '17_kill_block': {
      base.showPlayer = true;
      base.showNet = true;
      base.netX = cx + 46;
      base.netTopY = floorY - 224;
      base.playerX = cx - 22;
      base.playerY = floorY - 78;
      base.pose = 'block';
      base.expression = 'effort';
      if (id === '07_block_contact') {
        base.ballX = cx + 48;
        base.ballY = base.netTopY - 12 - t * 20;
      } else if (id === '16_block') {
        base.ballX = cx + 52 + t * 145;
        base.ballY = base.netTopY - 16 - t * 52;
      } else {
        base.ballX = cx + 54 + t * 185;
        base.ballY = Math.min(floorY - 21, base.netTopY - 14 + t * 290);
      }
      return base;
    }

    case '08_net_touch': {
      base.showNet = true;
      base.netX = cx;
      base.netTopY = floorY - 215;
      base.ballX = cx - 4 + t * 26;
      base.ballY = base.netTopY - 16 + Math.sin(t * Math.PI * 3) * 6;
      return base;
    }

    case '09_score': {
      base.showBall = false;
      return base;
    }

    case '10_perfect_spike':
    case '11_good_spike':
    case '12_normal_spike':
    case '22_impact_bw':
    case '23_impact_invert':
    case '24_impact_glitch':
    case '25_callouts_cinema': {
      base.showPlayer = true;
      base.playerX = cx - 108;
      base.playerY = floorY - 82;
      base.pose = id === '10_perfect_spike' || id === '25_callouts_cinema' ? 'spike_power' : 'spike_swing';
      base.expression = 'effort';
      base.ballX = cx + 12 + t * 218;
      base.ballY = floorY - 218 + t * 98;
      base.cinemaAmount = id === '25_callouts_cinema' ? 1 : 0;
      return base;
    }

    case '13_shield_break_1':
    case '14_shield_break_2':
    case '15_shield_break_3': {
      base.showPlayer = true;
      base.playerX = cx - 82 - t * 26;
      base.playerY = floorY;
      base.pose = 'stagger';
      base.expression = 'shocked';
      base.ballX = cx + 10 + t * 38;
      base.ballY = floorY - 86 - t * 24;
      return base;
    }

    case '18_ground_decals': {
      base.showBall = false;
      return base;
    }

    case '19_floor_interactions': {
      base.showPlayer = false;
      base.showBall = true;
      base.ballX = cx + 340;
      base.ballY = floorY - 21;
      return base;
    }

    case '20_float_serve': {
      base.ballX = cx - 90 + t * 260;
      base.ballY = floorY - 175 + Math.sin(t * Math.PI * 4) * 16;
      return base;
    }

    case '21_speed_lines': {
      base.ballX = cx + 180;
      base.ballY = floorY - 185;
      return base;
    }
  }
}

/**
 * Triggers the real EffectsManager methods for any of the 25 Base Volleyball VFX items.
 * Both the Studio preview tab and unit tests invoke this single authoritative trigger function.
 */
export function triggerBaseVfxScenario(effects: EffectsManager, id: BaseVfxId): void {
  effects.clear();
  effects.reseed(0x20261211);
  effects.setActiveCharHeightH(150);

  const floorY = BASE_STAGE_FLOOR_Y;
  const cx = BASE_STAGE_W * 0.5;

  switch (id) {
    case '01_normal_floor':
      effects.spawnFloorSlam(cx, floorY, 'normal');
      break;
    case '02_hard_floor':
      effects.spawnFloorSlam(cx, floorY, 'heavy');
      break;
    case '03_skill_floor':
      effects.spawnFloorSlam(cx, floorY, 'skill');
      break;
    case '04_power_serve':
      effects.spawnPowerServeVfx(cx - 86, floorY - 176, 1, -0.14);
      break;
    case '05_receive':
      effects.spawnReceiveEventVfx(cx + 18, floorY - 84, 0.72, -0.68, SOFT_COLOR_PALETTE.coreWhite, false, cx - 48, floorY - 4);
      break;
    case '06_set':
      effects.spawnSetEventVfx(cx + 6, floorY - 166);
      break;
    case '07_block_contact':
      effects.spawnBlockEventVfx(cx + 48, floorY - 234, 1, SOFT_COLOR_PALETTE.coreWhite, false, 'contact');
      break;
    case '08_net_touch':
      effects.spawnNetHitEventVfx(cx, floorY - 226, 1);
      break;
    case '09_score':
      effects.spawnPointScoredVfx(cx, floorY, SOFT_COLOR_PALETTE.softGold, true);
      break;
    case '10_perfect_spike':
      effects.spawnImpactBurst(cx + 12, floorY - 218, 'PERFECT', true, 1.15, undefined, 0.9, 0.42);
      effects.spawnCallout('PERFECT!', cx + 150, floorY - 145, SOFT_COLOR_PALETTE.softGold, 1.18);
      break;
    case '11_good_spike':
      effects.spawnImpactBurst(cx + 12, floorY - 218, 'GOOD', false, 1.0, undefined, 0.92, 0.36);
      effects.spawnCallout('GOOD', cx + 135, floorY - 140, SOFT_COLOR_PALETTE.coreWhite, 1.04);
      break;
    case '12_normal_spike':
      effects.spawnImpactBurst(cx + 12, floorY - 218, 'NORMAL', false, 1.0, undefined, 0.92, 0.36);
      break;
    case '13_shield_break_1':
      effects.spawnShieldBreakShatter(cx + 10, floorY - 88, -1, 1, cx - 61, floorY - 4);
      effects.spawnCallout('SHIELD BREAK!', cx + 157, floorY - 160, SOFT_COLOR_PALETTE.coreWhite, 1.05);
      break;
    case '14_shield_break_2':
      effects.spawnShieldBreakShatter(cx + 10, floorY - 88, -1, 2, cx - 61, floorY - 4);
      effects.spawnCallout('GUARD SHATTERED!', cx + 164, floorY - 161, SOFT_COLOR_PALETTE.coreWhite, 1.08);
      break;
    case '15_shield_break_3':
      effects.spawnShieldBreakShatter(cx + 10, floorY - 88, -1, 3, cx - 61, floorY - 4);
      effects.spawnCallout('GUARD COLLAPSE!', cx + 164, floorY - 161, SOFT_COLOR_PALETTE.softGold, 1.12);
      break;
    case '16_block':
      effects.spawnBlockEventVfx(cx + 48, floorY - 234, 1, SOFT_COLOR_PALETTE.coreWhite, false, 'block', 1, -0.35);
      break;
    case '17_kill_block':
      effects.spawnBlockEventVfx(cx + 48, floorY - 234, 1, SOFT_COLOR_PALETTE.coreWhite, true, 'kill_block', 0.65, 0.95);
      effects.spawnCallout('SHUT DOWN!', cx + 174, floorY - 284, SOFT_COLOR_PALETTE.coreWhite, 1.14);
      break;
    case '18_ground_decals': {
      // Showcase all 4 decals cleanly across the sunlit hardwood floor
      effects.spawnGroundDecal(cx - 270, floorY - 10, 'scorch', 'SS', SOFT_COLOR_PALETTE.scorchCore, SOFT_COLOR_PALETTE.scorchEdge, SOFT_COLOR_PALETTE.scorchCore, 72, 0.95);
      effects.spawnGroundDecal(cx - 90, floorY - 10, 'frost_patch', 'SS', SOFT_COLOR_PALETTE.frostFill, SOFT_COLOR_PALETTE.frostShade, SOFT_COLOR_PALETTE.ink, 72, 0.95);
      effects.spawnGroundDecal(cx + 90, floorY - 10, 'wind_swirl', 'SS', SOFT_COLOR_PALETTE.coreWhite, SOFT_COLOR_PALETTE.creamFill, SOFT_COLOR_PALETTE.ink, 72, 0.95);
      effects.spawnGroundDecal(cx + 270, floorY - 10, 'crack_ring', 'SS', SOFT_COLOR_PALETTE.coreWhite, SOFT_COLOR_PALETTE.ink, SOFT_COLOR_PALETTE.ink, 72, 0.95);
      break;
    }
    case '19_floor_interactions': {
      // Showcase all 5 floor interactions side-by-side along the hardwood floor
      effects.spawnFloorInteraction(cx - 340, floorY, 'step_turn', 1, 1.15);
      effects.spawnFloorInteraction(cx - 170, floorY, 'jump_takeoff', 1, 1.15);
      effects.spawnFloorInteraction(cx, floorY, 'land', 1, 1.15);
      effects.spawnFloorInteraction(cx + 170, floorY, 'dive', 1, 1.15);
      effects.spawnFloorInteraction(cx + 340, floorY, 'spike_slam', 1, 0.95);
      break;
    }
    case '20_float_serve':
      effects.spawnFloatWisp(cx - 68, floorY - 175, 1, 0);
      effects.spawnFloatWisp(cx - 129, floorY - 169, 1, 0.08);
      break;
    case '21_speed_lines':
      effects.triggerSpeedLines(cx + 180, floorY - 185, 1.15, -1, 0, SOFT_COLOR_PALETTE.coreWhite);
      break;
    case '22_impact_bw':
      effects.triggerBaseImpactFrame('bw', cx + 12, floorY - 218, 2, true);
      break;
    case '23_impact_invert':
      effects.triggerBaseImpactFrame('invert', cx + 12, floorY - 218, 2, true);
      break;
    case '24_impact_glitch':
      effects.triggerBaseImpactFrame('glitch', cx + 12, floorY - 218, 2, true);
      break;
    case '25_callouts_cinema':
      effects.spawnImpactBurst(cx + 12, floorY - 218, 'PERFECT', true, 1.12, undefined, 0.9, 0.42);
      effects.spawnCallout('PERFECT!', cx + 170, floorY - 245, SOFT_COLOR_PALETTE.softGold, 1.12);
      effects.spawnCallout('BLOCK!', cx + 170, floorY - 175, SOFT_COLOR_PALETTE.coreWhite, 1.05);
      break;
  }
}

/**
 * Draws the clean Soft Color anime gym backdrop (warm sage-olive wall + sunlit honey-oak court floor)
 * matching the exact lighting temperature of the user's reference sheet.
 */
export function drawSoftColorGymBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  floorY: number,
  darkMode: boolean = false
): void {
  if (darkMode) {
    ctx.fillStyle = '#14171F';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1E2330';
    ctx.fillRect(0, floorY, width, height - floorY);
    ctx.strokeStyle = 'rgba(255,253,246,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width, floorY);
    ctx.stroke();
    return;
  }

  // Warm muted sage-grey gym wall (matching reference poster wall value for crisp white VFX contrast)
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, '#6F7765');
  wallGrad.addColorStop(1, '#7D8472');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, floorY);

  // Subtle vertical gym wall panel seams
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.14)';
  ctx.lineWidth = 1.5;
  const wallStep = Math.max(64, width / 10);
  ctx.beginPath();
  for (let x = wallStep; x < width; x += wallStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
  }
  ctx.stroke();

  // Baseboard trim
  ctx.fillStyle = '#5B594B';
  ctx.fillRect(0, floorY - 8, width, 8);
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, floorY - 8);
  ctx.lineTo(width, floorY - 8);
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();

  // Warm sunlit honey-oak hardwood court floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#C89861');
  floorGrad.addColorStop(1, '#B8834B');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  // Horizontal wood plank seams
  ctx.strokeStyle = 'rgba(90, 56, 32, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const plankCount = 5;
  const floorH = height - floorY;
  for (let i = 1; i <= plankCount; i++) {
    const py = floorY + (floorH * i) / (plankCount + 1);
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
  }
  ctx.stroke();

  // Crisp white court boundary tape line
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, floorY + floorH * 0.22);
  ctx.lineTo(width, floorY + floorH * 0.22);
  ctx.stroke();
}

/**
 * Draws a crisp anime volleyball net segment for net-touch & block preview scenarios.
 */
export function drawSoftColorPreviewNet(
  ctx: CanvasRenderingContext2D,
  netX: number,
  netTopY: number,
  floorY: number,
  width: number = 320
): void {
  const left = netX - width * 0.5;
  const right = netX + width * 0.5;
  const netBottomY = Math.min(floorY - 64, netTopY + 128);

  ctx.save();
  // Dark mesh grid
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.72)';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  for (let x = left; x <= right; x += 18) {
    ctx.moveTo(x, netTopY + 8);
    ctx.lineTo(x, netBottomY);
  }
  for (let y = netTopY + 16; y <= netBottomY; y += 16) {
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();

  // Crisp white top net tape with #3A2A2A ink outline
  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.fillRect(left, netTopY, width, 11);
  ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(left, netTopY, width, 11);
  ctx.restore();
}

/**
 * Renders the complete 5x5 "BASE VOLLEYBALL VFX / SOFT COLOR" contact sheet on a single canvas
 * so all 25 effects can be audited side-by-side against the reference sheet or clicked to inspect.
 */
export function renderBaseVfx5x5Sheet(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  character: CharacterData,
  selectedId?: BaseVfxId
): void {
  ctx.save();
  // Poster outer cream border
  ctx.fillStyle = '#F7F1E2';
  ctx.fillRect(0, 0, width, height);

  // Header banner
  const bannerH = Math.round(height * 0.068);
  ctx.fillStyle = '#1E1A18';
  ctx.fillRect(0, 0, width, bannerH);

  // Decorative speed bars flanking title with generous breathing room
  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.beginPath();
  ctx.moveTo(width * 0.03, bannerH * 0.36);
  ctx.lineTo(width * 0.145, bannerH * 0.36);
  ctx.lineTo(width * 0.13, bannerH * 0.5);
  ctx.lineTo(width * 0.05, bannerH * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width * 0.855, bannerH * 0.36);
  ctx.lineTo(width * 0.97, bannerH * 0.36);
  ctx.lineTo(width * 0.95, bannerH * 0.5);
  ctx.lineTo(width * 0.87, bannerH * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
  ctx.font = `italic 900 ${Math.round(bannerH * 0.54)}px Outfit, "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BASE VOLLEYBALL VFX / SOFT COLOR', width * 0.5, bannerH * 0.53, width * 0.68);

  const cols = 5;
  const rows = 5;
  const pad = 6;
  const gridTop = bannerH + pad;
  const cellW = (width - pad * (cols + 1)) / cols;
  const cellH = (height - gridTop - pad * (rows + 1)) / rows;
  const titleBarH = Math.max(16, Math.round(cellH * 0.175));

  const rig = createInitialRig();

  for (let idx = 0; idx < BASE_VFX_CATALOG.length; idx++) {
    const entry = BASE_VFX_CATALOG[idx];
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x0 = pad + col * (cellW + pad);
    const y0 = gridTop + row * (cellH + pad);

    ctx.save();
    // Clip cell interior
    ctx.beginPath();
    ctx.rect(x0, y0, cellW, cellH);
    ctx.clip();

    // Cell header strip
    ctx.fillStyle = selectedId === entry.id ? '#E8CA72' : '#211D1B';
    ctx.fillRect(x0, y0, cellW, titleBarH);
    ctx.fillStyle = selectedId === entry.id ? '#1A1414' : SOFT_COLOR_PALETTE.coreWhite;
    ctx.font = `900 ${Math.max(9, Math.round(titleBarH * 0.54))}px Outfit, "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${entry.number} ${entry.enTitle}`, x0 + cellW * 0.5, y0 + titleBarH * 0.54, cellW - 10);

    // Cell scene viewport
    const sy = y0 + titleBarH;
    const sh = cellH - titleBarH;
    const floorY = sy + sh * 0.78;
    const cx = x0 + cellW * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, sy, cellW, sh);
    ctx.clip();
    // Translate origin to (x0, sy) for local cell drawing
    ctx.translate(x0, sy);

    const lcx = cellW * 0.5;
    const lFloorY = sh * 0.78;
    drawSoftColorGymBackdrop(ctx, cellW, sh, lFloorY, false);

    const drawMiniChar = (px: number, py: number, pose: PoseName, facing: 1 | -1 = 1, expr: ExpressionName = 'effort') => {
      updatePreviewRig(rig, pose, 0.016, 0.28, 0, 0, 0, expr);
      ctx.save();
      ctx.translate(px, py);
      const scale = Math.min(cellW, sh) / 145;
      ctx.scale(scale, scale);
      drawCharacter(ctx, rig, rig.blendPose, character, {
        x: 0,
        y: 0,
        facing,
        grounded: pose !== 'block' && pose !== 'spike_power' && pose !== 'spike_swing',
      });
      ctx.restore();
    };

    const drawMiniBall = (bx: number, by: number, r: number = 14) => {
      drawPreviewVolleyball(ctx, bx, by, r, 0.35);
    };

    switch (entry.id) {
      case '01_normal_floor': {
        ctx.save();
        ctx.translate(lcx, lFloorY);
        drawSoftFloorRing(ctx, 34, 9, 0.95, 0, 2.4);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx - 36, lFloorY - 4);
        drawSoftDustCloud(ctx, 11, 0.95, 2, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 36, lFloorY - 4);
        drawSoftDustCloud(ctx, 11, 0.95, 5, 1);
        ctx.restore();
        drawMiniBall(lcx, lFloorY - 13, 15);
        break;
      }
      case '02_hard_floor': {
        ctx.save();
        ctx.translate(lcx, lFloorY + 2);
        drawSoftFloorCrack(ctx, 44, 12, 6, 0.95, 7, false);
        drawSoftFloorRing(ctx, 42, 11, 0.95, 5, 2.6);
        drawSoftFloorRing(ctx, 27, 7, 0.95, 4, 2.0);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx - 42, lFloorY - 8);
        drawSoftDustCloud(ctx, 15, 0.96, 3, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 42, lFloorY - 8);
        drawSoftDustCloud(ctx, 15, 0.96, 8, 1);
        ctx.restore();
        drawMiniBall(lcx, lFloorY - 13, 15);
        break;
      }
      case '03_skill_floor': {
        ctx.save();
        ctx.translate(lcx, lFloorY - 3);
        drawSoftFanBurst(ctx, 56, 9, 0.98, 11, 'upward_fan');
        ctx.restore();
        ctx.save();
        ctx.translate(lcx, lFloorY + 3);
        drawSoftFloorCrack(ctx, 54, 14, 8, 0.96, 9, true);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx - 46, lFloorY - 6);
        drawSoftDustCloud(ctx, 17, 0.96, 4, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 46, lFloorY - 6);
        drawSoftDustCloud(ctx, 17, 0.96, 6, 1);
        ctx.restore();
        drawMiniBall(lcx, lFloorY - 13, 15);
        break;
      }
      case '04_power_serve': {
        drawMiniChar(lcx - 46, lFloorY + 6, 'serve_hit', 1);
        ctx.save();
        ctx.translate(lcx - 6, lFloorY - 56);
        drawSoftFanBurst(ctx, 16, 8, 0.96, 4, 'full');
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 30, lFloorY - 63);
        ctx.rotate(-0.18);
        drawSoftMotionStreak(ctx, 52, 4.2, 0.95, 3);
        ctx.restore();
        drawMiniBall(lcx + 56, lFloorY - 68, 10);
        break;
      }
      case '05_receive': {
        ctx.save();
        ctx.translate(lcx - 54, lFloorY - 4);
        drawSoftDustCloud(ctx, 11, 0.95, 3, -1);
        ctx.restore();
        drawMiniChar(lcx - 10, lFloorY + 5, 'receive', 1);
        drawMiniBall(lcx + 26, lFloorY - 34, 11);
        ctx.save();
        ctx.translate(lcx + 26, lFloorY - 34);
        drawSoftContactTicks(ctx, 16, 0.96, 'receive_arcs');
        ctx.restore();
        break;
      }
      case '06_set': {
        drawMiniChar(lcx, lFloorY + 34, 'set', 1, 'normal');
        ctx.save();
        ctx.translate(lcx + 6, lFloorY - 68);
        drawSoftSetHalo(ctx, 15, 0.98);
        ctx.restore();
        drawMiniBall(lcx + 6, lFloorY - 88, 11);
        break;
      }
      case '07_block_contact': {
        drawSoftColorPreviewNet(ctx, lcx, lFloorY - 46, sh, cellW);
        drawMiniChar(lcx - 14, lFloorY + 26, 'block', 1);
        drawMiniBall(lcx + 12, lFloorY - 64, 11);
        ctx.save();
        ctx.translate(lcx + 12, lFloorY - 64);
        drawSoftContactTicks(ctx, 20, 0.96, 'block_flank');
        ctx.restore();
        break;
      }
      case '08_net_touch': {
        drawSoftColorPreviewNet(ctx, lcx, lFloorY - 32, sh, cellW);
        drawMiniBall(lcx, lFloorY - 46, 14);
        ctx.save();
        ctx.translate(lcx, lFloorY - 46);
        drawSoftContactTicks(ctx, 22, 0.98, 'net_touch');
        ctx.restore();
        break;
      }
      case '09_score': {
        ctx.save();
        ctx.translate(lcx, lFloorY + 8);
        drawSoftScorePillar(ctx, 46, 0.98, 0.45);
        ctx.restore();
        drawSoftCalloutPlate(ctx, 'ACE!', lcx, lFloorY - 52, 0.68, 1, 'gold', true);
        break;
      }
      case '10_perfect_spike': {
        ctx.save();
        ctx.translate(lcx + 10, lFloorY - 60);
        drawSoftFanBurst(ctx, 42, 12, 0.98, 14, 'full');
        ctx.restore();
        drawMiniChar(lcx - 36, lFloorY + 8, 'spike_power', 1);
        drawMiniBall(lcx + 10, lFloorY - 60, 11);
        drawSoftCalloutPlate(ctx, 'PERFECT!', lcx + 38, lFloorY - 22, 0.56, 1, 'gold');
        break;
      }
      case '11_good_spike': {
        ctx.save();
        ctx.translate(lcx + 14, lFloorY - 58);
        drawSoftFanBurst(ctx, 26, 7, 0.96, 8, 'directional');
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 42, lFloorY - 50);
        ctx.rotate(0.24);
        drawSoftMotionStreak(ctx, 32, 3.6, 0.95, 2);
        ctx.restore();
        drawMiniChar(lcx - 34, lFloorY + 8, 'spike_swing', 1);
        drawMiniBall(lcx + 14, lFloorY - 58, 11);
        drawSoftCalloutPlate(ctx, 'GOOD', lcx + 34, lFloorY - 18, 0.58, 1, 'cream');
        break;
      }
      case '12_normal_spike': {
        drawMiniChar(lcx - 34, lFloorY + 8, 'spike_swing', 1);
        drawMiniBall(lcx + 14, lFloorY - 58, 11);
        ctx.save();
        ctx.translate(lcx + 14, lFloorY - 58);
        drawSoftContactTicks(ctx, 18, 0.98, 'normal_spike');
        ctx.restore();
        break;
      }
      case '13_shield_break_1': {
        ctx.save();
        ctx.translate(lcx - 56, lFloorY - 4);
        drawSoftDustCloud(ctx, 10, 0.94, 5, -1);
        ctx.restore();
        drawMiniChar(lcx - 24, lFloorY + 5, 'stagger', 1, 'shocked');
        drawMiniBall(lcx + 8, lFloorY - 36, 10);
        ctx.save();
        ctx.translate(lcx + 8, lFloorY - 36);
        drawSoftContactTicks(ctx, 20, 0.98, 'shield_ticks');
        ctx.restore();
        drawSoftCalloutPlate(ctx, 'SHIELD BREAK!', lcx + 34, lFloorY - 12, 0.44, 1, 'cream');
        break;
      }
      case '14_shield_break_2': {
        ctx.save();
        ctx.translate(lcx - 56, lFloorY - 4);
        drawSoftDustCloud(ctx, 11, 0.94, 5, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 8, lFloorY - 36);
        drawSoftFanBurst(ctx, 22, 8, 0.96, 6, 'full');
        ctx.restore();
        drawMiniChar(lcx - 24, lFloorY + 5, 'stagger', 1, 'shocked');
        drawMiniBall(lcx + 8, lFloorY - 36, 10);
        const sPos: ReadonlyArray<[number, number, number]> = [
          [24, -56, 6],
          [38, -42, 5.5],
          [20, -24, 5],
          [44, -60, 6.5],
        ];
        for (let i = 0; i < sPos.length; i++) {
          ctx.save();
          ctx.translate(lcx + sPos[i][0], lFloorY + sPos[i][1]);
          ctx.rotate(i * 0.8);
          drawSoftShieldShard(ctx, sPos[i][2], 0.96, i + 1, false);
          ctx.restore();
        }
        drawSoftCalloutPlate(ctx, 'GUARD SHATTERED!', lcx + 30, lFloorY - 10, 0.39, 1, 'cream');
        break;
      }
      case '15_shield_break_3': {
        ctx.save();
        ctx.translate(lcx - 56, lFloorY - 4);
        drawSoftDustCloud(ctx, 12, 0.94, 5, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 10, lFloorY - 38);
        drawSoftFanBurst(ctx, 34, 10, 0.98, 9, 'dark_collapse');
        ctx.restore();
        drawMiniChar(lcx - 26, lFloorY + 5, 'stagger', 1, 'shocked');
        drawMiniBall(lcx + 8, lFloorY - 38, 10);
        const s3Pos: ReadonlyArray<[number, number, number, boolean]> = [
          [28, -62, 6, false],
          [46, -46, 5.5, true],
          [2, -6, 5.5, false],
          [16, -3, 5, false],
          [34, -22, 5.5, false],
        ];
        for (let i = 0; i < s3Pos.length; i++) {
          ctx.save();
          ctx.translate(lcx + s3Pos[i][0], lFloorY + s3Pos[i][1]);
          ctx.rotate(i * 1.1);
          drawSoftShieldShard(ctx, s3Pos[i][2], 0.96, i + 4, s3Pos[i][3]);
          ctx.restore();
        }
        drawSoftCalloutPlate(ctx, 'GUARD COLLAPSE!', lcx + 32, lFloorY - 10, 0.39, 1, 'gold');
        break;
      }
      case '16_block': {
        drawSoftColorPreviewNet(ctx, lcx, lFloorY - 44, sh, cellW);
        drawMiniChar(lcx - 24, lFloorY + 26, 'block', 1);
        drawMiniBall(lcx + 4, lFloorY - 56, 11);
        ctx.save();
        ctx.translate(lcx - 6, lFloorY - 64);
        drawSoftContactTicks(ctx, 18, 0.98, 'block_stop');
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 36, lFloorY - 64);
        ctx.rotate(-0.38);
        drawSoftMotionStreak(ctx, 38, 4.2, 0.96, 1);
        ctx.restore();
        break;
      }
      case '17_kill_block': {
        drawSoftColorPreviewNet(ctx, lcx, lFloorY - 44, sh, cellW);
        ctx.save();
        ctx.translate(lcx + 6, lFloorY - 58);
        drawSoftFanBurst(ctx, 28, 9, 0.96, 5, 'full');
        ctx.restore();
        drawMiniChar(lcx - 26, lFloorY + 26, 'block', 1);
        drawMiniBall(lcx + 6, lFloorY - 54, 11);
        ctx.save();
        ctx.translate(lcx + 30, lFloorY - 26);
        ctx.rotate(0.95);
        drawSoftMotionStreak(ctx, 48, 4.4, 0.96, 2);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx + 46, lFloorY + 2);
        drawSoftFloorSplash(ctx, 20, 0.96);
        ctx.restore();
        drawSoftCalloutPlate(ctx, 'SHUT DOWN!', lcx + 42, lFloorY - 72, 0.44, 1, 'cream');
        break;
      }
      case '18_ground_decals': {
        // Fill full floor surface to display all 4 decals clearly like Panel 18
        ctx.fillStyle = '#C4925A';
        ctx.fillRect(0, 0, cellW, sh);
        const items: ReadonlyArray<[Parameters<typeof drawSoftGroundDecal>[1], string, number, number]> = [
          ['scorch', 'SCORCH', cellW * 0.27, sh * 0.26],
          ['frost_patch', 'FROST', cellW * 0.73, sh * 0.26],
          ['wind_swirl', 'WIND', cellW * 0.27, sh * 0.72],
          ['crack_ring', 'CRACK', cellW * 0.73, sh * 0.72],
        ];
        for (let i = 0; i < items.length; i++) {
          const [kind, label, gx, gy] = items[i];
          ctx.save();
          ctx.translate(gx, gy);
          drawSoftGroundDecal(ctx, kind, 24, 11, 0.96, i + 2, 0.25);
          ctx.restore();
          ctx.font = '900 8px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
          ctx.lineWidth = 2.6;
          ctx.strokeText(label, gx, gy + 18);
          ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
          ctx.fillText(label, gx, gy + 18);
        }
        break;
      }
      case '19_floor_interactions': {
        ctx.fillStyle = '#C4925A';
        ctx.fillRect(0, 0, cellW, sh);
        // Row 1: TURN, JUMP, LAND
        const row1Y = sh * 0.34;
        ctx.save();
        ctx.translate(cellW * 0.16, row1Y - 4);
        drawSoftDustCloud(ctx, 9, 0.95, 2, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(cellW * 0.5, row1Y - 2);
        drawSoftContactTicks(ctx, 16, 0.96, 'jump_ticks');
        ctx.restore();
        ctx.save();
        ctx.translate(cellW * 0.78, row1Y - 3);
        drawSoftDustCloud(ctx, 8, 0.95, 3, -1);
        ctx.restore();
        ctx.save();
        ctx.translate(cellW * 0.9, row1Y - 3);
        drawSoftDustCloud(ctx, 8, 0.95, 6, 1);
        ctx.restore();

        // Row 2: DIVE, SLAM
        const row2Y = sh * 0.78;
        ctx.save();
        ctx.translate(cellW * 0.36, row2Y - 5);
        drawSoftDustCloud(ctx, 12, 0.95, 7, 1);
        ctx.restore();
        ctx.save();
        ctx.translate(cellW * 0.22, row2Y - 4);
        drawSoftDustCloud(ctx, 8, 0.9, 4, 1);
        ctx.restore();
        ctx.save();
        ctx.translate(cellW * 0.76, row2Y);
        drawSoftFloorRing(ctx, 18, 5.5, 0.95, 0, 2.0);
        ctx.restore();
        drawMiniBall(cellW * 0.76, row2Y - 8, 9);

        const lbls: ReadonlyArray<[string, number, number]> = [
          ['TURN', cellW * 0.18, row1Y + 11],
          ['JUMP', cellW * 0.5, row1Y + 11],
          ['LAND', cellW * 0.84, row1Y + 11],
          ['DIVE', cellW * 0.28, row2Y + 12],
          ['SLAM', cellW * 0.76, row2Y + 12],
        ];
        ctx.font = '900 8px Outfit, sans-serif';
        ctx.textAlign = 'center';
        for (const [lb, lx, ly] of lbls) {
          ctx.strokeStyle = SOFT_COLOR_PALETTE.ink;
          ctx.lineWidth = 2.4;
          ctx.strokeText(lb, lx, ly);
          ctx.fillStyle = SOFT_COLOR_PALETTE.coreWhite;
          ctx.fillText(lb, lx, ly);
        }
        break;
      }
      case '20_float_serve': {
        ctx.save();
        ctx.translate(lcx - 22, lFloorY - 38);
        drawSoftFloatRibbon(ctx, 74, 5.2, 0.4, 0.96);
        ctx.restore();
        ctx.save();
        ctx.translate(lcx - 16, lFloorY - 26);
        drawSoftFloatRibbon(ctx, 56, 4.2, 2.2, 0.88);
        ctx.restore();
        drawMiniBall(lcx + 32, lFloorY - 34, 14);
        break;
      }
      case '21_speed_lines': {
        drawSoftSpeedLines(ctx, cellW, sh, lcx + 28, lFloorY - 36, 0.92, 9);
        drawMiniBall(lcx + 28, lFloorY - 36, 13);
        break;
      }
      case '22_impact_bw': {
        drawSoftImpactFrame(ctx, cellW, sh, 'bw', lcx + 18, lFloorY - 46, true);
        drawMiniBall(lcx + 18, lFloorY - 46, 10);
        break;
      }
      case '23_impact_invert': {
        drawSoftImpactFrame(ctx, cellW, sh, 'invert', lcx + 18, lFloorY - 46, true);
        drawMiniBall(lcx + 18, lFloorY - 46, 10);
        break;
      }
      case '24_impact_glitch': {
        drawSoftImpactFrame(ctx, cellW, sh, 'glitch', lcx + 18, lFloorY - 46, true);
        drawMiniBall(lcx + 18, lFloorY - 46, 10);
        break;
      }
      case '25_callouts_cinema': {
        ctx.save();
        ctx.translate(lcx - 10, lFloorY - 52);
        drawSoftFanBurst(ctx, 28, 10, 0.96, 12, 'full');
        ctx.restore();
        drawMiniChar(lcx - 42, lFloorY + 12, 'spike_power', 1);
        drawMiniBall(lcx - 10, lFloorY - 52, 9);
        drawSoftCalloutPlate(ctx, 'PERFECT!', lcx + 34, lFloorY - 52, 0.46, 1, 'gold');
        drawSoftCalloutPlate(ctx, 'ACE!', lcx + 34, lFloorY - 29, 0.46, 1, 'cream');
        drawSoftCalloutPlate(ctx, 'BLOCK!', lcx + 34, lFloorY - 6, 0.46, 1, 'cream');
        // Top & bottom cinema bars
        ctx.fillStyle = SOFT_COLOR_PALETTE.deepInk;
        ctx.fillRect(0, 0, cellW, 7);
        ctx.fillRect(0, sh - 7, cellW, 7);
        break;
      }
    }

    ctx.restore(); // end cell scene clip

    // Crisp outer cell frame
    ctx.strokeStyle = selectedId === entry.id ? '#D97706' : SOFT_COLOR_PALETTE.ink;
    ctx.lineWidth = selectedId === entry.id ? 3 : 1.8;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, cellW - 1, cellH - 1);
    ctx.restore();
  }

  ctx.restore();
}
