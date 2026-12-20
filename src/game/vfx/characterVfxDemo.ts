// Interactive 60Hz Stage & High-DPI Contact-Sheet Renderers for the 7-Board Character VFX Lab.
// Renders:
// - Board 01: 3x2 Aura Rank System (C / B / A / S / S+ / SS) with palette swatch strips
// - Board 02: 4x4 Speed Ribbons (4 Spike + 4 Pass) & 8 Signature Trails
// - Board 03: 5x3 Elements (5 trails + separate compact impacts) & 10 Crisp Particle Shapes (3 variants each)
// - Boards 04-06: 3x3 Synced 27-Character Recipe Overviews (01-09, 10-18, 19-27)
// - Board 07: 3x2 Synced 6 Exclusive Owners Overview (ready for Phase 2 24-state storyboards)
// Strictly 100% procedural Canvas 2D with zero ctx.shadowBlur and zero external images.

import { ALL_CHARACTERS } from '../characters.ts';
import { drawCharacter } from '../characterRenderer.ts';
import { createInitialRig, updatePreviewRig } from '../rig.ts';
import type { CharacterData, CharacterRig, PoseName } from '../types.ts';
import { drawSoftContactTicks, SOFT_COLOR_PALETTE } from './baseVfxSoftColor.ts';
import { drawSoftColorGymBackdrop } from './baseVfxDemo.ts';
import { drawPreviewVolleyball } from './vfxPreviewDirector.ts';
import type { CharacterRank } from './vfxMaterials.ts';
import {
  CEL_INK_DEFAULT,
  CEL_IVORY_CORE,
  drawBaseSpeedRibbon,
  drawBoard01RankAuraBack,
  drawBoard01RankAuraFront,
  drawBoard03ElementalImpact,
  drawBoard03ElementalTrail,
  drawCelParticle,
  drawSignatureBallTrail,
  getElementDefaultPalette,
} from './characterVfxCore.ts';
import {
  drawBespokeCharacterImpact,
  drawBespokeCharacterTrail,
} from './characterVfxRecipes.ts';
import {
  BOARD07_EXCLUSIVE_STATES,
  BOARD07_STATE_BY_ID,
  renderBoard07StateScene,
  type Board07StateId,
} from './exclusiveStoryboards.ts';
import {
  CHARACTER_VFX_SPECS,
  ELEMENT_FAMILY_ORDER,
  ELEMENT_FAMILY_SPECS,
  PARTICLE_SHAPE_SPECS,
  RANK_AURA_ORDER,
  RANK_AURA_SPECS,
  SIGNATURE_TRAIL_OWNERS,
  SIGNATURE_TRAIL_SPECS,
  SPEED_RIBBON_ORDER,
  SPEED_RIBBON_TIERS,
  getCharacterVfxSpec,
  isSignatureTrailOwner,
  type CharacterVfxSpecEntry,
  type SignatureTrailOwnerId,
  type SpeedRibbonTier,
  type VfxCoreElement,
  type VfxParticleType,
} from './characterVfxSpec.ts';

export type CharacterVfxBoardId =
  | 'board01'
  | 'board02'
  | 'board03'
  | 'board04'
  | 'board05'
  | 'board06'
  | 'board07';

export interface BoardMeta {
  readonly id: CharacterVfxBoardId;
  readonly shortLabel: string;
  readonly bannerTitle: string;
  readonly sheetWidth: number;
  readonly sheetHeight: number;
  readonly cols: number;
  readonly rows: number;
  readonly footerText?: string;
}

export const CHARACTER_VFX_BOARDS: readonly BoardMeta[] = [
  {
    id: 'board01',
    shortLabel: '01 Aura 6 Hạng',
    bannerTitle: '01 / AURA RANK SYSTEM',
    sheetWidth: 1500,
    sheetHeight: 980,
    cols: 3,
    rows: 2,
  },
  {
    id: 'board02',
    shortLabel: '02 Speed & Signature',
    bannerTitle: '02 / SPEED RIBBONS & 8 SIGNATURE TRAILS',
    sheetWidth: 1320,
    sheetHeight: 1320,
    cols: 4,
    rows: 4,
    footerText: 'SPEED PALETTE = PROPOSAL / CHARACTER PALETTE = SIGNATURE',
  },
  {
    id: 'board03',
    shortLabel: '03 Nguyên Tố & Hạt',
    bannerTitle: '03 / 5 ELEMENTS & 10 PARTICLE SHAPES',
    sheetWidth: 1500,
    sheetHeight: 980,
    cols: 5,
    rows: 3,
  },
  {
    id: 'board04',
    shortLabel: '04 NV 01–09',
    bannerTitle: '04 / CHARACTER RECIPES 01-09',
    sheetWidth: 1380,
    sheetHeight: 1260,
    cols: 3,
    rows: 3,
  },
  {
    id: 'board05',
    shortLabel: '05 NV 10–18',
    bannerTitle: '05 / CHARACTER RECIPES 10-18',
    sheetWidth: 1380,
    sheetHeight: 1260,
    cols: 3,
    rows: 3,
  },
  {
    id: 'board06',
    shortLabel: '06 NV 19–27',
    bannerTitle: '06 / CHARACTER RECIPES 19-27',
    sheetWidth: 1380,
    sheetHeight: 1260,
    cols: 3,
    rows: 3,
  },
  {
    id: 'board07',
    shortLabel: '07 Exclusive (24)',
    bannerTitle: '07 / EXCLUSIVE SKILL STORYBOARDS',
    sheetWidth: 1440,
    sheetHeight: 1920,
    cols: 4,
    rows: 6,
  },
];

export const BOARD_META_BY_ID: Readonly<Record<CharacterVfxBoardId, BoardMeta>> = Object.fromEntries(
  CHARACTER_VFX_BOARDS.map((b) => [b.id, b])
) as Record<CharacterVfxBoardId, BoardMeta>;

export const EXCLUSIVE_OWNER_IDS: readonly SignatureTrailOwnerId[] = [
  'nishikawa',
  'akira',
  'celeste',
  'valkyrie',
  'nc_nhan',
  'cn_nghiem',
];

export const CHAR_STAGE_W = 1280;
export const CHAR_STAGE_H = 720;
export const CHAR_STAGE_FLOOR_Y = 582;

const SHEET_CREAM = '#F7EFE0';
const SHEET_CHARCOAL = '#1E1B1A';
const SHEET_WALL_TOP = '#6D7A68';
const SHEET_WALL_BOT = '#7B8876';
const SHEET_WALL_LINE = '#5D6959';
const SHEET_FLOOR_TOP = '#CC924C';
const SHEET_FLOOR_BOT = '#B57939';
const SHEET_HIGHLIGHT = '#F59E0B';

// Pre-allocated scratch buffers for trajectory generation (zero GC)
const trajX = new Float32Array(32);
const trajY = new Float32Array(32);

function buildTrajectoryPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  curved: boolean,
  arcLiftPx: number,
  count: number = 22
): number {
  const n = Math.max(4, Math.min(32, count));
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const lx = x0 + (x1 - x0) * u;
    const ly = y0 + (y1 - y0) * u;
    const lift = curved ? Math.sin(u * Math.PI) * arcLiftPx : 0;
    trajX[i] = lx;
    trajY[i] = ly - lift;
  }
  return n;
}

