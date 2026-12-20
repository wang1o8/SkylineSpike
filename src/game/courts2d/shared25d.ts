import { CONFIG } from '../config';
import {
  DEFAULT_MATCH_BOARD_STATE,
  type MatchBoardState,
} from '../sunlitGym25d';

// Shared 2.5D anime Canvas drawing primitives for all 8 hand-crafted Club Court Skins.
// Strict rules: 100% Canvas 2D vector/gradient rendering, zero external images, zero ctx.shadowBlur, finite geometry.

export const OUTLINE = CONFIG.art.outlineColor; // '#3A2A2A'

// When true (during live CourtRenderer passes), legacy static crowd silhouettes baked into
// 2.5D court layers are skipped so venue.ts + venueNpcRenderer.ts render ONE unified,
// style-synchronized (The Spike / Lineless) crowd across all 14 venues with zero doubling.
let legacyBakedCrowdSuppressed = false;

export function setLegacyBakedCrowdSuppressed(suppressed: boolean): void {
  legacyBakedCrowdSuppressed = suppressed;
}

export function isLegacyBakedCrowdSuppressed(): boolean {
  return legacyBakedCrowdSuppressed;
}

export function paintAnimeCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scaleX: number,
  scaleY: number,
  litColor: string,
  shadeColor: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, scaleY);

  ctx.fillStyle = shadeColor;
  ctx.beginPath();
  ctx.arc(-44, 12, 24, 0, Math.PI * 2);
  ctx.arc(-12, 4, 30, 0, Math.PI * 2);
  ctx.arc(24, 8, 27, 0, Math.PI * 2);
  ctx.arc(56, 16, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = litColor;
  ctx.beginPath();
  ctx.arc(-38, 6, 22, 0, Math.PI * 2);
  ctx.arc(-6, -5, 32, 0, Math.PI * 2);
  ctx.arc(28, 2, 26, 0, Math.PI * 2);
  ctx.arc(58, 10, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function paintSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  innerColor: string,
  outerColor: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintPerspectivePlankGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  horizonY: number,
  padX: number,
  padBottom: number,
  seamColor: string,
  sheenColor: string,
  rows: number = 14
): void {
  const span = H - horizonY + padBottom;
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const y0 = horizonY + Math.pow(t0, 1.2) * span;
    const y1 = horizonY + Math.pow(t1, 1.2) * span;

    if (r % 2 === 0) {
      ctx.fillStyle = sheenColor;
      ctx.fillRect(-padX, y0, W + padX * 2, y1 - y0);
    }
    ctx.strokeStyle = seamColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-padX, y0);
    ctx.lineTo(W + padX, y0);
    ctx.stroke();
  }
}

export function paintPerspectiveVerticalPlanks(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  horizonY: number,
  padBottom: number,
  seamColor: string,
  countHalf: number = 11
): void {
  ctx.strokeStyle = seamColor;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let i = -countHalf; i <= countHalf; i++) {
    const topX = W * 0.5 + i * 68;
    const botX = W * 0.5 + i * 114;
    ctx.moveTo(topX, horizonY);
    ctx.lineTo(botX, H + padBottom);
  }
  ctx.stroke();
}

export function paintChainLinkSpan(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  bottomY: number,
  postColor: string,
  wireColor: string,
  postSpacing: number = 88
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x1, topY, x2 - x1, bottomY - topY);
  ctx.clip();

  ctx.strokeStyle = wireColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const h = bottomY - topY;
  for (let x = x1 - h; x <= x2 + h; x += 11) {
    ctx.moveTo(x, topY);
    ctx.lineTo(x + h * 0.78, bottomY);
    ctx.moveTo(x + h * 0.78, topY);
    ctx.lineTo(x, bottomY);
  }
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = postColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x1, topY);
  ctx.lineTo(x2, topY);
  ctx.stroke();

  const span = x2 - x1;
  const count = Math.max(2, Math.round(span / postSpacing));
  for (let i = 0; i <= count; i++) {
    const px = x1 + (span * i) / count;
    ctx.fillStyle = postColor;
    ctx.fillRect(px - 2.5, topY - 2, 5, bottomY - topY + 2);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px - 2.5, topY - 2, 5, bottomY - topY + 2);
  }
}

