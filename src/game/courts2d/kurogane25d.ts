import {
  DEFAULT_MATCH_BOARD_STATE,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  drawElevatedDigitalBoard25d,
  isLegacyBakedCrowdSuppressed,
  paintBalconyRailing,
  paintSoftGlow,
  paintTrafficCone,
} from './shared25d';

// Procedural 2.5D classical/imperial indoor arena renderer for 'kurogane'.
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, finite geometry.

interface ArenaSpectator {
  x: number;
  y: number;
  scale: number;
  coatColor: string;
  shirtColor: string;
  hairColor: string;
  raisedArm: boolean;
  scarfColor: string | null;
  litWeight: number;
}

interface DustMote {
  nx: number;
  ny: number;
  radius: number;
  phase: number;
  speed: number;
}

const ARENA_SPECTATORS: readonly ArenaSpectator[] = (() => {
  const coats = ['#27344A', '#344058', '#1F2A3E', '#483846', '#2D3C4E', '#3D485E', '#52343A'];
  const shirts = ['#7D8EA8', '#C8CDD8', '#526582', '#9C8C7E', '#A85258', '#607B9C', '#D6C8B4'];
  const hairs = ['#1A1D26', '#2E2622', '#3B2C24', '#1F2430', '#4A382C', '#241E28'];
  const list: ArenaSpectator[] = [];

  // Left angled wing spectators
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = 14 + t * 158;
    const y = 296 + t * 24 + (i % 2) * 14;
    list.push({
      x,
      y,
      scale: 0.88 + (1 - t) * 0.14,
      coatColor: coats[i % coats.length],
      shirtColor: shirts[(i * 3) % shirts.length],
      hairColor: hairs[(i * 2) % hairs.length],
      raisedArm: i === 2 || i === 7,
      scarfColor: null,
      litWeight: 0,
    });
  }

  // Upper back-left section (x = 220..484)
  for (let row = 0; row < 2; row++) {
    const cols = row === 0 ? 11 : 10;
    for (let c = 0; c < cols; c++) {
      const idx = row * 13 + c;
      const x = 224 + c * 24 + row * 10;
      const y = 304 + row * 19;
      list.push({
        x,
        y,
        scale: row === 0 ? 0.78 : 0.84,
        coatColor: coats[(idx + 1) % coats.length],
        shirtColor: shirts[(idx + 4) % shirts.length],
        hairColor: hairs[(idx + 2) % hairs.length],
        raisedArm: row === 0 && c === 3,
        scarfColor: null,
        litWeight: 0,
      });
    }
  }

  // Center spotlight section (x = 548..732)
  for (let row = 0; row < 2; row++) {
    const cols = row === 0 ? 8 : 7;
    for (let c = 0; c < cols; c++) {
      const idx = row * 9 + c + 31;
      const x = 552 + c * 25 + row * 11;
      const y = 304 + row * 19;
      const distNorm = Math.min(1, Math.abs(x - 640) / 110);
      list.push({
        x,
        y,
        scale: row === 0 ? 0.78 : 0.84,
        coatColor: coats[idx % coats.length],
        shirtColor: shirts[(idx + 2) % shirts.length],
        hairColor: hairs[(idx + 1) % hairs.length],
        raisedArm: row === 1 && c === 5,
        scarfColor: row === 1 && (c === 5 || c === 6) ? '#B5303C' : null,
        litWeight: Math.max(0, 1 - distNorm * distNorm),
      });
    }
  }

  // Upper back-right section (x = 796..1060)
  for (let row = 0; row < 2; row++) {
    const cols = row === 0 ? 11 : 10;
    for (let c = 0; c < cols; c++) {
      const idx = row * 11 + c + 53;
      const x = 800 + c * 24 + row * 10;
      const y = 304 + row * 19;
      list.push({
        x,
        y,
        scale: row === 0 ? 0.78 : 0.84,
        coatColor: coats[(idx + 2) % coats.length],
        shirtColor: shirts[(idx + 1) % shirts.length],
        hairColor: hairs[(idx + 3) % hairs.length],
        raisedArm: row === 0 && c === 8,
        scarfColor: row === 0 && c === 4 ? '#C43844' : null,
        litWeight: 0,
      });
    }
  }

  // Right angled wing spectators
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = 1108 + t * 158;
    const y = 320 - t * 24 + (i % 2) * 14;
    list.push({
      x,
      y,
      scale: 0.88 + t * 0.14,
      coatColor: coats[(i + 3) % coats.length],
      shirtColor: shirts[(i * 2 + 1) % shirts.length],
      hairColor: hairs[(i + 4) % hairs.length],
      raisedArm: i === 1 || i === 6,
      scarfColor: null,
      litWeight: 0,
    });
  }

  return list;
})();

const SPOTLIGHT_MOTES: readonly DustMote[] = (() => {
  const list: DustMote[] = [];
  for (let i = 0; i < 24; i++) {
    const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.618) * 24634.6345;
    const f1 = s1 - Math.floor(s1);
    const f2 = s2 - Math.floor(s2);
    list.push({
      nx: (f1 - 0.5) * 1.75,
      ny: f2,
      radius: 1.0 + (i % 3) * 0.55,
      phase: i * 0.87,
      speed: 0.14 + (i % 4) * 0.045,
    });
  }
  return list;
})();

function paintImperialBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  skewTopY: number = 0,
  withCrest: boolean = true
): void {
  const halfW = w * 0.5;
  const tipH = Math.min(34, w * 0.58);
  const bodyBottomY = topY + h - tipH;
  const tipY = topY + h;
  const leftTopY = topY - skewTopY;
  const rightTopY = topY + skewTopY;

  ctx.save();

  // Drop shadow behind banner
  ctx.fillStyle = 'rgba(6, 10, 18, 0.42)';
  ctx.beginPath();
  ctx.moveTo(cx - halfW + 5, leftTopY + 4);
  ctx.lineTo(cx + halfW + 5, rightTopY + 4);
  ctx.lineTo(cx + halfW + 5, bodyBottomY + 5);
  ctx.lineTo(cx + 5, tipY + 6);
  ctx.lineTo(cx - halfW + 5, bodyBottomY + 5);
  ctx.closePath();
  ctx.fill();

  // Crimson velvet body gradient
  const grad = ctx.createLinearGradient(cx - halfW, topY, cx + halfW, topY);
  grad.addColorStop(0, '#5A101B');
  grad.addColorStop(0.22, '#8F1E2D');
  grad.addColorStop(0.5, '#A62434');
  grad.addColorStop(0.78, '#871A28');
  grad.addColorStop(1, '#520D17');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, leftTopY);
  ctx.lineTo(cx + halfW, rightTopY);
  ctx.lineTo(cx + halfW, bodyBottomY);
  ctx.lineTo(cx, tipY);
  ctx.lineTo(cx - halfW, bodyBottomY);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical velvet fold shading
  ctx.fillStyle = 'rgba(255, 190, 170, 0.08)';
  ctx.fillRect(cx - halfW * 0.42, topY + 6, halfW * 0.24, h - tipH - 10);
  ctx.fillStyle = 'rgba(20, 4, 8, 0.16)';
  ctx.fillRect(cx + halfW * 0.18, topY + 6, halfW * 0.22, h - tipH - 10);

  // Outer dark outline
  ctx.strokeStyle = '#230A10';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, leftTopY);
  ctx.lineTo(cx + halfW, rightTopY);
  ctx.lineTo(cx + halfW, bodyBottomY);
  ctx.lineTo(cx, tipY);
  ctx.lineTo(cx - halfW, bodyBottomY);
  ctx.closePath();
  ctx.stroke();

  // Inner double gold trim border
  const inset = Math.max(4, w * 0.11);
  ctx.strokeStyle = '#DFB15A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfW + inset, leftTopY + 5);
  ctx.lineTo(cx - halfW + inset, bodyBottomY - 3);
  ctx.lineTo(cx, tipY - inset * 1.25);
  ctx.lineTo(cx + halfW - inset, bodyBottomY - 3);
  ctx.lineTo(cx + halfW - inset, rightTopY + 5);
  ctx.stroke();

  // Subtle inner hairline gold accent
  ctx.strokeStyle = 'rgba(252, 226, 152, 0.55)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - halfW + inset + 3, leftTopY + 8);
  ctx.lineTo(cx - halfW + inset + 3, bodyBottomY - 5);
  ctx.lineTo(cx, tipY - inset * 1.25 - 4);
  ctx.lineTo(cx + halfW - inset - 3, bodyBottomY - 5);
  ctx.lineTo(cx + halfW - inset - 3, rightTopY + 8);
  ctx.stroke();

  // Bottom chevron corner filigree dots
  ctx.fillStyle = '#F2CA74';
  ctx.beginPath();
  ctx.arc(cx, tipY - inset * 1.25 - 7, 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (withCrest) {
    // Ornate imperial gold diamond crest in banner center
    const crestY = topY + h * 0.54;
    const rx = w * 0.25;
    const ry = Math.min(34, h * 0.16);

    // Outer gold diamond filigree
    ctx.strokeStyle = '#E6BA62';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx, crestY - ry);
    ctx.quadraticCurveTo(cx + rx * 0.55, crestY - ry * 0.45, cx + rx, crestY);
    ctx.quadraticCurveTo(cx + rx * 0.55, crestY + ry * 0.45, cx, crestY + ry);
    ctx.quadraticCurveTo(cx - rx * 0.55, crestY + ry * 0.45, cx - rx, crestY);
    ctx.quadraticCurveTo(cx - rx * 0.55, crestY - ry * 0.45, cx, crestY - ry);
    ctx.closePath();
    ctx.stroke();

    // Inner glowing gold core diamond
    ctx.fillStyle = '#E8BE68';
    ctx.beginPath();
    ctx.moveTo(cx, crestY - ry * 0.52);
    ctx.lineTo(cx + rx * 0.46, crestY);
    ctx.lineTo(cx, crestY + ry * 0.52);
    ctx.lineTo(cx - rx * 0.46, crestY);
    ctx.closePath();
    ctx.fill();

    // Inner crimson jewel cutout
    ctx.fillStyle = '#8C1B29';
    ctx.beginPath();
    ctx.moveTo(cx, crestY - ry * 0.24);
    ctx.lineTo(cx + rx * 0.22, crestY);
    ctx.lineTo(cx, crestY + ry * 0.24);
    ctx.lineTo(cx - rx * 0.22, crestY);
    ctx.closePath();
    ctx.fill();

    // Top & bottom imperial fleur-de-lis finials
    ctx.fillStyle = '#F3CE7C';
    ctx.beginPath();
    ctx.moveTo(cx, crestY - ry * 1.38);
    ctx.lineTo(cx + rx * 0.26, crestY - ry * 0.96);
    ctx.lineTo(cx, crestY - ry * 1.08);
    ctx.lineTo(cx - rx * 0.26, crestY - ry * 0.96);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, crestY + ry * 1.38);
    ctx.lineTo(cx + rx * 0.26, crestY + ry * 0.96);
    ctx.lineTo(cx, crestY + ry * 1.08);
    ctx.lineTo(cx - rx * 0.26, crestY + ry * 0.96);
    ctx.closePath();
    ctx.fill();

    // Left & right wing flourishes
    ctx.strokeStyle = '#DFB15A';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.95, crestY);
    ctx.quadraticCurveTo(cx - rx * 1.25, crestY - ry * 0.25, cx - rx * 0.82, crestY - ry * 0.42);
    ctx.moveTo(cx + rx * 0.95, crestY);
    ctx.quadraticCurveTo(cx + rx * 1.25, crestY - ry * 0.25, cx + rx * 0.82, crestY - ry * 0.42);
    ctx.stroke();
  }

  // Top hanging gold rod (visible when topY > 0)
  if (topY > -4) {
    ctx.strokeStyle = '#C99C4A';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 3, leftTopY);
    ctx.lineTo(cx + halfW + 3, rightTopY);
    ctx.stroke();
  }

  ctx.restore();
}

function paintGreenExitSign(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  ctx.save();
  paintSoftGlow(ctx, cx, cy, w * 1.65, h * 2.2, 'rgba(62, 232, 146, 0.24)', 'rgba(62, 232, 146, 0)');
  ctx.fillStyle = '#183C2E';
  ctx.strokeStyle = '#0D181A';
  ctx.lineWidth = 1.2;
  ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
  ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h);

  ctx.fillStyle = '#4CE89A';
  ctx.fillRect(cx - w * 0.5 + 2, cy - h * 0.5 + 2, w - 4, h - 4);
  ctx.fillStyle = '#E6FFF1';
  ctx.fillRect(cx - 2.5, cy - h * 0.25, 5, h * 0.5);
  ctx.restore();
}