function drawSheetHeaderBanner(
  ctx: CanvasRenderingContext2D,
  w: number,
  bannerH: number,
  title: string
): void {
  ctx.fillStyle = SHEET_CHARCOAL;
  ctx.fillRect(0, 0, w, bannerH);

  // Clean flanking double speed-bars matching the reference boards
  ctx.fillStyle = '#FFFDF5';
  const barY1 = bannerH * 0.34;
  const barY2 = bannerH * 0.56;
  const barW = Math.min(115, w * 0.085);
  const leftAnchor = w * 0.14;
  const rightAnchor = w * 0.86;

  // Left speed bars
  ctx.beginPath();
  ctx.moveTo(leftAnchor - barW, barY1 + 2);
  ctx.lineTo(leftAnchor, barY1 - 2);
  ctx.lineTo(leftAnchor - 4, barY1 + 5);
  ctx.lineTo(leftAnchor - barW, barY1 + 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(leftAnchor - barW * 0.72, barY2 + 2);
  ctx.lineTo(leftAnchor + 8, barY2 - 2);
  ctx.lineTo(leftAnchor + 3, barY2 + 6);
  ctx.lineTo(leftAnchor - barW * 0.72, barY2 + 4);
  ctx.closePath();
  ctx.fill();

  // Right speed bars
  ctx.beginPath();
  ctx.moveTo(rightAnchor + barW, barY1 + 2);
  ctx.lineTo(rightAnchor, barY1 - 2);
  ctx.lineTo(rightAnchor + 4, barY1 + 5);
  ctx.lineTo(rightAnchor + barW, barY1 + 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(rightAnchor + barW * 0.72, barY2 + 2);
  ctx.lineTo(rightAnchor - 8, barY2 - 2);
  ctx.lineTo(rightAnchor - 3, barY2 + 6);
  ctx.lineTo(rightAnchor + barW * 0.72, barY2 + 4);
  ctx.closePath();
  ctx.fill();

  // Bold italic uppercase title
  ctx.font = `italic 900 ${Math.round(bannerH * 0.52)}px Outfit, "Be Vietnam Pro", sans-serif`;
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.5, bannerH * 0.52);
}

function drawSheetFooterBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  footerH: number,
  text: string
): void {
  ctx.fillStyle = SHEET_CHARCOAL;
  ctx.fillRect(0, y, w, footerH);

  ctx.fillStyle = '#FFFDF5';
  const barW = Math.min(92, w * 0.075);
  ctx.beginPath();
  ctx.moveTo(22, y + footerH * 0.42);
  ctx.lineTo(22 + barW, y + footerH * 0.34);
  ctx.lineTo(22 + barW - 4, y + footerH * 0.54);
  ctx.lineTo(22, y + footerH * 0.48);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w - 22, y + footerH * 0.42);
  ctx.lineTo(w - 22 - barW, y + footerH * 0.34);
  ctx.lineTo(w - 22 - barW + 4, y + footerH * 0.54);
  ctx.lineTo(w - 22, y + footerH * 0.48);
  ctx.closePath();
  ctx.fill();

  ctx.font = `italic 800 ${Math.round(footerH * 0.46)}px Outfit, "Be Vietnam Pro", sans-serif`;
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w * 0.5, y + footerH * 0.52);
}

function drawCellGymScene(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  floorRatio: number = 0.78,
  includeFloor: boolean = true
): number {
  const floorY = includeFloor ? y + h * floorRatio : y + h;

  // Matte sage gym wall with subtle vertical wall panels
  const wallGrad = ctx.createLinearGradient(x, y, x, floorY);
  wallGrad.addColorStop(0, SHEET_WALL_TOP);
  wallGrad.addColorStop(1, SHEET_WALL_BOT);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, y, w, floorY - y);

  ctx.strokeStyle = SHEET_WALL_LINE;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.2;
  const panelCount = 4;
  for (let i = 1; i < panelCount; i++) {
    const px = x + (w * i) / panelCount;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, floorY);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (includeFloor) {
    // Baseboard trim
    ctx.fillStyle = '#9BA492';
    ctx.fillRect(x, floorY - 5, w, 5);

    // Warm honey-oak gym floor strip
    const floorGrad = ctx.createLinearGradient(x, floorY, x, y + h);
    floorGrad.addColorStop(0, SHEET_FLOOR_TOP);
    floorGrad.addColorStop(1, SHEET_FLOOR_BOT);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(x, floorY, w, y + h - floorY);

    // Horizontal wood plank lines
    ctx.strokeStyle = '#9A6228';
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 1;
    const floorH = y + h - floorY;
    for (let r = 1; r <= 4; r++) {
      const py = floorY + (floorH * r) / 5;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Wall-floor seam
    ctx.strokeStyle = '#6A4725';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x + w, floorY);
    ctx.stroke();
  }

  return floorY;
}

function drawCellHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  headerH: number,
  label: string,
  selected: boolean
): void {
  ctx.fillStyle = selected ? '#2E261C' : SHEET_CHARCOAL;
  ctx.fillRect(x, y, w, headerH);

  ctx.font = `italic 900 ${Math.round(headerH * 0.56)}px Outfit, "Be Vietnam Pro", sans-serif`;
  ctx.fillStyle = selected ? '#FDE68A' : '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, y + headerH * 0.54);
}

function drawCellFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  selected: boolean
): void {
  ctx.strokeStyle = selected ? SHEET_HIGHLIGHT : '#2D2726';
  ctx.lineWidth = selected ? 3.5 : 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawPaletteSwatchStrip(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  bottomY: number,
  colors: readonly string[]
): void {
  const swW = 24;
  const swH = 18;
  const pad = 3;
  const totalW = colors.length * swW + pad * 2;
  const totalH = swH + pad * 2;
  const sx = rightX - totalW;
  const sy = bottomY - totalH;

  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(sx, sy, totalW, totalH);
  ctx.strokeStyle = '#2B2524';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sx, sy, totalW, totalH);

  for (let i = 0; i < colors.length; i++) {
    const cx = sx + pad + i * swW;
    ctx.fillStyle = colors[i];
    ctx.fillRect(cx, sy + pad, swW, swH);
    ctx.strokeStyle = '#2B2524';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx, sy + pad, swW, swH);
  }
}

function getCharacterById(id: string): CharacterData {
  return ALL_CHARACTERS.find((c) => c.id === id) ?? ALL_CHARACTERS[0];
}

function preparePoseRig(pose: PoseName, timeSec: number): CharacterRig {
  const rig = createInitialRig();
  for (let i = 0; i < 12; i++) {
    updatePreviewRig(rig, pose, 1 / 60, timeSec, 0, 0, 0, 'determined');
  }
  rig.skillAuraIntensity = 0;
  return rig;
}

// ============================================================================
// BOARD 01 — 3x2 AURA RANK SYSTEM CONTACT SHEET
// ============================================================================