export function paintBalconyRailing(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  botY: number,
  railColor: string,
  highlightColor: string,
  barSpacing: number = 14
): void {
  ctx.save();
  ctx.strokeStyle = railColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = x1; x <= x2; x += barSpacing) {
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
  }
  ctx.stroke();

  ctx.fillStyle = railColor;
  ctx.fillRect(x1, topY - 3, x2 - x1, 5);
  ctx.fillStyle = highlightColor;
  ctx.fillRect(x1, topY - 3, x2 - x1, 1.5);

  ctx.fillStyle = railColor;
  ctx.fillRect(x1, botY - 2, x2 - x1, 4);
  ctx.restore();
}

export function paintTrafficCone(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number = 1
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(30, 20, 20, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#D94B2B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-11, -3, 22, 5, 1.5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(-2.5, -24);
  ctx.lineTo(2.5, -24);
  ctx.lineTo(8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF7EE';
  ctx.beginPath();
  ctx.moveTo(-5.6, -11);
  ctx.lineTo(-4.1, -16);
  ctx.lineTo(4.1, -16);
  ctx.lineTo(5.6, -11);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function paintWoodCubbyRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  w: number,
  h: number
): void {
  const topY = horizonY - h;
  ctx.fillStyle = '#A86F40';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(x, topY, w, h);
  ctx.strokeRect(x, topY, w, h);

  ctx.fillStyle = '#6D4322';
  const cols = 4;
  const rows = 2;
  const cellW = (w - 8) / cols;
  const cellH = (h - 6) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillRect(x + 4 + c * cellW + 1.5, topY + 3 + r * cellH + 1.5, cellW - 3, cellH - 3);
    }
  }
}

export function paintTowelAndBottleRack(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number
): void {
  const w = 44;
  const h = 42;
  const topY = horizonY - h;

  ctx.fillStyle = '#8F5C34';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(x, topY, w, h);
  ctx.strokeRect(x, topY, w, h);

  ctx.fillStyle = '#F7F3EA';
  ctx.fillRect(x + 6, topY + 12, w - 12, 7);
  ctx.fillRect(x + 6, topY + 26, w - 12, 8);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, topY + 12, w - 12, 7);
  ctx.strokeRect(x + 6, topY + 26, w - 12, 8);

  for (let i = 0; i < 3; i++) {
    const bx = x + 6 + i * 11;
    ctx.fillStyle = '#3E84C9';
    ctx.fillRect(bx, topY - 10, 7, 10);
    ctx.strokeRect(bx, topY - 10, 7, 10);
    ctx.fillStyle = '#EBF6FF';
    ctx.fillRect(bx + 1.5, topY - 13, 4, 3);
  }
}