function paintWallSconce(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number = 1): void {
  ctx.save();
  paintSoftGlow(ctx, cx, cy, 38 * scale, 42 * scale, 'rgba(255, 206, 122, 0.34)', 'rgba(255, 184, 88, 0)');
  paintSoftGlow(ctx, cx, cy, 18 * scale, 20 * scale, 'rgba(255, 240, 194, 0.48)', 'rgba(255, 210, 130, 0)');

  const w = 13 * scale;
  const h = 15 * scale;
  ctx.fillStyle = '#2B2F3C';
  ctx.strokeStyle = '#111622';
  ctx.lineWidth = 1.3;
  ctx.fillRect(cx - w * 0.5 - 1.5, cy - h * 0.5 - 2, w + 3, h + 4);
  ctx.strokeRect(cx - w * 0.5 - 1.5, cy - h * 0.5 - 2, w + 3, h + 4);

  const glassGrad = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.5);
  glassGrad.addColorStop(0, '#FFF8DF');
  glassGrad.addColorStop(0.55, '#FFE29C');
  glassGrad.addColorStop(1, '#E6A84C');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
  ctx.restore();
}

function paintPerspectiveTrusses(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  padTop: number
): void {
  const beamTopY = 78;
  const beamBotY = 108;
  const vpX = W * 0.5;
  const vpY = 340;

  // Ceiling dark corrugated decking ribs
  ctx.strokeStyle = 'rgba(42, 56, 82, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = -padTop + 16; y < beamTopY; y += 22) {
    ctx.moveTo(-padX, y);
    ctx.lineTo(W + padX, y);
  }
  ctx.stroke();

  // Perspective radial box trusses from top overscan to horizontal beam
  const rafterTopXs = [-240, -60, 120, 290, 465, 815, 990, 1160, 1340, 1520];
  for (let i = 0; i < rafterTopXs.length; i++) {
    const topX = rafterTopXs[i];
    const t = (beamTopY - -padTop) / (vpY - -padTop);
    const botX = topX + (vpX - topX) * t;
    const halfTop = 12;
    const halfBot = 6.5;

    ctx.fillStyle = '#1B2436';
    ctx.beginPath();
    ctx.moveTo(topX - halfTop, -padTop);
    ctx.lineTo(topX + halfTop, -padTop);
    ctx.lineTo(botX + halfBot, beamTopY);
    ctx.lineTo(botX - halfBot, beamTopY);
    ctx.closePath();
    ctx.fill();

    // Truss diagonal web bracing inside each perspective girder
    ctx.strokeStyle = '#31405A';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const f0 = s / steps;
      const f1 = (s + 1) / steps;
      const y0 = -padTop + (beamTopY + padTop) * f0;
      const y1 = -padTop + (beamTopY + padTop) * f1;
      const x0 = topX + (botX - topX) * f0;
      const x1 = topX + (botX - topX) * f1;
      const hw0 = halfTop + (halfBot - halfTop) * f0;
      const hw1 = halfTop + (halfBot - halfTop) * f1;
      ctx.moveTo(x0 - hw0, y0);
      ctx.lineTo(x1 + hw1, y1);
      ctx.moveTo(x0 + hw0, y0);
      ctx.lineTo(x1 - hw1, y1);
    }
    ctx.stroke();

    // Girder steel flanges
    ctx.strokeStyle = '#0D121E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(topX - halfTop, -padTop);
    ctx.lineTo(botX - halfBot, beamTopY);
    ctx.moveTo(topX + halfTop, -padTop);
    ctx.lineTo(botX + halfBot, beamTopY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(116, 142, 184, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(topX + halfTop - 1.5, -padTop);
    ctx.lineTo(botX + halfBot - 1.5, beamTopY);
    ctx.stroke();
  }

  // Horizontal upper steel purlin
  ctx.fillStyle = '#172030';
  ctx.fillRect(-padX, 24, W + padX * 2, 10);
  ctx.strokeStyle = '#0B101A';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-padX, 24, W + padX * 2, 10);

  // Main horizontal cross-braced steel truss (y = 78..108)
  const trussGrad = ctx.createLinearGradient(0, beamTopY, 0, beamBotY);
  trussGrad.addColorStop(0, '#232F45');
  trussGrad.addColorStop(0.5, '#182132');
  trussGrad.addColorStop(1, '#121926');
  ctx.fillStyle = trussGrad;
  ctx.fillRect(-padX, beamTopY, W + padX * 2, beamBotY - beamTopY);

  // X cross-bracing along main truss
  const cellW = 36;
  ctx.strokeStyle = '#384866';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = -padX; x < W + padX; x += cellW) {
    ctx.moveTo(x, beamTopY + 3);
    ctx.lineTo(x + cellW, beamBotY - 3);
    ctx.moveTo(x + cellW, beamTopY + 3);
    ctx.lineTo(x, beamBotY - 3);
    ctx.moveTo(x, beamTopY + 3);
    ctx.lineTo(x, beamBotY - 3);
  }
  ctx.stroke();

  // Top & bottom steel chords
  ctx.fillStyle = '#2B3850';
  ctx.fillRect(-padX, beamTopY, W + padX * 2, 4.5);
  ctx.fillRect(-padX, beamBotY - 4.5, W + padX * 2, 4.5);
  ctx.fillStyle = 'rgba(138, 166, 208, 0.34)';
  ctx.fillRect(-padX, beamTopY, W + padX * 2, 1.4);
  ctx.strokeStyle = '#0C111C';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, beamTopY);
  ctx.lineTo(W + padX, beamTopY);
  ctx.moveTo(-padX, beamBotY);
  ctx.lineTo(W + padX, beamBotY);
  ctx.stroke();

  // Scoreboard suspension rods (behind twin elevated boards at x = 438 and x = 842)
  const boardCenters = [438, 842];
  for (let b = 0; b < boardCenters.length; b++) {
    const bx = boardCenters[b];
    ctx.strokeStyle = '#0E1420';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(bx - 40, beamBotY);
    ctx.lineTo(bx - 40, 174);
    ctx.moveTo(bx + 40, beamBotY);
    ctx.lineTo(bx + 40, 174);
    ctx.stroke();

    ctx.strokeStyle = '#42526E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx - 40, beamBotY);
    ctx.lineTo(bx - 40, 174);
    ctx.moveTo(bx + 40, beamBotY);
    ctx.lineTo(bx + 40, 174);
    ctx.stroke();
  }
}