export function renderBoard01AuraSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseChar: CharacterData,
  selectedRank: CharacterRank | null,
  recolorCharId: string | null = null,
  poseTime: number = 0.4
): void {
  ctx.save();
  ctx.fillStyle = SHEET_CREAM;
  ctx.fillRect(0, 0, w, h);

  const bannerH = 66;
  const gutter = 12;
  drawSheetHeaderBanner(ctx, w, bannerH, '01 / AURA RANK SYSTEM');

  const cols = 3;
  const rows = 2;
  const gridTop = bannerH + gutter;
  const gridH = h - gridTop - gutter;
  const cellW = (w - gutter * (cols + 1)) / cols;
  const cellH = (gridH - gutter * (rows - 1)) / rows;
  const headerH = 38;

  const rig = preparePoseRig('serve_hit', poseTime);
  const recolorSpec = recolorCharId ? getCharacterVfxSpec(recolorCharId) : null;

  for (let i = 0; i < RANK_AURA_ORDER.length; i++) {
    const rank = RANK_AURA_ORDER[i];
    const spec = RANK_AURA_SPECS[rank];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = gutter + col * (cellW + gutter);
    const cy = gridTop + row * (cellH + gutter);
    const isSel = selectedRank === rank;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    drawCellHeader(ctx, cx, cy, cellW, headerH, spec.title, isSel);
    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    const floorY = drawCellGymScene(ctx, cx, bodyY, cellW, bodyH, 0.74, true);

    // Athlete scaled cleanly to ~65% of scene height
    const actorScale = (bodyH * 0.84) / 140;
    const actorX = cx + cellW * 0.45;
    const actorFeetY = floorY + bodyH * 0.15;
    const actorH = 118 * actorScale;

    const palPrimary =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[0] : recolorSpec.palette[0];
    const palSecondary =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[1] : recolorSpec.palette[1];
    const palCore =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[2] : recolorSpec.palette[2];
    const palDeep = spec.monochromeOnly || !recolorSpec ? spec.deepColor : recolorSpec.deepColor;
    const moteType = recolorSpec && !spec.monochromeOnly ? recolorSpec.particles[0] : 'diamond';

    const auraParams = {
      x: actorX,
      y: actorFeetY - actorH * 0.54,
      groundY: actorFeetY,
      height: actorH,
      facing: 1 as const,
      rank,
      primaryColor: palPrimary,
      secondaryColor: palSecondary,
      coreColor: palCore,
      deepColor: palDeep,
      moteType,
      poseTime,
      intensity: 0.96,
      seed: 17 + i * 31,
      windupBoost: 1.05,
      quality: 'high' as const,
    };

    // Layer 1: Rear organically broken aura behind athlete
    drawBoard01RankAuraBack(ctx, auraParams);

    // Layer 2: Anime character (suppress built-in aura so sheet shows exact Board 01 rank layer)
    ctx.save();
    ctx.translate(actorX, actorFeetY);
    ctx.scale(actorScale, actorScale);
    drawCharacter(ctx, rig, rig.blendPose, baseChar, {
      x: 0,
      y: 0,
      facing: 1,
      grounded: true,
    });
    ctx.restore();

    // Layer 3: Front rim accents & exact rank motes (strictly avoiding face)
    drawBoard01RankAuraFront(ctx, auraParams);

    // Volleyball at upper-right reach + tiny clean motion ticks
    const ballX = cx + cellW * 0.72;
    const ballY = bodyY + bodyH * 0.25;
    ctx.save();
    ctx.translate(ballX - 24, ballY - 2);
    ctx.rotate(-0.25);
    drawSoftContactTicks(ctx, 18, 0.92, 'normal_spike');
    ctx.restore();
    drawPreviewVolleyball(ctx, ballX, ballY, 21, 0.35);

    // Bottom-right palette swatch strip matching reference sheet
    const swatches =
      spec.monochromeOnly || !recolorSpec
        ? spec.swatchColors
        : rank === 'B'
          ? [recolorSpec.palette[0], recolorSpec.palette[1]]
          : [recolorSpec.palette[0], recolorSpec.palette[1], recolorSpec.palette[2]];
    drawPaletteSwatchStrip(ctx, cx + cellW - 14, cy + cellH - 12, swatches);

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  ctx.restore();
}

// ============================================================================
// BOARD 02 — 4x4 SPEED RIBBONS & 8 SIGNATURE TRAILS CONTACT SHEET
// ============================================================================

export type Board02ItemKey =
  | `spike_${SpeedRibbonTier}`
  | `pass_${SpeedRibbonTier}`
  | `sig_${SignatureTrailOwnerId}`;

export const BOARD02_CELL_KEYS: readonly Board02ItemKey[] = [
  'spike_low',
  'spike_med',
  'spike_fast',
  'spike_peak',
  'pass_low',
  'pass_med',
  'pass_fast',
  'pass_peak',
  'sig_nishikawa',
  'sig_akira',
  'sig_celeste',
  'sig_valkyrie',
  'sig_nc_nhan',
  'sig_cn_nghiem',
  'sig_sora',
  'sig_hana',
];

export function renderBoard02TrailsSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  selectedKey: Board02ItemKey | null,
  phaseClock: number = 0.65
): void {
  ctx.save();
  ctx.fillStyle = SHEET_CREAM;
  ctx.fillRect(0, 0, w, h);

  const bannerH = 62;
  const footerH = 44;
  const gutter = 10;
  drawSheetHeaderBanner(ctx, w, bannerH, '02 / SPEED RIBBONS & 8 SIGNATURE TRAILS');
  drawSheetFooterBar(
    ctx,
    w,
    h - footerH,
    footerH,
    'SPEED PALETTE = PROPOSAL / CHARACTER PALETTE = SIGNATURE'
  );

  const cols = 4;
  const rows = 4;
  const gridTop = bannerH + gutter;
  const gridH = h - gridTop - footerH - gutter;
  const cellW = (w - gutter * (cols + 1)) / cols;
  const cellH = (gridH - gutter * (rows - 1)) / rows;
  const headerH = 34;

  for (let i = 0; i < BOARD02_CELL_KEYS.length; i++) {
    const key = BOARD02_CELL_KEYS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = gutter + col * (cellW + gutter);
    const cy = gridTop + row * (cellH + gutter);
    const isSel = selectedKey === key;

    let label = '';
    if (key.startsWith('spike_')) {
      const tier = key.slice(6) as SpeedRibbonTier;
      label = SPEED_RIBBON_TIERS[tier].spikeHeader;
    } else if (key.startsWith('pass_')) {
      const tier = key.slice(5) as SpeedRibbonTier;
      label = SPEED_RIBBON_TIERS[tier].passHeader;
    } else {
      const owner = key.slice(4) as SignatureTrailOwnerId;
      label = SIGNATURE_TRAIL_SPECS[owner].header;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    drawCellHeader(ctx, cx, cy, cellW, headerH, label, isSel);
    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    const floorY = drawCellGymScene(ctx, cx, bodyY, cellW, bodyH, 0.78, true);

    const ballR = 22;
    const ballX = cx + cellW * 0.8;
    const ballY = floorY - ballR * 0.9;

    if (key.startsWith('spike_')) {
      const tier = key.slice(6) as SpeedRibbonTier;
      // Full cell span lets CONFIG.vfx.speedRibbons.tierLengthRatio drive exact LOW -> PEAK progression
      const startX = cx + cellW * 0.06;
      const startY = bodyY + bodyH * 0.16;
      const n = buildTrajectoryPoints(startX, startY, ballX, ballY, false, 0, 24);
      drawBaseSpeedRibbon(ctx, trajX, trajY, n, tier, false, ballR);
    } else if (key.startsWith('pass_')) {
      const tier = key.slice(5) as SpeedRibbonTier;
      const startX = cx + cellW * 0.08;
      const startY = floorY - bodyH * 0.12;
      const arcLift = bodyH * (tier === 'low' ? 0.22 : tier === 'med' ? 0.28 : tier === 'fast' ? 0.34 : 0.4);
      const n = buildTrajectoryPoints(startX, startY, ballX, ballY, true, arcLift, 26);
      drawBaseSpeedRibbon(ctx, trajX, trajY, n, tier, true, ballR);
    } else {
      const owner = key.slice(4) as SignatureTrailOwnerId;
      const spec = SIGNATURE_TRAIL_SPECS[owner];
      const curved = spec.trajectory === 'curved_pass';
      const startX = cx + cellW * (curved ? 0.08 : 0.06);
      const startY = curved ? floorY - bodyH * 0.18 : bodyY + bodyH * 0.26;
      const arcLift = curved ? bodyH * 0.28 : 0;
      const n = buildTrajectoryPoints(startX, startY, ballX, ballY, curved, arcLift, 24);
      drawSignatureBallTrail(ctx, owner, trajX, trajY, n, phaseClock, ballR, 1.05);
    }

    drawPreviewVolleyball(ctx, ballX, ballY, ballR, 0.45 + i * 0.2);

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  ctx.restore();
}

// ============================================================================
// BOARD 03 — 5x3 ELEMENTS & 10 PARTICLE SHAPES CONTACT SHEET
// ============================================================================

export type Board03ItemKey = `elem_${VfxCoreElement}` | `part_${VfxParticleType}`;

export const BOARD03_CELL_KEYS: readonly Board03ItemKey[] = [
  'elem_lightning',
  'elem_fire',
  'elem_wind',
  'elem_ice',
  'elem_star',
  'part_spark',
  'part_ice_shard',
  'part_leaf',
  'part_feather',
  'part_star',
  'part_petal',
  'part_note',
  'part_bolt',
  'part_diamond',
  'part_prism',
];

export function renderBoard03ElementsSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  selectedKey: Board03ItemKey | null,
  phaseClock: number = 0.55
): void {
  ctx.save();
  ctx.fillStyle = SHEET_CREAM;
  ctx.fillRect(0, 0, w, h);

  const bannerH = 66;
  const gutter = 10;
  drawSheetHeaderBanner(ctx, w, bannerH, '03 / 5 ELEMENTS & 10 PARTICLE SHAPES');

  const cols = 5;
  const rows = 3;
  const gridTop = bannerH + gutter;
  const gridH = h - gridTop - gutter;
  const cellW = (w - gutter * (cols + 1)) / cols;
  const cellH = (gridH - gutter * (rows - 1)) / rows;
  const headerH = 34;

  // Row 1: 5 Elemental Families
  for (let c = 0; c < ELEMENT_FAMILY_ORDER.length; c++) {
    const elem = ELEMENT_FAMILY_ORDER[c];
    const spec = ELEMENT_FAMILY_SPECS[elem];
    const key: Board03ItemKey = `elem_${elem}`;
    const cx = gutter + c * (cellW + gutter);
    const cy = gridTop;
    const isSel = selectedKey === key;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    drawCellHeader(ctx, cx, cy, cellW, headerH, spec.header, isSel);
    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    const floorY = drawCellGymScene(ctx, cx, bodyY, cellW, bodyH, 0.82, true);

    const pal = getElementDefaultPalette(elem);
    const impactX = cx + cellW * 0.24;
    const impactY = floorY - 4;
    const ballX = cx + cellW * 0.82;
    const ballY = bodyY + bodyH * 0.24;
    const ballR = 21;

    // Compact elemental contact impact at lower-left
    drawBoard03ElementalImpact(
      ctx,
      elem,
      impactX,
      impactY,
      38,
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      0.95,
      11 + c * 7
    );

    // Diagonal elemental trail sweeping from impact to ball at upper-right
    const curved = elem === 'wind' || elem === 'fire';
    const arcLift = elem === 'wind' ? 24 : elem === 'fire' ? 14 : 0;
    const n = buildTrajectoryPoints(
      impactX + 6,
      impactY - 6,
      ballX,
      ballY,
      curved,
      arcLift,
      22
    );
    drawBoard03ElementalTrail(
      ctx,
      elem,
      trajX,
      trajY,
      n,
      'S',
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      phaseClock,
      ballR
    );

    drawPreviewVolleyball(ctx, ballX, ballY, ballR, 0.35 + c * 0.4);

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  // Rows 2-3: 10 Particle Shapes (3 distinct large silhouettes each on matte sage wall)
  for (let pIdx = 0; pIdx < PARTICLE_SHAPE_SPECS.length; pIdx++) {
    const pSpec = PARTICLE_SHAPE_SPECS[pIdx];
    const key: Board03ItemKey = `part_${pSpec.type}`;
    const col = pIdx % cols;
    const row = 1 + Math.floor(pIdx / cols);
    const cx = gutter + col * (cellW + gutter);
    const cy = gridTop + row * (cellH + gutter);
    const isSel = selectedKey === key;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    drawCellHeader(ctx, cx, cy, cellW, headerH, pSpec.header, isSel);
    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    drawCellGymScene(ctx, cx, bodyY, cellW, bodyH, 1.0, false);

    // 3 spacious, distinct silhouettes arranged cleanly across the cell
    const layouts: ReadonlyArray<{ x: number; y: number; size: number; rot: number; v: 0 | 1 | 2 }> =
      getParticleShowcaseLayout(pSpec.type, cx, bodyY, cellW, bodyH);

    for (let k = 0; k < layouts.length; k++) {
      const item = layouts[k];
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rot);
      drawCelParticle(
        ctx,
        pSpec.type,
        item.size,
        pSpec.primaryColor,
        pSpec.secondaryColor,
        pSpec.deepColor,
        0.98,
        item.v
      );
      ctx.restore();
    }

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  ctx.restore();
}

function getParticleShowcaseLayout(
  type: VfxParticleType,
  x: number,
  y: number,
  w: number,
  h: number
): ReadonlyArray<{ x: number; y: number; size: number; rot: number; v: 0 | 1 | 2 }> {
  const s = Math.min(w, h);
  switch (type) {
    case 'spark':
      return [
        { x: x + w * 0.34, y: y + h * 0.34, size: s * 0.48, rot: -0.78, v: 0 },
        { x: x + w * 0.54, y: y + h * 0.54, size: s * 0.42, rot: -0.78, v: 1 },
        { x: x + w * 0.72, y: y + h * 0.7, size: s * 0.38, rot: -0.22, v: 2 },
      ];
    case 'ice_shard':
      return [
        { x: x + w * 0.38, y: y + h * 0.44, size: s * 0.56, rot: -0.82, v: 0 },
        { x: x + w * 0.66, y: y + h * 0.52, size: s * 0.34, rot: -0.74, v: 1 },
        { x: x + w * 0.69, y: y + h * 0.77, size: s * 0.28, rot: -0.7, v: 2 },
      ];
    case 'leaf':
      return [
        { x: x + w * 0.48, y: y + h * 0.32, size: s * 0.44, rot: -0.78, v: 0 },
        { x: x + w * 0.26, y: y + h * 0.68, size: s * 0.32, rot: -2.25, v: 1 },
        { x: x + w * 0.7, y: y + h * 0.66, size: s * 0.42, rot: -0.82, v: 2 },
      ];
    case 'feather':
      return [
        { x: x + w * 0.46, y: y + h * 0.3, size: s * 0.48, rot: -0.62, v: 0 },
        { x: x + w * 0.28, y: y + h * 0.72, size: s * 0.34, rot: -0.52, v: 1 },
        { x: x + w * 0.72, y: y + h * 0.68, size: s * 0.46, rot: -0.95, v: 2 },
      ];
    case 'star':
      return [
        { x: x + w * 0.52, y: y + h * 0.42, size: s * 0.52, rot: 0, v: 0 },
        { x: x + w * 0.26, y: y + h * 0.72, size: s * 0.3, rot: 0, v: 1 },
        { x: x + w * 0.76, y: y + h * 0.7, size: s * 0.36, rot: 0, v: 2 },
      ];
    case 'petal':
      return [
        { x: x + w * 0.5, y: y + h * 0.32, size: s * 0.44, rot: -0.5, v: 0 },
        { x: x + w * 0.26, y: y + h * 0.7, size: s * 0.34, rot: 0.72, v: 1 },
        { x: x + w * 0.72, y: y + h * 0.68, size: s * 0.42, rot: -0.62, v: 2 },
      ];
    case 'note':
      return [
        { x: x + w * 0.28, y: y + h * 0.36, size: s * 0.42, rot: -0.1, v: 0 },
        { x: x + w * 0.5, y: y + h * 0.68, size: s * 0.46, rot: -0.05, v: 1 },
        { x: x + w * 0.78, y: y + h * 0.48, size: s * 0.36, rot: 0.08, v: 2 },
      ];
    case 'bolt':
      return [
        { x: x + w * 0.5, y: y + h * 0.42, size: s * 0.54, rot: 0.1, v: 0 },
        { x: x + w * 0.24, y: y + h * 0.72, size: s * 0.34, rot: 0.08, v: 1 },
        { x: x + w * 0.74, y: y + h * 0.72, size: s * 0.4, rot: 0.14, v: 2 },
      ];
    case 'diamond':
      return [
        { x: x + w * 0.5, y: y + h * 0.38, size: s * 0.46, rot: 0, v: 0 },
        { x: x + w * 0.24, y: y + h * 0.72, size: s * 0.32, rot: 0, v: 1 },
        { x: x + w * 0.76, y: y + h * 0.72, size: s * 0.34, rot: 0, v: 2 },
      ];
    case 'prism':
    default:
      return [
        { x: x + w * 0.5, y: y + h * 0.36, size: s * 0.46, rot: -0.25, v: 0 },
        { x: x + w * 0.26, y: y + h * 0.74, size: s * 0.36, rot: 0.18, v: 1 },
        { x: x + w * 0.75, y: y + h * 0.72, size: s * 0.38, rot: -0.1, v: 2 },
      ];
  }
}

// ============================================================================
// BOARDS 04-06 — 3x3 SYNCED CHARACTER RECIPE OVERVIEWS (27 CHARACTERS)
// ============================================================================

export function renderBoard04To06RecipeSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  startIndex: number, // 0, 9, or 18
  bannerTitle: string,
  selectedCharId: string | null,
  phaseClock: number = 0.55
): void {
  ctx.save();
  ctx.fillStyle = SHEET_CREAM;
  ctx.fillRect(0, 0, w, h);

  const bannerH = 62;
  const gutter = 10;
  drawSheetHeaderBanner(ctx, w, bannerH, bannerTitle);

  const cols = 3;
  const rows = 3;
  const gridTop = bannerH + gutter;
  const gridH = h - gridTop - gutter;
  const cellW = (w - gutter * (cols + 1)) / cols;
  const cellH = (gridH - gutter * (rows - 1)) / rows;
  const headerH = 32;

  const slice = CHARACTER_VFX_SPECS.slice(startIndex, startIndex + 9);
  const rigSpike = preparePoseRig('serve_hit', 0.3);
  const rigPass = preparePoseRig('receive', 0.3);

  for (let i = 0; i < slice.length; i++) {
    const spec = slice[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = gutter + col * (cellW + gutter);
    const cy = gridTop + row * (cellH + gutter);
    const isSel = selectedCharId === spec.id;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    const numStr = String(spec.index).padStart(2, '0');
    const title = `${numStr}. ${spec.displayName.toUpperCase()} / ${spec.rank} / ${spec.element.toUpperCase()}`;
    drawCellHeader(ctx, cx, cy, cellW, headerH, title, isSel);

    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    const trailH = bodyH * 0.6;
    const subY = bodyY + trailH + 4;
    const subH = bodyH - trailH - 4;

    // Top TRAIL band
    const floorY = drawCellGymScene(ctx, cx, bodyY, cellW, trailH, 0.8, true);

    // Mini character on left
    const charData = getCharacterById(spec.id);
    const rig = spec.trajectory === 'curved_pass' ? rigPass : rigSpike;
    const actorScale = (trailH * 0.66) / 140;
    const actorX = cx + cellW * 0.18;
    const actorFeetY = floorY + trailH * 0.14;
    ctx.save();
    ctx.translate(actorX, actorFeetY);
    ctx.scale(actorScale, actorScale);
    drawCharacter(ctx, rig, rig.blendPose, charData, {
      x: 0,
      y: 0,
      facing: 1,
      grounded: true,
    });
    ctx.restore();

    // Synced bespoke character trail (all 8 Signature owners + 19 tailored character trails!)
    const ballX = cx + cellW * 0.88;
    const ballY = bodyY + trailH * 0.34;
    const ballR = 17;
    const curved = spec.trajectory === 'curved_pass';
    const startX = cx + cellW * 0.3;
    const startY = curved ? bodyY + trailH * 0.56 : bodyY + trailH * 0.36;
    const n = buildTrajectoryPoints(startX, startY, ballX, ballY, curved, curved ? 34 : 0, 20);
    drawBespokeCharacterTrail(ctx, spec.id, trajX, trajY, n, phaseClock, ballR, 0.96);
    drawPreviewVolleyball(ctx, ballX, ballY, ballR, 0.3 + i * 0.25);

    // Sub-tag "TRAIL"
    drawMiniCornerTag(ctx, cx, bodyY, 'TRAIL');

    // Cream divider line
    ctx.fillStyle = SHEET_CREAM;
    ctx.fillRect(cx, bodyY + trailH, cellW, 4);

    // Bottom split: IMPACT (left) & PARTICLES (right)
    const halfW = (cellW - 4) * 0.5;
    drawCellGymScene(ctx, cx, subY, halfW, subH, 1.0, false);
    drawCellGymScene(ctx, cx + halfW + 4, subY, halfW, subH, 1.0, false);
    ctx.fillStyle = SHEET_CREAM;
    ctx.fillRect(cx + halfW, subY, 4, subH);

    drawMiniCornerTag(ctx, cx, subY, 'IMPACT');
    drawMiniCornerTag(ctx, cx + halfW + 4, subY, 'PARTICLES');

    // Synced bespoke Board 04-06 character impact silhouette!
    drawBespokeCharacterImpact(
      ctx,
      spec.impactId,
      cx + halfW * 0.5,
      subY + subH * 0.62,
      Math.min(halfW, subH) * 0.38,
      spec,
      0.98,
      0,
      spec.index * 5
    );

    // Synced 3 crisp particle shapes using character's exact particles + palette + uppercase particle labels
    const pxBase = cx + halfW + 4;
    const primary = spec.rank === 'C' ? '#F2F4F2' : spec.palette[0];
    const secondary = spec.rank === 'C' ? '#C0C4C4' : spec.palette[1];
    const ink = spec.rank === 'C' ? '#525658' : spec.deepColor;
    for (let k = 0; k < 3; k++) {
      const pType = spec.particles[k % spec.particles.length];
      const px = pxBase + halfW * (0.24 + k * 0.26);
      const py = subY + subH * (k === 1 ? 0.55 : 0.5);
      const sz = Math.min(halfW, subH) * (k === 0 ? 0.32 : k === 1 ? 0.26 : 0.22);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.3 + k * 0.22);
      drawCelParticle(ctx, pType, sz, primary, secondary, ink, 0.96, (k % 3) as 0 | 1 | 2);
      ctx.restore();
    }

    // Crisp uppercase particle name labels matching Boards 05-06 reference sheets
    const labelText = spec.particles
      .map((p) => p.replace('_', ' ').toUpperCase())
      .join(' · ');
    ctx.save();
    ctx.font = 'italic 800 9.5px Outfit, sans-serif';
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = SHEET_CHARCOAL;
    ctx.lineWidth = 2.6;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.strokeText(labelText, pxBase + halfW * 0.5, subY + subH - 4);
    ctx.fillText(labelText, pxBase + halfW * 0.5, subY + subH - 4);
    ctx.restore();

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  ctx.restore();
}

function drawMiniCornerTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string
): void {
  const tagW = Math.max(46, text.length * 8 + 14);
  const tagH = 18;
  ctx.fillStyle = SHEET_CHARCOAL;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + tagW, y);
  ctx.lineTo(x + tagW - 6, y + tagH);
  ctx.lineTo(x, y + tagH);
  ctx.closePath();
  ctx.fill();

  ctx.font = 'italic 800 10px Outfit, sans-serif';
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 6, y + tagH * 0.54);
}