export function drawSyncedAnalogClock25d(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  elapsedSec: number,
  faceColor: string = '#FFFDF6',
  rimColor: string = '#3A4A42'
): void {
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;

  ctx.save();
  ctx.fillStyle = rimColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = faceColor;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(58, 42, 42, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = i % 3 === 0 ? radius - 6.8 : radius - 5.2;
    const r1 = radius - 3.6;
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke();

  const secAngle = -Math.PI * 0.5 + ((safeElapsed % 60) / 60) * Math.PI * 2;
  const minAngle = -Math.PI * 0.5 + (((safeElapsed / 60) % 60) / 60) * Math.PI * 2;
  const hourAngle = -Math.PI * 0.8 + (safeElapsed / 3600) * Math.PI * 2 * 0.25;

  ctx.strokeStyle = OUTLINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hourAngle) * (radius * 0.44), cy + Math.sin(hourAngle) * (radius * 0.44));
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minAngle) * (radius * 0.64), cy + Math.sin(minAngle) * (radius * 0.64));
  ctx.stroke();

  ctx.strokeStyle = '#D9493E';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(secAngle) * (radius * 0.68), cy + Math.sin(secAngle) * (radius * 0.68));
  ctx.stroke();

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintCompactCourtFlipBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  board: Readonly<MatchBoardState>,
  frameColor: string,
  headerColor: string,
  textColor: string = '#262C36',
  cardColor: string = '#FFFDF6'
): void {
  const standW = 62;
  const topY = horizonY - 64;
  const left = x - standW * 0.5;
  const right = x + standW * 0.5;

  ctx.save();
  ctx.fillStyle = 'rgba(42, 34, 34, 0.24)';
  ctx.beginPath();
  ctx.ellipse(x, horizonY + 3, 32, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 5, topY + 4);
  ctx.lineTo(left + 5, horizonY);
  ctx.moveTo(right - 5, topY + 4);
  ctx.lineTo(right - 5, horizonY);
  ctx.moveTo(left + 5, horizonY - 12);
  ctx.lineTo(right - 5, horizonY - 12);
  ctx.stroke();

  ctx.strokeStyle = '#B8C2CE';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(left + 5, topY + 4);
  ctx.lineTo(left + 5, horizonY);
  ctx.moveTo(right - 5, topY + 4);
  ctx.lineTo(right - 5, horizonY);
  ctx.moveTo(left + 5, horizonY - 12);
  ctx.lineTo(right - 5, horizonY - 12);
  ctx.stroke();

  ctx.fillStyle = frameColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(left, topY, standW, 43, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = headerColor;
  ctx.fillRect(left + 3, topY + 3, standW - 6, 10);

  const cardW = 19;
  const cardH = 22;
  const cardY = topY + 17;
  const drawCard = (cx: number, scoreVal: number, isServing: boolean) => {
    ctx.fillStyle = cardColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(cx, cardY, cardW, cardH, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(58, 42, 42, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + 1, cardY + cardH * 0.5);
    ctx.lineTo(cx + cardW - 1, cardY + cardH * 0.5);
    ctx.stroke();

    if (isServing) {
      ctx.fillStyle = '#E0483B';
      ctx.fillRect(cx + 2, cardY + 2, 3, 3);
    }

    ctx.fillStyle = textColor;
    ctx.font = 'bold 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, Math.min(99, scoreVal))), cx + cardW * 0.5, cardY + cardH * 0.54);
  };

  drawCard(left + 5, board.leftScore, board.servingTeam === 'left');
  drawCard(right - 5 - cardW, board.rightScore, board.servingTeam === 'right');

  const setW = 10;
  ctx.fillStyle = '#F6C945';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.fillRect(x - setW * 0.5, cardY + 4, setW, 13);
  ctx.strokeRect(x - setW * 0.5, cardY + 4, setW, 13);
  ctx.fillStyle = '#262C36';
  ctx.font = 'bold 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${board.leftSets}-${board.rightSets}`, x, cardY + 11);

  ctx.restore();
}

export function drawElevatedDigitalBoard25d(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE,
  accentColor: string = '#FF5C8D',
  bgColor: string = '#151B2E',
  label: string = 'ARENA'
): void {
  const left = cx - w * 0.5;
  const top = cy - h * 0.5;
  const totalSec = Math.max(0, Math.floor(board.elapsedSec || 0));
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');

  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(left + 3, top + 3, w - 6, h - 6);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 8.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, top + 11);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(`${mm}:${ss}`, cx, top + 24);

  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = board.servingTeam === 'left' ? '#FFE885' : '#FFFFFF';
  ctx.fillText(String(Math.max(0, Math.min(99, board.leftScore))), cx - w * 0.25, cy + 9);

  ctx.fillStyle = board.servingTeam === 'right' ? '#FFE885' : '#FFFFFF';
  ctx.fillText(String(Math.max(0, Math.min(99, board.rightScore))), cx + w * 0.25, cy + 9);

  ctx.fillStyle = '#D0DCF2';
  ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`S ${board.leftSets}-${board.rightSets}`, cx, top + h - 10);

  ctx.restore();
}