function paintClassicalColonnade(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number
): void {
  const wallTopY = 108;
  const wallBotY = 296;

  // Base dark classical stone wall
  const wallGrad = ctx.createLinearGradient(0, wallTopY, 0, wallBotY);
  wallGrad.addColorStop(0, '#1A2334');
  wallGrad.addColorStop(0.55, '#253247');
  wallGrad.addColorStop(1, '#1B2536');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-padX, wallTopY, W + padX * 2, wallBotY - wallTopY);

  // Subtle horizontal stone ashlar courses
  ctx.strokeStyle = 'rgba(12, 18, 28, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 136; y < wallBotY; y += 26) {
    ctx.moveTo(-padX, y);
    ctx.lineTo(W + padX, y);
  }
  ctx.stroke();

  // Upper stone cornice frieze
  ctx.fillStyle = '#2C3A52';
  ctx.fillRect(-padX, wallTopY, W + padX * 2, 18);
  ctx.fillStyle = '#3C4D6B';
  ctx.fillRect(-padX, wallTopY + 14, W + padX * 2, 3);
  ctx.strokeStyle = '#111724';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, wallTopY + 18);
  ctx.lineTo(W + padX, wallTopY + 18);
  ctx.stroke();

  // 5 back-wall classical semicircular arches
  const archCenters = [280, 460, 640, 820, 1000];
  const archRadius = 60;
  const springY = 204;

  for (let i = 0; i < archCenters.length; i++) {
    const cx = archCenters[i];
    const isCenter = i === 2;

    // Deep recessed arch interior
    const recessGrad = ctx.createLinearGradient(cx, springY - archRadius, cx, wallBotY);
    recessGrad.addColorStop(0, isCenter ? '#172030' : '#0E1420');
    recessGrad.addColorStop(1, isCenter ? '#222E42' : '#141D2E');
    ctx.fillStyle = recessGrad;
    ctx.beginPath();
    ctx.moveTo(cx - archRadius, wallBotY);
    ctx.lineTo(cx - archRadius, springY);
    ctx.arc(cx, springY, archRadius, Math.PI, 0, false);
    ctx.lineTo(cx + archRadius, wallBotY);
    ctx.closePath();
    ctx.fill();

    // Recessed double-door silhouette inside concourse arch
    const doorW = 54;
    const doorH = 56;
    ctx.fillStyle = '#141C2B';
    ctx.strokeStyle = '#0B1019';
    ctx.lineWidth = 1.3;
    ctx.fillRect(cx - doorW * 0.5, wallBotY - doorH, doorW, doorH);
    ctx.strokeRect(cx - doorW * 0.5, wallBotY - doorH, doorW, doorH);
    ctx.beginPath();
    ctx.moveTo(cx, wallBotY - doorH);
    ctx.lineTo(cx, wallBotY);
    ctx.stroke();

    // Double-ringed classical stone archivolt molding
    ctx.strokeStyle = '#384763';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(cx, springY, archRadius + 3.5, Math.PI, 0, false);
    ctx.stroke();

    ctx.strokeStyle = '#111824';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - archRadius, wallBotY);
    ctx.lineTo(cx - archRadius, springY);
    ctx.arc(cx, springY, archRadius, Math.PI, 0, false);
    ctx.lineTo(cx + archRadius, wallBotY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, springY, archRadius + 7, Math.PI, 0, false);
    ctx.stroke();

    // Green glowing EXIT signs inside outer-left, center, and outer-right arches
    if (i === 0 || i === 2 || i === 4) {
      paintGreenExitSign(ctx, cx, wallBotY - doorH - 11, 20, 8);
    }
  }

  // Side-wing perspective colonnade arches (left & right)
  const drawSideArch = (x1: number, x2: number, topLeftY: number, topRightY: number) => {
    const midX = (x1 + x2) * 0.5;
    const midTopY = (topLeftY + topRightY) * 0.5;
    ctx.fillStyle = '#0D131F';
    ctx.beginPath();
    ctx.moveTo(x1, wallBotY);
    ctx.lineTo(x1, topLeftY + 34);
    ctx.quadraticCurveTo(midX, midTopY - 24, x2, topRightY + 34);
    ctx.lineTo(x2, wallBotY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#34435C';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, topLeftY + 34);
    ctx.quadraticCurveTo(midX, midTopY - 24, x2, topRightY + 34);
    ctx.stroke();

    ctx.strokeStyle = '#101622';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, wallBotY);
    ctx.lineTo(x1, topLeftY + 34);
    ctx.quadraticCurveTo(midX, midTopY - 24, x2, topRightY + 34);
    ctx.lineTo(x2, wallBotY);
    ctx.stroke();
  };

  drawSideArch(-16, 76, 134, 152);
  drawSideArch(114, 174, 156, 168);
  drawSideArch(1106, 1166, 168, 156);
  drawSideArch(1204, 1296, 152, 134);

  // Classical stone pilasters with capitals between arches
  const pilasterXs = [190, 370, 550, 730, 910, 1090];
  for (let i = 0; i < pilasterXs.length; i++) {
    const px = pilasterXs[i];
    const pw = 34;

    const pilGrad = ctx.createLinearGradient(px - pw * 0.5, 0, px + pw * 0.5, 0);
    pilGrad.addColorStop(0, '#1D273A');
    pilGrad.addColorStop(0.45, '#32415A');
    pilGrad.addColorStop(1, '#1B2434');
    ctx.fillStyle = pilGrad;
    ctx.fillRect(px - pw * 0.5, wallTopY + 18, pw, wallBotY - wallTopY - 18);

    // Capital molding
    ctx.fillStyle = '#3A4B68';
    ctx.fillRect(px - pw * 0.5 - 4, wallTopY + 18, pw + 8, 10);
    ctx.strokeStyle = '#111724';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px - pw * 0.5, wallTopY + 18, pw, wallBotY - wallTopY - 18);
    ctx.strokeRect(px - pw * 0.5 - 4, wallTopY + 18, pw + 8, 10);
  }

  // Warm glowing square wall sconces on pilasters & side wings
  paintWallSconce(ctx, 96, 202, 0.96);
  paintWallSconce(ctx, 370, 224, 0.9);
  paintWallSconce(ctx, 550, 224, 0.94);
  paintWallSconce(ctx, 730, 224, 0.94);
  paintWallSconce(ctx, 910, 224, 0.9);
  paintWallSconce(ctx, 1184, 202, 0.96);
}