// ============================================================================
// BOARD 07 — 4x6 EXCLUSIVE SKILL STORYBOARDS SHEET (ALL 24 STATES)
// ============================================================================

export function renderBoard07ExclusiveSheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  selectedStateId: Board07StateId | string | null,
  poseTime: number = 0.45
): void {
  ctx.save();
  ctx.fillStyle = SHEET_CREAM;
  ctx.fillRect(0, 0, w, h);

  const bannerH = 66;
  const gutter = 10;
  drawSheetHeaderBanner(ctx, w, bannerH, '07 / EXCLUSIVE SKILL STORYBOARDS');

  const cols = 4;
  const rows = 6;
  const gridTop = bannerH + gutter;
  const gridH = h - gridTop - gutter;
  const cellW = (w - gutter * (cols + 1)) / cols;
  const cellH = (gridH - gutter * (rows - 1)) / rows;
  const headerH = 30;
  const rig = createInitialRig();

  for (let i = 0; i < BOARD07_EXCLUSIVE_STATES.length; i++) {
    const stateSpec = BOARD07_EXCLUSIVE_STATES[i];
    const cx = gutter + stateSpec.col * (cellW + gutter);
    const cy = gridTop + stateSpec.row * (cellH + gutter);
    const isSel = selectedStateId === stateSpec.id || selectedStateId === stateSpec.ownerId;
    const charData = getCharacterById(stateSpec.ownerId);

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cellW, cellH);
    ctx.clip();

    drawCellHeader(ctx, cx, cy, cellW, headerH, stateSpec.header, isSel);
    const bodyY = cy + headerH;
    const bodyH = cellH - headerH;
    const floorY = bodyY + bodyH * 0.84;

    renderBoard07StateScene(
      ctx,
      stateSpec.id,
      cx,
      bodyY,
      cellW,
      bodyH,
      floorY,
      poseTime,
      0.55,
      charData,
      rig
    );

    ctx.restore();
    drawCellFrame(ctx, cx, cy, cellW, cellH, isSel);
  }

  ctx.restore();
}