function paintUpperBleachersAndCrowd(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number
): void {
  const topY = 278;
  const deckY = 356;

  // Back concrete bleacher stepped tiers
  const rows = 5;
  const rowH = (deckY - topY) / rows;
  for (let r = 0; r < rows; r++) {
    const ry = topY + r * rowH;
    ctx.fillStyle = r % 2 === 0 ? '#222C3E' : '#1C2536';
    ctx.fillRect(-padX, ry, W + padX * 2, rowH + 1);
    ctx.fillStyle = '#33415A';
    ctx.fillRect(-padX, ry, W + padX * 2, 2.2);
    ctx.strokeStyle = '#121824';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-padX, ry);
    ctx.lineTo(W + padX, ry);
    ctx.stroke();
  }

  // Angled side-wing bleacher wedges (left & right)
  const paintSideWingSteps = (isLeft: boolean) => {
    ctx.save();
    for (let r = 0; r < 4; r++) {
      const yOuter = 270 + r * 17;
      const yInner = 294 + r * 15;
      const xOuter = isLeft ? -padX : W + padX;
      const xInner = isLeft ? 190 : W - 190;
      ctx.fillStyle = r % 2 === 0 ? '#253145' : '#1E283A';
      ctx.beginPath();
      ctx.moveTo(xOuter, yOuter);
      ctx.lineTo(xInner, yInner);
      ctx.lineTo(xInner, yInner + 16);
      ctx.lineTo(xOuter, yOuter + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#121824';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  };
  paintSideWingSteps(true);
  paintSideWingSteps(false);

  // Concrete stairways dividing back bleacher sections
  const stairXs = [516, 764];
  for (let s = 0; s < stairXs.length; s++) {
    const sx = stairXs[s];
    const sw = 38;
    ctx.fillStyle = '#2B364B';
    ctx.fillRect(sx - sw * 0.5, topY, sw, deckY - topY);
    for (let step = 0; step < 8; step++) {
      const sy = topY + step * ((deckY - topY) / 8);
      ctx.fillStyle = '#3D4C66';
      ctx.fillRect(sx - sw * 0.5 + 2, sy, sw - 4, 2);
      ctx.strokeStyle = '#141B28';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.5, sy);
      ctx.lineTo(sx + sw * 0.5, sy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#111724';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx - sw * 0.5, topY, sw, deckY - topY);
  }

  // Back-row balcony safety railing behind spectators
  paintBalconyRailing(ctx, 190, W - 190, 264, 286, '#394761', '#607396', 14);

  // Warm ambient spotlight wash across center spectators
  paintSoftGlow(ctx, W * 0.5, 316, 130, 56, 'rgba(255, 224, 158, 0.22)', 'rgba(255, 224, 158, 0)');

  // Stylized anime spectators in upper tier
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < ARENA_SPECTATORS.length; i++) {
    const sp = ARENA_SPECTATORS[i];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(sp.scale, sp.scale);

    // Torso / jacket
    ctx.fillStyle = sp.coatColor;
    ctx.strokeStyle = '#121722';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-7.5, -2, 15, 20, 4);
    ctx.fill();
    ctx.stroke();

    // Inner shirt V
    ctx.fillStyle = sp.shirtColor;
    ctx.beginPath();
    ctx.moveTo(-3.5, -1);
    ctx.lineTo(3.5, -1);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();

    // Optional raised cheering arm
    if (sp.raisedArm) {
      ctx.strokeStyle = sp.coatColor;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, 2);
      ctx.lineTo(10, -13);
      ctx.stroke();
      ctx.fillStyle = '#E6C2A8';
      ctx.beginPath();
      ctx.arc(10, -14.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional cheering scarf
    if (sp.scarfColor) {
      ctx.fillStyle = sp.scarfColor;
      ctx.strokeStyle = '#1A1116';
      ctx.lineWidth = 1;
      ctx.fillRect(-10, -9, 20, 6);
      ctx.strokeRect(-10, -9, 20, 6);
    }

    // Head
    ctx.fillStyle = sp.litWeight > 0.25 ? '#F0D0B6' : '#C9AB98';
    ctx.strokeStyle = '#141924';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -8.5, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap
    ctx.fillStyle = sp.hairColor;
    ctx.beginPath();
    ctx.arc(0, -9.8, 5.6, Math.PI * 0.92, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill();

    // Warm spotlight rim highlight for center-section audience
    if (sp.litWeight > 0.1) {
      ctx.fillStyle = `rgba(255, 232, 182, ${(sp.litWeight * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, -8.5, 5.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    }
  }

  // Front balcony railing (straight center + angled perspective wings)
  paintBalconyRailing(ctx, 190, W - 190, 336, 360, '#3D4C66', '#6D82A8', 13);

  const paintAngledRail = (x1: number, y1: number, x2: number, y2: number) => {
    const h = 24;
    ctx.save();
    ctx.strokeStyle = '#3D4C66';
    ctx.lineWidth = 1.5;
    const bars = 14;
    ctx.beginPath();
    for (let i = 0; i <= bars; i++) {
      const f = i / bars;
      const bx = x1 + (x2 - x1) * f;
      const by = y1 + (y2 - y1) * f;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by + h);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4B5C7A';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#758CB3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 1);
    ctx.lineTo(x2, y2 - 1);
    ctx.stroke();
    ctx.restore();
  };

  paintAngledRail(-padX, 318, 190, 336);
  paintAngledRail(W - 190, 336, W + padX, 318);

  // Thick dark concrete balcony fascia beam (y = 358..384)
  const fasciaGrad = ctx.createLinearGradient(0, 358, 0, 384);
  fasciaGrad.addColorStop(0, '#3E4C66');
  fasciaGrad.addColorStop(0.28, '#2C384E');
  fasciaGrad.addColorStop(1, '#1A2334');
  ctx.fillStyle = fasciaGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 342);
  ctx.lineTo(190, 358);
  ctx.lineTo(W - 190, 358);
  ctx.lineTo(W + padX, 342);
  ctx.lineTo(W + padX, 372);
  ctx.lineTo(W - 190, 384);
  ctx.lineTo(190, 384);
  ctx.lineTo(-padX, 372);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0F1521';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function paintLowerArenaAndWings(
  ctx: CanvasRenderingContext2D,
  W: number,
  horizonY: number,
  padX: number
): void {
  const topY = 384;
  const backLeftX = 248;
  const backRightX = W - 248;

  // Back lower tier recessed bleachers (x = 248..1032, y = 384..horizonY)
  ctx.fillStyle = '#182131';
  ctx.fillRect(backLeftX, topY, backRightX - backLeftX, horizonY - topY);

  const lowerRows = 6;
  const rowH = (horizonY - topY) / lowerRows;
  for (let r = 0; r < lowerRows; r++) {
    const ry = topY + r * rowH;
    ctx.fillStyle = r % 2 === 0 ? '#212C40' : '#1A2334';
    ctx.fillRect(backLeftX, ry, backRightX - backLeftX, rowH);
    ctx.fillStyle = '#31405A';
    ctx.fillRect(backLeftX, ry, backRightX - backLeftX, 1.8);
  }

  // 4 lower-tier concrete stairways
  const lowerStairs = [302, 500, 780, 978];
  for (let i = 0; i < lowerStairs.length; i++) {
    const sx = lowerStairs[i];
    const sw = 32;
    ctx.fillStyle = '#2A364C';
    ctx.fillRect(sx - sw * 0.5, topY, sw, horizonY - topY);
    for (let st = 0; st < 7; st++) {
      const sy = topY + st * ((horizonY - topY) / 7);
      ctx.fillStyle = '#3E4E6B';
      ctx.fillRect(sx - sw * 0.5 + 2, sy, sw - 4, 2);
    }
    ctx.strokeStyle = '#111724';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - sw * 0.5, topY, sw, horizonY - topY);
  }

  // Center recessed arena tunnel entrance behind the net
  const tunW = 78;
  ctx.fillStyle = '#0F1522';
  ctx.fillRect(W * 0.5 - tunW * 0.5, topY + 6, tunW, horizonY - topY - 6);
  ctx.strokeStyle = '#34435E';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(W * 0.5 - tunW * 0.5, topY + 6, tunW, horizonY - topY - 6);

  // Under-balcony drop shadow
  const underGrad = ctx.createLinearGradient(0, topY, 0, topY + 22);
  underGrad.addColorStop(0, 'rgba(6, 10, 18, 0.52)');
  underGrad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = underGrad;
  ctx.fillRect(backLeftX, topY, backRightX - backLeftX, 22);

  // Side-wing lower paneled walls in 1-point perspective
  const paintSideWall = (isLeft: boolean) => {
    const xOuter = isLeft ? -padX : W + padX;
    const xInner = isLeft ? backLeftX : backRightX;
    const topOuterY = 372;
    const topInnerY = topY;
    const botOuterY = horizonY + 68;
    const botInnerY = horizonY;

    const grad = ctx.createLinearGradient(xOuter, 0, xInner, 0);
    grad.addColorStop(0, '#27344A');
    grad.addColorStop(0.55, '#1F2B3F');
    grad.addColorStop(1, '#162030');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xOuter, topOuterY);
    ctx.lineTo(xInner, topInnerY);
    ctx.lineTo(xInner, botInnerY);
    ctx.lineTo(xOuter, botOuterY);
    ctx.closePath();
    ctx.fill();

    // Recessed architectural wall panel seams
    ctx.strokeStyle = 'rgba(11, 16, 26, 0.55)';
    ctx.lineWidth = 1.4;
    for (let p = 1; p <= 4; p++) {
      const f = p / 5;
      const px = xOuter + (xInner - xOuter) * f;
      const pyTop = topOuterY + (topInnerY - topOuterY) * f;
      const pyBot = botOuterY + (botInnerY - botOuterY) * f;
      ctx.beginPath();
      ctx.moveTo(px, pyTop);
      ctx.lineTo(px, pyBot);
      ctx.stroke();
    }

    // Wall baseboard molding
    ctx.strokeStyle = '#0D131E';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(xOuter, botOuterY);
    ctx.lineTo(xInner, botInnerY);
    ctx.stroke();

    // Metal double exit door
    const d0 = 0.42;
    const d1 = 0.64;
    const dx0 = xOuter + (xInner - xOuter) * d0;
    const dx1 = xOuter + (xInner - xOuter) * d1;
    const db0 = botOuterY + (botInnerY - botOuterY) * d0;
    const db1 = botOuterY + (botInnerY - botOuterY) * d1;
    const dt0 = db0 - 94;
    const dt1 = db1 - 84;
    const dMidX = (dx0 + dx1) * 0.5;
    const dMidT = (dt0 + dt1) * 0.5;
    const dMidB = (db0 + db1) * 0.5;

    ctx.fillStyle = '#3B485E';
    ctx.strokeStyle = '#121824';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(dx0, dt0);
    ctx.lineTo(dx1, dt1);
    ctx.lineTo(dx1, db1);
    ctx.lineTo(dx0, db0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center door seam & handles
    ctx.beginPath();
    ctx.moveTo(dMidX, dMidT);
    ctx.lineTo(dMidX, dMidB);
    ctx.stroke();

    ctx.fillStyle = '#6C7D99';
    ctx.fillRect(dMidX - 6, dMidB - 46, 3, 12);
    ctx.fillRect(dMidX + 3, dMidB - 46, 3, 12);

    // Glowing green EXIT sign above metal door
    paintGreenExitSign(ctx, dMidX, dMidT - 11, 22, 9);

    // Small fire-alarm / utility box beside door
    const boxF = 0.72;
    const bx = xOuter + (xInner - xOuter) * boxF;
    const by = botOuterY + (botInnerY - botOuterY) * boxF - 46;
    ctx.fillStyle = '#334054';
    ctx.strokeStyle = '#121824';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx - 6, by, 12, 18);
    ctx.strokeRect(bx - 6, by, 12, 18);
  };

  paintSideWall(true);
  paintSideWall(false);
}

function paintStanchionsAndCones(
  ctx: CanvasRenderingContext2D,
  W: number,
  horizonY: number
): void {
  const paintStanchionWing = (posts: ReadonlyArray<{ x: number; y: number; h: number }>) => {
    ctx.save();
    // Velvet crimson ropes draped between stanchion posts
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i];
      const b = posts[i + 1];
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y - a.h + b.y - b.h) * 0.5 + 11;

      ctx.strokeStyle = '#2B0C10';
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.h + 6);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y - b.h + 6);
      ctx.stroke();

      ctx.strokeStyle = '#B82A36';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.h + 6);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y - b.h + 6);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 168, 168, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - a.h + 5);
      ctx.quadraticCurveTo(midX, midY - 1, b.x, b.y - b.h + 5);
      ctx.stroke();
    }

    // Chrome stanchion posts & weighted circular bases
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i];
      ctx.fillStyle = 'rgba(8, 12, 20, 0.36)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 11, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#56647B';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 9.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7E8FA8';
      ctx.fillRect(p.x - 2.2, p.y - p.h, 4.4, p.h);
      ctx.strokeRect(p.x - 2.2, p.y - p.h, 4.4, p.h);

      ctx.fillStyle = '#B6C5DC';
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.h, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  paintStanchionWing([
    { x: -12, y: horizonY + 62, h: 48 },
    { x: 54, y: horizonY + 46, h: 45 },
    { x: 126, y: horizonY + 30, h: 42 },
  ]);
  paintStanchionWing([
    { x: W - 126, y: horizonY + 30, h: 42 },
    { x: W - 54, y: horizonY + 46, h: 45 },
    { x: W + 12, y: horizonY + 62, h: 48 },
  ]);

  // Orange traffic cones on side wings (clear of sidelines() bench areas x=264..386 & 894..1016)
  // Left pair with black/yellow hazard bar
  ctx.save();
  ctx.strokeStyle = '#1A1C22';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(222, horizonY + 2);
  ctx.lineTo(256, horizonY - 8);
  ctx.stroke();
  ctx.strokeStyle = '#EBC246';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(222, horizonY + 2);
  ctx.lineTo(256, horizonY - 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  paintTrafficCone(ctx, 222, horizonY + 14, 1.05);
  paintTrafficCone(ctx, 256, horizonY + 4, 0.9);
  paintTrafficCone(ctx, W - 224, horizonY + 12, 1.02);
}

function paintCentralLampHousing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  padTop: number
): void {
  ctx.save();

  // Pendant suspension rod
  ctx.fillStyle = '#151C2A';
  ctx.strokeStyle = '#0A0E16';
  ctx.lineWidth = 1.4;
  ctx.fillRect(cx - 4, -padTop, 8, 36 + padTop);
  ctx.strokeRect(cx - 4, -padTop, 8, 36 + padTop);

  // Mounting yoke
  ctx.strokeStyle = '#36455E';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, 44, 17, Math.PI, 0, false);
  ctx.stroke();

  // Cylindrical ribbed spotlight housing
  const hoodGrad = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
  hoodGrad.addColorStop(0, '#141B28');
  hoodGrad.addColorStop(0.38, '#34425C');
  hoodGrad.addColorStop(0.7, '#222D40');
  hoodGrad.addColorStop(1, '#101622');
  ctx.fillStyle = hoodGrad;
  ctx.strokeStyle = '#0A0E18';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 15, 34);
  ctx.lineTo(cx + 15, 34);
  ctx.lineTo(cx + 22, 64);
  ctx.lineTo(cx - 22, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright warm-white incandescent lamp lens
  ctx.fillStyle = '#FFFDF2';
  ctx.beginPath();
  ctx.ellipse(cx, 65, 18.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFE49E';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

function paintArenaCourtFloor(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padBottom: number
): void {
  const floorH = H - horizonY + padBottom;

  // Sleek dark slate-blue reflective arena court base
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#223044');
  floorGrad.addColorStop(0.28, '#2D3E56');
  floorGrad.addColorStop(0.68, '#28384E');
  floorGrad.addColorStop(1, '#1A2536');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, floorH);

  // Cool dark vignette on outer left & right floor wings
  const sideGrad = ctx.createLinearGradient(-padX, 0, W + padX, 0);
  sideGrad.addColorStop(0, 'rgba(10, 16, 26, 0.56)');
  sideGrad.addColorStop(0.2, 'rgba(14, 22, 36, 0.22)');
  sideGrad.addColorStop(0.5, 'rgba(20, 32, 50, 0)');
  sideGrad.addColorStop(0.8, 'rgba(14, 22, 36, 0.22)');
  sideGrad.addColorStop(1, 'rgba(10, 16, 26, 0.56)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, floorH);

  // Subtle floor reflection of side crimson banners & polished synthetic surface seams
  paintSoftGlow(ctx, 276, horizonY + 62, 110, 42, 'rgba(142, 30, 46, 0.14)', 'rgba(142, 30, 46, 0)');
  paintSoftGlow(ctx, W - 276, horizonY + 62, 110, 42, 'rgba(142, 30, 46, 0.14)', 'rgba(142, 30, 46, 0)');

  ctx.strokeStyle = 'rgba(166, 194, 232, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    const topX = W * 0.5 + i * 76;
    const botX = W * 0.5 + i * 136;
    ctx.moveTo(topX, horizonY);
    ctx.lineTo(botX, H + padBottom);
  }
  ctx.stroke();

  // Back wall floor contact shadow
  const contactGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 26);
  contactGrad.addColorStop(0, 'rgba(8, 13, 22, 0.52)');
  contactGrad.addColorStop(1, 'rgba(8, 13, 22, 0)');
  ctx.fillStyle = contactGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 26);

  // Crisp bright circular central spotlight pool right under the net
  const poolCx = W * 0.5;
  const poolCy = 556;
  const poolRx = 196;
  const poolRy = 54;

  // Wider subtle bounce aura
  paintSoftGlow(ctx, poolCx, poolCy, 310, 86, 'rgba(180, 206, 240, 0.14)', 'rgba(180, 206, 240, 0)');

  // Crisp spotlight disc with authentic theater-beam falloff
  ctx.save();
  ctx.translate(poolCx, poolCy);
  ctx.scale(1, poolRy / poolRx);
  const spotGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, poolRx);
  spotGrad.addColorStop(0, 'rgba(246, 244, 236, 0.44)');
  spotGrad.addColorStop(0.54, 'rgba(222, 234, 248, 0.34)');
  spotGrad.addColorStop(0.76, 'rgba(196, 214, 236, 0.24)');
  spotGrad.addColorStop(0.88, 'rgba(160, 186, 218, 0.06)');
  spotGrad.addColorStop(1, 'rgba(140, 168, 204, 0)');
  ctx.fillStyle = spotGrad;
  ctx.beginPath();
  ctx.arc(0, 0, poolRx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Regulation perspective court lines aligned with CONFIG.court physics
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(200, 224, 255, 0.14)');
}

export function paintKuroganeFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, H);
  skyGrad.addColorStop(0, '#0A0F1A');
  skyGrad.addColorStop(0.42, '#0F1625');
  skyGrad.addColorStop(1, '#141D2E');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);
}

export function paintKuroganeInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  // 1. Classical dark-stone colonnade arches & warm sconces
  paintClassicalColonnade(ctx, W, padX);

  // 2. Full 1-point perspective steel ceiling trusses & cross-bracing
  paintPerspectiveTrusses(ctx, W, padX, padTop);

  // 3. Upper tier concrete bleachers, stairways, crowd & balcony railings
  paintUpperBleachersAndCrowd(ctx, W, padX);

  // 4. Lower tier bleachers, recessed tunnel & angled side paneled walls with metal doors
  paintLowerArenaAndWings(ctx, W, horizonY, padX);

  // 5. Sleek dark slate-blue reflective arena court floor, central spotlight pool & court lines
  paintArenaCourtFloor(ctx, W, H, floorY, horizonY, padX, padBottom);

  // 6. Red velvet stanchion ropes & orange traffic cones on side wings
  paintStanchionsAndCones(ctx, W, horizonY);

  // 7. 4 Crimson draped cloths hanging over the balcony railing
  paintImperialBanner(ctx, 196, 336, 32, 112, 0, false);
  paintImperialBanner(ctx, 568, 336, 36, 106, 0, false);
  paintImperialBanner(ctx, 712, 336, 36, 106, 0, false);
  paintImperialBanner(ctx, W - 196, 336, 32, 112, 0, false);

  // 8. 6 Tall vertical crimson imperial banners with gold trim & diamond crests
  // (Carefully spaced clear of twin scoreboards at x = 438 and x = 842)
  paintImperialBanner(ctx, 178, 18, 50, 192, -6, true);
  paintImperialBanner(ctx, 276, -padTop, 68, 266 + padTop, 0, true);
  paintImperialBanner(ctx, 348, 108, 40, 122, 0, true);
  paintImperialBanner(ctx, W - 348, 108, 40, 122, 0, true);
  paintImperialBanner(ctx, W - 276, -padTop, 68, 266 + padTop, 0, true);
  paintImperialBanner(ctx, W - 178, 18, 50, 192, 6, true);

  // 9. Single large central overhead spotlight housing
  paintCentralLampHousing(ctx, W * 0.5, padTop);
}

export function paintKuroganeBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  const cx = W * 0.5;
  const lampY = 66;
  const endY = floorY - 22;

  ctx.save();

  // Outer dramatic warm-white/gold volumetric spotlight cone
  const outerGrad = ctx.createLinearGradient(cx, lampY, cx, endY);
  outerGrad.addColorStop(0, 'rgba(255, 246, 212, 0.34)');
  outerGrad.addColorStop(0.28, 'rgba(255, 234, 178, 0.20)');
  outerGrad.addColorStop(0.66, 'rgba(255, 224, 158, 0.09)');
  outerGrad.addColorStop(1, 'rgba(255, 220, 152, 0.015)');

  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 20, lampY);
  ctx.lineTo(cx + 20, lampY);
  ctx.lineTo(cx + 216, endY);
  ctx.lineTo(cx - 216, endY);
  ctx.closePath();
  ctx.fill();

  // Inner concentrated theatrical core cone
  const innerGrad = ctx.createLinearGradient(cx, lampY, cx, endY - 40);
  innerGrad.addColorStop(0, 'rgba(255, 252, 232, 0.38)');
  innerGrad.addColorStop(0.35, 'rgba(255, 238, 188, 0.16)');
  innerGrad.addColorStop(1, 'rgba(255, 226, 162, 0)');

  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 12, lampY);
  ctx.lineTo(cx + 12, lampY);
  ctx.lineTo(cx + 114, endY - 40);
  ctx.lineTo(cx - 114, endY - 40);
  ctx.closePath();
  ctx.fill();

  // Lamp lens radial halo glow
  paintSoftGlow(ctx, cx, lampY + 4, 62, 42, 'rgba(255, 246, 212, 0.42)', 'rgba(255, 226, 156, 0)');

  ctx.restore();
}

export function drawKuroganeLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, cheerTimer) : 0;
  const cx = W * 0.5;
  const cheerBoost = safeCheer > 0 ? Math.min(1, safeCheer * 0.5) * 0.14 : 0;
  const pulse = 0.5 + 0.5 * Math.sin(safeTime * 2.1);

  ctx.save();

  // Subtle overhead spotlight halo pulse
  const haloAlpha = 0.16 + pulse * 0.08 + cheerBoost;
  paintSoftGlow(
    ctx,
    cx,
    66,
    78 + pulse * 14,
    52 + pulse * 8,
    `rgba(255, 246, 206, ${haloAlpha.toFixed(3)})`,
    'rgba(255, 232, 168, 0)'
  );

  // Subtle animated floor spotlight shimmer
  const floorAlpha = 0.06 + pulse * 0.04 + cheerBoost * 0.45;
  paintSoftGlow(
    ctx,
    cx,
    556,
    182,
    48,
    `rgba(255, 248, 224, ${floorAlpha.toFixed(3)})`,
    'rgba(255, 248, 224, 0)'
  );

  // Drifting golden dust motes inside the central spotlight cone
  for (let i = 0; i < SPOTLIGHT_MOTES.length; i++) {
    const m = SPOTLIGHT_MOTES[i];
    const yFrac = (((m.ny - safeTime * m.speed * 0.25) % 1) + 1) % 1;
    const my = 96 + yFrac * 340;
    const coneHalfW = 24 + yFrac * 146;
    const mx = cx + m.nx * coneHalfW * 0.5 + Math.sin(safeTime * 0.9 + m.phase) * 7;
    const twinkle = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(safeTime * 2.4 + m.phase));
    const fadeEdge = Math.sin(yFrac * Math.PI);
    const alpha = twinkle * fadeEdge;
    if (alpha > 0.03) {
      ctx.fillStyle = `rgba(255, 246, 212, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Twin elevated digital scoreboards mounted in steel bezels (left mirrored + right primary)
  const drawBoardBezel = (bx: number, by: number, bw: number, bh: number) => {
    ctx.fillStyle = '#111622';
    ctx.strokeStyle = '#3B4A66';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx - bw * 0.5 - 5, by - bh * 0.5 - 5, bw + 10, bh + 10, 6);
    ctx.fill();
    ctx.stroke();
  };

  drawBoardBezel(438, 198, 146, 54);
  drawElevatedDigitalBoard25d(ctx, 438, 198, 146, 54, board, '#FFD27D', '#171E2E', 'KUROGANE');

  drawBoardBezel(842, 198, 146, 54);
  drawElevatedDigitalBoard25d(ctx, 842, 198, 146, 54, board, '#FFD27D', '#171E2E', 'KUROGANE');

  ctx.restore();
}