// ============================================================================
// INTERACTIVE 60HZ SINGLE-STAGE RENDERER (ALL 7 BOARDS)
// ============================================================================

export interface SingleStageRenderOptions {
  boardId: CharacterVfxBoardId;
  selectedKey: string;
  elapsedSec: number;
  cycleNorm: number; // 0..1
  baseChar: CharacterData;
  rig: CharacterRig;
  recolorCharId: string | null;
  speedPassCurved: boolean;
  darkBackdrop: boolean;
}

export function renderCharVfxSingleStage(
  ctx: CanvasRenderingContext2D,
  opts: SingleStageRenderOptions
): void {
  const {
    boardId,
    selectedKey,
    elapsedSec,
    cycleNorm,
    baseChar,
    rig,
    recolorCharId,
    speedPassCurved,
    darkBackdrop,
  } = opts;

  const W = CHAR_STAGE_W;
  const H = CHAR_STAGE_H;
  const floorY = CHAR_STAGE_FLOOR_Y;

  ctx.save();
  drawSoftColorGymBackdrop(ctx, W, H, floorY, darkBackdrop);

  if (boardId === 'board01') {
    const rank = (RANK_AURA_ORDER.includes(selectedKey as CharacterRank)
      ? selectedKey
      : 'S+') as CharacterRank;
    const spec = RANK_AURA_SPECS[rank];
    const recolorSpec = recolorCharId ? getCharacterVfxSpec(recolorCharId) : null;
    const actorData = recolorCharId ? getCharacterById(recolorCharId) : baseChar;

    const palPrimary =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[0] : recolorSpec.palette[0];
    const palSecondary =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[1] : recolorSpec.palette[1];
    const palCore =
      spec.monochromeOnly || !recolorSpec ? spec.showcasePalette[2] : recolorSpec.palette[2];
    const palDeep = spec.monochromeOnly || !recolorSpec ? spec.deepColor : recolorSpec.deepColor;
    const moteType = recolorSpec && !spec.monochromeOnly ? recolorSpec.particles[0] : 'diamond';

    const actorX = W * 0.46;
    const actorFeetY = floorY + 14;
    const actorScale = 2.55;
    const actorH = 118 * actorScale;

    updatePreviewRig(rig, 'serve_hit', 1 / 60, elapsedSec, 0, 0, 0, 'determined');

    const auraParams = {
      x: actorX,
      y: actorFeetY - actorH * 0.54,
      groundY: actorFeetY,
      height: actorH,
      facing: 1 as const,
      rank,
      primaryColor: palPrimary,
      secondaryColor: palSecondary,
      coreColor: palCore,
      deepColor: palDeep,
      moteType,
      poseTime: elapsedSec,
      intensity: 0.98,
      seed: 23,
      windupBoost: 1.05 + 0.12 * Math.sin(elapsedSec * 4.5),
      quality: 'high' as const,
    };

    drawBoard01RankAuraBack(ctx, auraParams);
    ctx.save();
    ctx.translate(actorX, actorFeetY);
    ctx.scale(actorScale, actorScale);
    rig.skillAuraIntensity = 0;
    drawCharacter(ctx, rig, rig.blendPose, actorData, {
      x: 0,
      y: 0,
      facing: 1,
      grounded: true,
    });
    ctx.restore();
    drawBoard01RankAuraFront(ctx, auraParams);

    const ballX = actorX + 188;
    const ballY = actorFeetY - actorH * 0.88 + Math.sin(elapsedSec * 3.5) * 6;
    drawPreviewVolleyball(ctx, ballX, ballY, 27, elapsedSec * 1.4);

    // Subtle bottom-right palette swatches on stage
    const swatches =
      spec.monochromeOnly || !recolorSpec
        ? spec.swatchColors
        : rank === 'B'
          ? [recolorSpec.palette[0], recolorSpec.palette[1]]
          : [recolorSpec.palette[0], recolorSpec.palette[1], recolorSpec.palette[2]];
    drawPaletteSwatchStrip(ctx, W - 28, H - 24, swatches);
    ctx.restore();
    return;
  }

  if (boardId === 'board02') {
    const key = selectedKey as Board02ItemKey;
    const prog = Math.min(1, 0.18 + cycleNorm * 0.82);
    const ballR = 29;

    if (key.startsWith('spike_') || key.startsWith('pass_')) {
      const tier = (key.startsWith('spike_') ? key.slice(6) : key.slice(5)) as SpeedRibbonTier;
      const isCurved = key.startsWith('pass_') ? true : speedPassCurved;
      const startX = W * 0.14;
      const endX = W * 0.84;
      const curX = startX + (endX - startX) * prog;
      const startY = isCurved ? floorY - 75 : H * 0.24;
      const endY = floorY - 56;
      const curY = startY + (endY - startY) * prog;
      const arcLift = isCurved ? 225 : 0;

      // Build animated progressive history up to current ball position
      const totalPts = 24;
      for (let i = 0; i < totalPts; i++) {
        const u = (i / (totalPts - 1)) * prog;
        trajX[i] = startX + (endX - startX) * u;
        trajY[i] = startY + (endY - startY) * u - (isCurved ? Math.sin(u * Math.PI) * arcLift : 0);
      }
      const headX = trajX[totalPts - 1];
      const headY = trajY[totalPts - 1];
      void curX;
      void curY;

      drawBaseSpeedRibbon(ctx, trajX, trajY, totalPts, tier, isCurved, ballR);
      drawPreviewVolleyball(ctx, headX, headY, ballR, elapsedSec * 9.5);
    } else {
      const owner = (key.startsWith('sig_') ? key.slice(4) : 'nishikawa') as SignatureTrailOwnerId;
      const spec = SIGNATURE_TRAIL_SPECS[owner];
      const isCurved = spec.trajectory === 'curved_pass';
      const startX = W * 0.14;
      const endX = W * 0.84;
      const startY = isCurved ? floorY - 90 : H * 0.27;
      const endY = floorY - 62;
      const arcLift = isCurved ? 210 : 0;
      const totalPts = 24;

      for (let i = 0; i < totalPts; i++) {
        const u = (i / (totalPts - 1)) * prog;
        trajX[i] = startX + (endX - startX) * u;
        trajY[i] = startY + (endY - startY) * u - (isCurved ? Math.sin(u * Math.PI) * arcLift : 0);
      }
      drawSignatureBallTrail(ctx, owner, trajX, trajY, totalPts, elapsedSec, ballR, 1.08);
      drawPreviewVolleyball(
        ctx,
        trajX[totalPts - 1],
        trajY[totalPts - 1],
        ballR,
        elapsedSec * 10
      );
    }

    ctx.restore();
    return;
  }

  if (boardId === 'board03') {
    if (selectedKey.startsWith('part_')) {
      const pType = selectedKey.slice(5) as VfxParticleType;
      const pSpec = PARTICLE_SHAPE_SPECS.find((p) => p.type === pType) ?? PARTICLE_SHAPE_SPECS[0];
      // Clean neutral matte sage wall backdrop (matching Board 03 Rows 2-3)
      drawCellGymScene(ctx, 0, 0, W, H, 1.0, false);

      const centers: ReadonlyArray<{ x: number; y: number; size: number; baseRot: number; v: 0 | 1 | 2 }> = [
        { x: W * 0.28, y: H * 0.48, size: 175, baseRot: -0.55, v: 0 },
        { x: W * 0.52, y: H * 0.5, size: 145, baseRot: -0.2, v: 1 },
        { x: W * 0.74, y: H * 0.52, size: 155, baseRot: 0.22, v: 2 },
      ];
      for (let k = 0; k < centers.length; k++) {
        const c = centers[k];
        const bob = Math.sin(elapsedSec * 2.4 + k * 1.6) * 11;
        const sway = Math.sin(elapsedSec * 1.5 + k * 2.1) * 0.1;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.rotate(c.baseRot + sway);
        drawCelParticle(
          ctx,
          pSpec.type,
          c.size,
          pSpec.primaryColor,
          pSpec.secondaryColor,
          pSpec.deepColor,
          0.98,
          c.v
        );
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 5 Elements single-stage: animated launch from compact impact mark at lower-left to ball at upper-right
    const elem = (selectedKey.startsWith('elem_') ? selectedKey.slice(5) : 'lightning') as VfxCoreElement;
    const pal = getElementDefaultPalette(elem);
    const impactX = W * 0.24;
    const impactY = floorY - 8;
    const targetX = W * 0.78;
    const targetY = H * 0.24;
    const prog = Math.min(1, 0.22 + cycleNorm * 0.78);
    const curved = elem === 'wind' || elem === 'fire';
    const arcLift = elem === 'wind' ? 68 : elem === 'fire' ? 38 : 0;

    // Compact contact impact pulsing right at launch point
    const impactAlpha = Math.max(0.45, 1 - cycleNorm * 0.55);
    const impactScale = 0.85 + Math.min(0.28, cycleNorm * 0.55);
    drawBoard03ElementalImpact(
      ctx,
      elem,
      impactX,
      impactY,
      86 * impactScale,
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      impactAlpha,
      19
    );

    const totalPts = 24;
    for (let i = 0; i < totalPts; i++) {
      const u = (i / (totalPts - 1)) * prog;
      trajX[i] = impactX + (targetX - impactX) * u;
      trajY[i] = impactY - 12 + (targetY - (impactY - 12)) * u - (curved ? Math.sin(u * Math.PI) * arcLift : 0);
    }

    drawBoard03ElementalTrail(
      ctx,
      elem,
      trajX,
      trajY,
      totalPts,
      'S',
      pal.primary,
      pal.secondary,
      pal.core,
      pal.deep,
      elapsedSec,
      28
    );
    drawPreviewVolleyball(ctx, trajX[totalPts - 1], trajY[totalPts - 1], 28, elapsedSec * 9);
    ctx.restore();
    return;
  }

  // Board 07: Live 60Hz Full-Stage Exclusive Skill Storyboard (all 24 states!)
  if (boardId === 'board07') {
    const stateSpec =
      BOARD07_STATE_BY_ID[selectedKey as Board07StateId] ?? BOARD07_EXCLUSIVE_STATES[0];
    const actorData = getCharacterById(stateSpec.ownerId);
    renderBoard07StateScene(
      ctx,
      stateSpec.id,
      0,
      0,
      W,
      H,
      floorY,
      elapsedSec,
      cycleNorm,
      actorData,
      rig
    );
    const charSpec = getCharacterVfxSpec(stateSpec.ownerId);
    drawPaletteSwatchStrip(ctx, W - 28, H - 24, charSpec.palette);
    ctx.restore();
    return;
  }

  // Boards 04-06: Live Synced 27-Character Showcase (Aura + Actor + Bespoke Trail + Bespoke Impact + Particles)
  const charSpec: CharacterVfxSpecEntry = getCharacterVfxSpec(selectedKey);
  const actorData = getCharacterById(charSpec.id);
  const actorX = W * 0.26;
  const actorFeetY = floorY + 10;
  const actorScale = 1.9;
  const actorH = 140 * actorScale;

  const poseName: PoseName = charSpec.trajectory === 'curved_pass' ? 'receive' : 'serve_hit';
  updatePreviewRig(rig, poseName, 1 / 60, elapsedSec, 0, 0, 0, 'determined');
  rig.skillAuraIntensity = 0;

  const auraParams = {
    x: actorX,
    y: actorFeetY - actorH * 0.54,
    groundY: actorFeetY,
    height: actorH,
    facing: 1 as const,
    rank: charSpec.rank,
    primaryColor: charSpec.palette[0],
    secondaryColor: charSpec.palette[1],
    coreColor: charSpec.palette[2],
    deepColor: charSpec.deepColor,
    moteType: charSpec.particles[0],
    poseTime: elapsedSec,
    intensity: 0.96,
    seed: charSpec.index * 19,
    windupBoost: 1.08,
    quality: 'high' as const,
  };

  drawBoard01RankAuraBack(ctx, auraParams);
  ctx.save();
  ctx.translate(actorX, actorFeetY);
  ctx.scale(actorScale, actorScale);
  drawCharacter(ctx, rig, rig.blendPose, actorData, {
    x: 0,
    y: 0,
    facing: 1,
    grounded: true,
  });
  ctx.restore();
  drawBoard01RankAuraFront(ctx, auraParams);

  // Synced live ball flight using character's exact Boards 04-06 Bespoke Trail
  const prog = Math.min(1, 0.25 + cycleNorm * 0.75);
  const startX = actorX + 125;
  const startY = charSpec.trajectory === 'curved_pass' ? floorY - 140 : H * 0.3;
  const endX = W * 0.84;
  const endY = charSpec.trajectory === 'curved_pass' ? H * 0.3 : floorY - 72;
  const curved = charSpec.trajectory === 'curved_pass';
  const arcLift = curved ? 135 : 0;
  const totalPts = 22;

  for (let i = 0; i < totalPts; i++) {
    const u = (i / (totalPts - 1)) * prog;
    trajX[i] = startX + (endX - startX) * u;
    trajY[i] = startY + (endY - startY) * u - (curved ? Math.sin(u * Math.PI) * arcLift : 0);
  }

  drawBespokeCharacterTrail(ctx, charSpec.id, trajX, trajY, totalPts, elapsedSec, 26, 1.08);
  drawPreviewVolleyball(ctx, trajX[totalPts - 1], trajY[totalPts - 1], 26, elapsedSec * 9.5);

  // Bespoke Board 04-06 Character Impact bursting right at end landing
  if (cycleNorm > 0.62) {
    const impactAlpha = Math.max(0.28, 1 - (cycleNorm - 0.62) / 0.38);
    drawBespokeCharacterImpact(
      ctx,
      charSpec.impactId,
      endX,
      curved ? endY + 12 : floorY - 36,
      82,
      charSpec,
      impactAlpha,
      curved ? -0.15 : 0.2,
      charSpec.index * 7
    );
  }

  // Floating showcase of character's synced particle silhouettes in upper-right corner
  for (let k = 0; k < charSpec.particles.length; k++) {
    const pType = charSpec.particles[k];
    const px = W - 125 + k * 48;
    const py = 74 + Math.sin(elapsedSec * 2.5 + k * 1.4) * 5;
    const primary = charSpec.rank === 'C' ? '#F2F4F2' : charSpec.palette[0];
    const secondary = charSpec.rank === 'C' ? '#C0C4C4' : charSpec.palette[1];
    const ink = charSpec.rank === 'C' ? '#525658' : charSpec.deepColor;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.2 + k * 0.25);
    drawCelParticle(ctx, pType, 34, primary, secondary, ink, 0.96, (k % 3) as 0 | 1 | 2);
    ctx.restore();
  }

  drawPaletteSwatchStrip(ctx, W - 28, H - 24, charSpec.palette);
  ctx.restore();
}

/**
 * Renders the appropriate high-DPI contact sheet for any of the 7 boards.
 */
export function renderCharacterVfxBoardSheet(
  ctx: CanvasRenderingContext2D,
  boardId: CharacterVfxBoardId,
  w: number,
  h: number,
  baseChar: CharacterData,
  selectedKey: string | null,
  recolorCharId: string | null = null,
  phaseClock: number = 0.55
): void {
  switch (boardId) {
    case 'board01':
      renderBoard01AuraSheet(
        ctx,
        w,
        h,
        baseChar,
        (selectedKey as CharacterRank | null) ?? null,
        recolorCharId,
        phaseClock
      );
      return;
    case 'board02':
      renderBoard02TrailsSheet(ctx, w, h, (selectedKey as Board02ItemKey | null) ?? null, phaseClock);
      return;
    case 'board03':
      renderBoard03ElementsSheet(ctx, w, h, (selectedKey as Board03ItemKey | null) ?? null, phaseClock);
      return;
    case 'board04':
      renderBoard04To06RecipeSheet(ctx, w, h, 0, '04 / CHARACTER RECIPES 01-09', selectedKey, phaseClock);
      return;
    case 'board05':
      renderBoard04To06RecipeSheet(ctx, w, h, 9, '05 / CHARACTER RECIPES 10-18', selectedKey, phaseClock);
      return;
    case 'board06':
      renderBoard04To06RecipeSheet(ctx, w, h, 18, '06 / CHARACTER RECIPES 19-27', selectedKey, phaseClock);
      return;
    case 'board07':
      renderBoard07ExclusiveSheet(ctx, w, h, selectedKey, phaseClock);
      return;
  }
}

/**
 * Maps a normalized click coordinate `(nx, ny)` in [0, 1] on a board Contact Sheet to the clicked item key.
 */
export function hitTestCharacterVfxBoardSheet(
  boardId: CharacterVfxBoardId,
  nx: number,
  ny: number
): string | null {
  const meta = BOARD_META_BY_ID[boardId];
  const bannerFrac = (boardId === 'board02' ? 62 : 66) / meta.sheetHeight;
  const footerFrac = meta.footerText ? 44 / meta.sheetHeight : 0;
  if (ny < bannerFrac || ny > 1 - footerFrac) return null;

  const gridNy = (ny - bannerFrac) / (1 - bannerFrac - footerFrac);
  const col = Math.max(0, Math.min(meta.cols - 1, Math.floor(nx * meta.cols)));
  const row = Math.max(0, Math.min(meta.rows - 1, Math.floor(gridNy * meta.rows)));
  const idx = row * meta.cols + col;

  switch (boardId) {
    case 'board01':
      return RANK_AURA_ORDER[idx] ?? null;
    case 'board02':
      return BOARD02_CELL_KEYS[idx] ?? null;
    case 'board03':
      return BOARD03_CELL_KEYS[idx] ?? null;
    case 'board04':
      return CHARACTER_VFX_SPECS[idx]?.id ?? null;
    case 'board05':
      return CHARACTER_VFX_SPECS[9 + idx]?.id ?? null;
    case 'board06':
      return CHARACTER_VFX_SPECS[18 + idx]?.id ?? null;
    case 'board07':
      return BOARD07_EXCLUSIVE_STATES[idx]?.id ?? null;
  }
}

export function getDefaultItemKeyForBoard(boardId: CharacterVfxBoardId): string {
  switch (boardId) {
    case 'board01':
      return 'S+';
    case 'board02':
      return 'sig_nishikawa';
    case 'board03':
      return 'elem_lightning';
    case 'board04':
      return CHARACTER_VFX_SPECS[0].id;
    case 'board05':
      return CHARACTER_VFX_SPECS[9].id;
    case 'board06':
      return CHARACTER_VFX_SPECS[18].id;
    case 'board07':
      return BOARD07_EXCLUSIVE_STATES[0].id;
  }
}

export { CEL_INK_DEFAULT, CEL_IVORY_CORE, SOFT_COLOR_PALETTE, SIGNATURE_TRAIL_OWNERS, SPEED_RIBBON_ORDER };
